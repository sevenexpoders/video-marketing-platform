import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { AuthTokenType, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken } from './session.service.js';

const MINUTE = 60_000;

export const LINK_LIFETIME_MS: Record<AuthTokenType, number> = {
  EMAIL_VERIFICATION: 24 * 60 * MINUTE,
  PASSWORD_RESET: 30 * MINUTE,
};

/**
 * Tokens for emailed links. A user can have several working ones: asking for
 * another does not break the last, so nobody can cancel someone else's link by
 * requesting more. Using one cancels the rest.
 */
@Injectable()
export class LinkTokenService {
  constructor(private readonly prisma: PrismaService) {}

  /** The token is returned once and stored only as a hash. */
  async create(
    tx: Prisma.TransactionClient,
    userId: string,
    type: AuthTokenType,
  ): Promise<{ id: string; token: string }> {
    // Hex, because some email programs cut a trailing - or _ off a link.
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    await tx.authToken.deleteMany({ where: { userId, expiresAt: { lte: now } } });
    const { id } = await tx.authToken.create({
      data: {
        userId,
        type,
        tokenHash: hashToken(token),
        createdAt: now,
        expiresAt: new Date(now.getTime() + LINK_LIFETIME_MS[type]),
      },
      select: { id: true },
    });
    return { id, token };
  }

  /** The user a working link belongs to. Does not use the link up. */
  async findUser(token: string, type: AuthTokenType) {
    const row = await this.prisma.authToken.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        type: true,
        expiresAt: true,
        user: { select: { id: true, email: true, passwordHash: true } },
      },
    });
    return row && row.type === type && row.expiresAt > new Date() ? row.user : null;
  }

  /** Uses a link up. Of several attempts at once, only one gets `true`. */
  async consume(
    tx: Prisma.TransactionClient,
    userId: string,
    token: string,
    type: AuthTokenType,
  ): Promise<boolean> {
    const { count } = await tx.authToken.deleteMany({
      where: { userId, type, tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    });
    return count === 1;
  }
}
