import type { UserRole } from '@vmp/shared';
import type { Prisma } from '../generated/prisma/client.js';

export interface LockedUser {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  passwordHash: string | null;
  emailVerifiedAt: Date | null;
}

/**
 * Reads a user and holds the row until the transaction ends. Sign-in, email
 * verification, password reset and creating links all do this first, so for one
 * user they run one after another and never act on outdated data.
 */
export async function lockUser(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<LockedUser | null> {
  const [user] = await tx.$queryRaw<LockedUser[]>`
    SELECT id, email, name, role::text AS role,
           password_hash AS "passwordHash", email_verified_at AS "emailVerifiedAt"
    FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  return user ?? null;
}
