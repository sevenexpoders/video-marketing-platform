import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

/** `.invalid` can never be a real address, so everything under it is ours to delete. */
const TEST_DOMAIN = 'vmp-integration-test.invalid';

const testUsers = { email: { endsWith: `@${TEST_DOMAIN}` } };

export const testEmail = (name: string) => `${name}-${randomUUID()}@${TEST_DOMAIN}`;

/** Deletes every temporary user. Their sessions and projects go with them. */
export async function deleteTestUsers(prisma: PrismaService): Promise<void> {
  await prisma.user.deleteMany({ where: testUsers });
}

/** Fingerprint of all rows, to prove that a test run left the data as it was. */
export async function databaseState(prisma: PrismaService): Promise<unknown> {
  const rows = await prisma.$queryRaw<unknown[]>`
    SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT md5(coalesce(string_agg(u::text, '|' ORDER BY id), '')) FROM users u) AS users_digest,
      (SELECT md5(coalesce(string_agg(s::text, '|' ORDER BY id), '')) FROM sessions s) AS sessions_digest,
      (SELECT md5(coalesce(string_agg(t::text, '|' ORDER BY id), '')) FROM auth_tokens t) AS tokens_digest,
      (SELECT md5(coalesce(string_agg(p::text, '|' ORDER BY id), '')) FROM projects p) AS projects_digest`;
  return rows[0];
}
