import { Injectable, UnauthorizedException } from '@nestjs/common';
import { API_ERROR_CODES, type LoginRequest, type LoginResponse } from '@vmp/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockUser } from './lock-user.js';
import { LoginRateLimiter } from './login-rate-limiter.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

export interface ClientContext {
  ip: string | undefined;
  /** Token of the session this browser already has, if any. A sign-in replaces it. */
  previousToken: string | undefined;
}

/**
 * The one answer to a sign-in that does not work. An unverified account gets it
 * too, even with the right password: otherwise registering someone's address
 * and then signing in would show whether it already had an account.
 */
export function invalidCredentials(): UnauthorizedException {
  return new UnauthorizedException({
    message: 'Incorrect email or password',
    code: API_ERROR_CODES.invalidCredentials,
  });
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly limiter: LoginRateLimiter,
  ) {}

  async login({ email, password }: LoginRequest, client: ClientContext): Promise<LoginResponse> {
    const attempt = await this.limiter.start(client.ip, email);
    let failed = false;
    try {
      const account = await this.prisma.user.findUnique({
        where: { email },
        select: { id: true, passwordHash: true, emailVerifiedAt: true },
      });
      const storedHash = account?.passwordHash ?? null;
      const matches = await this.passwords.verify(storedHash, password);
      if (!account || storedHash === null || !matches || !account.emailVerifiedAt) {
        failed = true;
        throw invalidCredentials();
      }

      // Before the transaction, so that the row is not locked while hashing.
      const newHash = this.passwords.needsRehash(storedHash)
        ? await this.passwords.hash(password)
        : null;

      return await this.prisma.$transaction(async (tx) => {
        const user = await lockUser(tx, account.id);
        // A password reset finished since the check above. It has ended every
        // session, so the old password must not start another one.
        if (!user || user.passwordHash !== storedHash) {
          failed = true;
          throw invalidCredentials();
        }
        if (newHash) {
          await tx.user.updateMany({ where: { id: user.id }, data: { passwordHash: newHash } });
        }
        return this.sessions.start(tx, user, client.previousToken);
      });
    } finally {
      if (!failed) await this.limiter.giveBack(attempt);
    }
  }
}
