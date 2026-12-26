import { createHash } from 'node:crypto';
import type { Redis } from 'ioredis';

/**
 * Rate-limit key prefix of the integration tests (REDIS_KEY_PREFIX). Nothing
 * else may use it, so every key under it belongs to a test run, also one that
 * was interrupted, and can be deleted.
 */
export const TEST_KEY_PREFIX = 'vmp-test';

/** The prefix of the running API. Tests must never add or remove keys under it. */
const REAL_KEY_PATTERN = 'vmp:*';

async function scan(redis: Redis, pattern: string): Promise<string[]> {
  const found: string[] = [];
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 500);
    found.push(...keys);
    cursor = next;
  } while (cursor !== '0');
  return found;
}

/** Keys of this run (and of interrupted earlier runs). */
export function testKeys(redis: Redis): Promise<string[]> {
  return scan(redis, `${TEST_KEY_PREFIX}:*`);
}

/** Deletes every test key and nothing else. */
export async function deleteTestKeys(redis: Redis): Promise<void> {
  const keys = await testKeys(redis);
  if (keys.length > 0) await redis.del(...keys);
}

/** Keys that are not ours. Compare before and after a run: none may appear. */
export async function otherKeys(redis: Redis): Promise<Set<string>> {
  return new Set(await scan(redis, REAL_KEY_PATTERN));
}

/**
 * Keys that appeared under the real prefix during the run. Keys that existed
 * before may expire meanwhile; that is fine, so only additions are reported.
 */
export async function addedOtherKeys(redis: Redis, before: Set<string>): Promise<string[]> {
  return [...(await otherKeys(redis))].filter((key) => !before.has(key));
}

/**
 * Every key outside the test namespace, the application's included, with a
 * digest of its value (DUMP leaves out the expiry time).
 */
export async function keySnapshot(redis: Redis): Promise<Map<string, string>> {
  const snapshot = new Map<string, string>();
  for (const key of await scan(redis, '*')) {
    if (key.startsWith(`${TEST_KEY_PREFIX}:`)) continue;
    const dump = await redis.dumpBuffer(key);
    if (dump) snapshot.set(key, createHash('sha256').update(dump).digest('hex'));
  }
  return snapshot;
}

/**
 * What a test run did outside the test namespace. Keys may expire meanwhile,
 * so only keys added, or present before and after with another value, count.
 */
export async function keyChanges(
  redis: Redis,
  before: Map<string, string>,
): Promise<{ added: string[]; changed: number }> {
  const after = await keySnapshot(redis);
  const added = [...after.keys()].filter((key) => !before.has(key));
  const changed = [...after].filter(
    ([key, digest]) => before.has(key) && before.get(key) !== digest,
  ).length;
  return { added, changed };
}
