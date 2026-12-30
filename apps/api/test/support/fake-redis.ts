/**
 * Just enough of an ioredis client for rate-limiter-flexible's RateLimiterRedis,
 * kept in this process. Each command runs at once, in one go, like the Lua
 * script it stands for in Redis, so parallel requests are counted exactly.
 * Replaces AUTH_REDIS in E2E tests (startApp's `redis` option).
 *
 * `status` and `failCommands` simulate an outage: a client that is not ready
 * (RateLimiterRedis refuses before sending), or commands that fail.
 */
export class FakeRedis {
  status: 'ready' | 'reconnecting' | 'end' = 'ready';
  /** When set, every command fails with this message. */
  failCommands: string | null = null;
  /** Names of the commands run, in order. */
  readonly calls: string[] = [];
  private readonly values = new Map<string, { value: number; expiresAt: number }>();

  /** RateLimiterRedis defines its increment script as a command. */
  defineCommand(name: string, _definition: { numberOfKeys: number; lua: string }): void {
    if (name !== 'rlflxIncr') throw new Error(`FakeRedis cannot run the command ${name}`);
  }

  /**
   * The script: SET key 0 EX ttl NX, INCRBY key points, PTTL key. Answers
   * [consumed, msLeft], as Redis answers it.
   */
  rlflxIncr(args: (string | number)[]): Promise<[number, number]> {
    this.calls.push('rlflxIncr');
    if (this.failCommands) return Promise.reject(new Error(this.failCommands));
    const [key, points, seconds] = args.map(String) as [string, string, string];
    const now = Date.now();
    let entry = this.values.get(key);
    if (!entry || entry.expiresAt <= now) {
      entry = { value: 0, expiresAt: now + Number(seconds) * 1000 };
      this.values.set(key, entry);
    }
    entry.value += Number(points);
    const result: [number, number] = [entry.value, entry.expiresAt - now];
    // Answered later, like a network round trip, so requests really interleave.
    return new Promise((resolve) => setImmediate(() => resolve(result)));
  }

  /** The count under a full key (REDIS_KEY_PREFIX:name:id), or null. */
  peek(key: string): number | null {
    const entry = this.values.get(key);
    return entry && entry.expiresAt > Date.now() ? entry.value : null;
  }

  /** Sets a count, as if that many attempts had been made in the last moment. */
  seed(key: string, value: number, secondsLeft: number): void {
    this.values.set(key, { value, expiresAt: Date.now() + secondsLeft * 1000 });
  }

  keys(): string[] {
    return [...this.values.keys()];
  }

  on(_event: string, _listener: (...args: unknown[]) => void): this {
    return this;
  }

  disconnect(): void {}
}
