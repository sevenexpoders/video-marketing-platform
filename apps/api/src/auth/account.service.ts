import { BadRequestException, Injectable } from '@nestjs/common';
import {
  API_ERROR_CODES,
  type EmailRequest,
  type LoginResponse,
  type RegisterRequest,
  type ResetPasswordRequest,
  type VerifyEmailRequest,
} from '@vmp/shared';
import { AccountEmails } from '../email/account-emails.js';
import { EmailOutbox } from '../email/email-outbox.js';
import type { Email } from '../email/email.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AccountRateLimiter } from './account-rate-limiter.js';
import { type ClientContext, invalidCredentials } from './auth.service.js';
import { LinkTokenService } from './link-token.service.js';
import { lockUser } from './lock-user.js';
import { LoginRateLimiter } from './login-rate-limiter.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

/** The same for used, expired and invented links. */
function invalidLink(): BadRequestException {
  return new BadRequestException({
    message: 'This link is invalid or has expired',
    code: API_ERROR_CODES.invalidLink,
  });
}

/**
 * Registration, email verification and password reset.
 *
 * The methods that send email return nothing and do the same work for every
 * address before returning. Whatever depends on the account happens in the
 * background afterwards.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
    private readonly links: LinkTokenService,
    private readonly limiter: AccountRateLimiter,
    private readonly loginLimiter: LoginRateLimiter,
    private readonly emails: AccountEmails,
    private readonly outbox: EmailOutbox,
  ) {}

  async register({ name, email, password }: RegisterRequest, ip: string | undefined) {
    await this.limiter.countRegistration(ip, email);
    const passwordHash = await this.passwords.hash(password);
    // One statement that does nothing when the address is taken. An existing
    // account keeps its password, also when it is not verified yet.
    await this.prisma.user.createMany({
      data: [{ email, name: name ?? null, passwordHash }],
      skipDuplicates: true,
    });
    this.outbox.enqueue(
      'register',
      async () => (await this.verificationEmail(email)) ?? this.emails.existingAccount(email),
    );
  }

  async resendVerification({ email }: EmailRequest, ip: string | undefined): Promise<void> {
    await this.limiter.countEmailRequest(ip, email);
    this.outbox.enqueue('resend-verification', () => this.verificationEmail(email));
  }

  async forgotPassword({ email }: EmailRequest, ip: string | undefined): Promise<void> {
    await this.limiter.countEmailRequest(ip, email);
    this.outbox.enqueue('forgot-password', async () => {
      const found = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (!found) return null;
      const link = await this.prisma.$transaction(async (tx) => {
        const user = await lockUser(tx, found.id);
        return user && this.links.create(tx, user.id, 'PASSWORD_RESET');
      });
      return link && this.emails.resetPassword(email, link);
    });
  }

  /**
   * Verifies an address and signs in. Needs the password as well as the link:
   * if someone registered another person's address, neither of them has both.
   */
  async verifyEmail(
    { token, password }: VerifyEmailRequest,
    client: ClientContext,
  ): Promise<LoginResponse> {
    await this.limiter.countLinkUse(client.ip);
    const account = await this.links.findUser(token, 'EMAIL_VERIFICATION');
    if (!account) throw invalidLink();

    // Guesses made here count together with guesses at sign-in.
    const attempt = await this.loginLimiter.start(client.ip, account.email);
    let failed = false;
    try {
      if (!(await this.passwords.verify(account.passwordHash, password))) {
        failed = true;
        throw invalidCredentials();
      }
      return await this.prisma.$transaction(async (tx) => {
        const user = await lockUser(tx, account.id);
        if (!user || user.passwordHash !== account.passwordHash) throw invalidLink();
        if (!(await this.links.consume(tx, user.id, token, 'EMAIL_VERIFICATION'))) {
          throw invalidLink();
        }
        await tx.authToken.deleteMany({ where: { userId: user.id, type: 'EMAIL_VERIFICATION' } });
        await tx.user.updateMany({
          where: { id: user.id },
          data: { emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
        });
        return this.sessions.start(tx, user, client.previousToken);
      });
    } finally {
      if (!failed) await this.loginLimiter.giveBack(attempt);
    }
  }

  /**
   * Sets a new password, ends every session and cancels every other link: all
   * of it or nothing. The link proves who owns the address, so it also counts
   * as verification.
   */
  async resetPassword(
    { token, password }: ResetPasswordRequest,
    ip: string | undefined,
  ): Promise<void> {
    await this.limiter.countLinkUse(ip);
    const account = await this.links.findUser(token, 'PASSWORD_RESET');
    if (!account) throw invalidLink();

    const passwordHash = await this.passwords.hash(password);
    await this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, account.id);
      if (!user || !(await this.links.consume(tx, user.id, token, 'PASSWORD_RESET'))) {
        throw invalidLink();
      }
      await tx.user.updateMany({
        where: { id: user.id },
        data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
      });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.authToken.deleteMany({ where: { userId: user.id } });
    });
    this.outbox.enqueue('password-changed', async () => this.emails.passwordChanged(account.email));
  }

  /** A new verification link, or null when there is nothing to verify. */
  private async verificationEmail(email: string): Promise<Email | null> {
    const found = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!found) return null;
    const link = await this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, found.id);
      if (!user || user.emailVerifiedAt) return null;
      return this.links.create(tx, user.id, 'EMAIL_VERIFICATION');
    });
    return link && this.emails.verifyEmail(email, link);
  }
}
