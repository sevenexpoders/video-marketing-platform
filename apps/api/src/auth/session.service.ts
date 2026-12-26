import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { CurrentUser, LoginResponse } from '@vmp/shared';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  isSessionExpired,
  SESSION_LIMITS,
  sessionEnd,
  TOUCH_INTERVAL_MS,
} from './session-policy.js';

const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** The database only ever sees this. A fast hash is fine: tokens are 256 random bits. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Sessions live in PostgreSQL, so deleting a row signs that browser out at
 * once. A user can have any number of them, one per browser.
 */
@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Starts a session for a user locked by lockUser. Its token is never stored or
   * shown again. Ends the session `replacedToken` belongs to (the same browser's
   * previous one) and removes the user's expired sessions. The user's sessions
   * in other browsers are not touched.
   */
  async start(
    tx: Prisma.TransactionClient,
    user: CurrentUser,
    replacedToken: string | undefined,
  ): Promise<LoginResponse> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const now = new Date();
    const { maxAgeMs, idleMs } = SESSION_LIMITS[user.role];
    const expiresAt = new Date(now.getTime() + maxAgeMs);

    await tx.session.deleteMany({
      where: {
        OR: [
          ...(replacedToken ? [{ tokenHash: hashToken(replacedToken) }] : []),
          { userId: user.id, expiresAt: { lte: now } },
          { userId: user.id, lastUsedAt: { lte: new Date(now.getTime() - idleMs) } },
        ],
      },
    });
    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        createdAt: now,
        lastUsedAt: now,
        expiresAt,
      },
    });
    const { id, email, name, role } = user;
    return { token, expiresAt: expiresAt.toISOString(), user: { id, email, name, role } };
  }

  /**
   * Returns the session's user as they are in the database right now, or null.
   * The role is never cached, so a promotion or demotion counts from the next
   * request on.
   */
  async authenticate(token: string): Promise<AuthenticatedUser | null> {
    if (!TOKEN_PATTERN.test(token)) return null;

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        user: { select: { id: true, email: true, name: true, role: true } },
      },
    });
    if (!session) return null;

    const { user } = session;
    const now = new Date();
    if (isSessionExpired(session, user.role, now)) {
      await this.end(session.id);
      return null;
    }

    const touchBefore = new Date(now.getTime() - TOUCH_INTERVAL_MS);
    if (session.lastUsedAt <= touchBefore) {
      await this.prisma.session.updateMany({
        where: { id: session.id, lastUsedAt: { lte: touchBefore } },
        data: { lastUsedAt: now },
      });
    }

    return { ...user, sessionId: session.id, sessionExpiresAt: sessionEnd(session, user.role) };
  }

  /** Signs one browser out. */
  async end(sessionId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id: sessionId } });
  }
}
