import { setTimeout as sleep } from 'node:timers/promises';
import { type BeforeApplicationShutdown, Inject, Injectable, Logger } from '@nestjs/common';
import { type Email, EmailError, EmailSender } from './email.js';

/** Pauses before the 2nd and 3rd attempt, in milliseconds. */
export const EMAIL_RETRY_DELAYS = 'EMAIL_RETRY_DELAYS';

const MAX_PENDING = 100;
const SHUTDOWN_WAIT_MS = 10_000;

/**
 * Prepares and sends emails after the HTTP reply has gone out, so neither a
 * slow provider nor the reply's timing shows whether an account exists.
 *
 * Best effort: emails wait in this process only. A crash or a restart that
 * takes longer than 10 seconds loses them, and people have to ask again. Queuing
 * them in Redis instead would store working links there.
 */
@Injectable()
export class EmailOutbox implements BeforeApplicationShutdown {
  private readonly logger = new Logger(EmailOutbox.name);
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly sender: EmailSender,
    @Inject(EMAIL_RETRY_DELAYS) private readonly retryDelays: readonly number[],
  ) {}

  /**
   * Runs `prepare` in the background and sends the email it returns, if any.
   * Never throws. `task` names the work in the logs.
   */
  enqueue(task: string, prepare: () => Promise<Email | null>): void {
    if (this.pending.size >= MAX_PENDING) {
      this.logger.error({ task }, 'Email dropped: too many are waiting');
      return;
    }
    const work = this.run(task, prepare).finally(() => this.pending.delete(work));
    this.pending.add(work);
  }

  /** Resolves when everything enqueued so far is done. */
  async settled(): Promise<void> {
    await Promise.all(this.pending);
  }

  async beforeApplicationShutdown(): Promise<void> {
    const timer = new AbortController();
    await Promise.race([
      this.settled(),
      sleep(SHUTDOWN_WAIT_MS, undefined, { signal: timer.signal }).catch(() => {}),
    ]);
    timer.abort();
    if (this.pending.size > 0) {
      this.logger.error({ count: this.pending.size }, 'Shut down before all emails were sent');
    }
  }

  private async run(task: string, prepare: () => Promise<Email | null>): Promise<void> {
    try {
      await new Promise((resolve) => setImmediate(resolve));
      const email = await prepare();
      if (email) await this.deliver(email);
    } catch (error) {
      // Only the kind of error: its message could hold something private.
      this.logger.error({ task, reason: errorKind(error) }, 'Could not prepare an email');
    }
  }

  private async deliver(email: Email): Promise<void> {
    const { kind, id } = email;
    for (let attempt = 1; ; attempt++) {
      try {
        const providerId = await this.sender.send(email);
        this.logger.log({ kind, id, attempt, providerId }, 'Email sent');
        return;
      } catch (error) {
        const reason = error instanceof EmailError ? error.reason : errorKind(error);
        const delay = this.retryDelays[attempt - 1];
        if (delay === undefined || !(error instanceof EmailError && error.canRetry)) {
          this.logger.error({ kind, id, attempt, reason }, 'Email not sent');
          return;
        }
        this.logger.warn({ kind, id, attempt, reason }, 'Email attempt failed, trying again');
        await sleep(delay);
      }
    }
  }
}

function errorKind(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? `${error.name} ${code}` : error.name;
}
