import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { Redis } from 'ioredis';
import {
  deleteTestKeys,
  keyChanges,
  keySnapshot,
  TEST_KEY_PREFIX,
  testKeys,
} from './test-redis.js';

/**
 * Runs once around the whole integration run (vitest globalSetup). Takes a
 * snapshot of every Redis key outside the test namespace first; afterwards no
 * such key may have been added or changed, and no test key may be left.
 *
 * Reads only REDIS_URL from apps/api/.env, without putting anything from that
 * file into the environment.
 */
export default async function setup(): Promise<() => Promise<void>> {
  const url =
    process.env.REDIS_URL ?? (existsSync('.env') ? parse(readFileSync('.env')).REDIS_URL : '');
  if (!url) throw new Error('The integration tests need REDIS_URL');
  const connect = async () => {
    const redis = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
    await redis.connect();
    return redis;
  };

  const redis = await connect();
  let before: Map<string, string>;
  try {
    await deleteTestKeys(redis); // Left behind if an earlier run was killed.
    before = await keySnapshot(redis);
  } finally {
    await redis.quit();
  }

  return async function teardown() {
    const redis = await connect();
    try {
      const leftover = (await testKeys(redis)).length;
      await deleteTestKeys(redis);
      const { added, changed } = await keyChanges(redis, before);
      if (added.length > 0 || changed > 0 || leftover > 0) {
        // Names of added keys come from the tests; changed keys are the
        // application's, so only their number is shown.
        throw new Error(
          `Redis isolation failed: ${added.length} key(s) added outside ${TEST_KEY_PREFIX} ` +
            `(${added.slice(0, 10).join(', ')}), ${changed} existing key(s) changed, ` +
            `${leftover} test key(s) left behind`,
        );
      }
      console.log(
        `Redis isolation check passed: ${before.size} key(s) outside ${TEST_KEY_PREFIX} checked: none added or changed, no test keys left`,
      );
    } finally {
      await redis.quit();
    }
  };
}
