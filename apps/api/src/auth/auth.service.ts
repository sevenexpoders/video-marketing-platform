import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { API_ERROR_CODES, type LoginRequest, type LoginResponse } from '@vmp/shared';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginRateLimiter } from './login-rate-limiter.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

interface LoginContext {
  ip: string | undefined;
  /** Token of the session this browser already has, if any. It is replaced. */
  previousToken: string | undefined;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly limiter: LoginRateLimiter,
  ) {}

  async login({ email, password }: LoginRequest, context: LoginContext): Promise<LoginResponse> {
    const attempt = await this.limiter.start(context.ip, email);
    let wrongPassword = false;
    try {
      const account = await this.prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          passwordHash: true,
          emailVerifiedAt: true,
        },
      });
      const storedHash = account?.passwordHash ?? null;
      const matches = await this.passwords.verify(storedHash, password);
      if (!account || storedHash === null || !matches) {
        wrongPassword = true;
        // The same answer for an unknown email, so accounts cannot be discovered.
        throw new UnauthorizedException({
          message: 'Incorrect email or password',
          code: API_ERROR_CODES.invalidCredentials,
        });
      }
      if (!account.emailVerifiedAt) {
        throw new ForbiddenException({
          message: 'Email address not verified',
          code: API_ERROR_CODES.emailNotVerified,
        });
      }

      if (this.passwords.needsRehash(storedHash)) {
        const passwordHash = await this.passwords.hash(password);
        // Only if unchanged, so a password changed meanwhile is not undone.
        await this.prisma.user.updateMany({
          where: { id: account.id, passwordHash: storedHash },
          data: { passwordHash },
        });
      }

      const { token, expiresAt } = await this.sessions.create(account, context.previousToken);
      const { id, name, role } = account;
      return {
        token,
        expiresAt: expiresAt.toISOString(),
        user: { id, email: account.email, name, role },
      };
    } finally {
      if (!wrongPassword) await this.limiter.giveBack(attempt);
    }
  }
}
