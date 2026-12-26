import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import type { Email } from './email.js';

/**
 * Texts of the account emails. Names are left out on purpose: anyone can
 * register someone else's address with a "name" that is really a message.
 */
@Injectable()
export class AccountEmails {
  /** From our own settings, never from the request, so links cannot be redirected. */
  private readonly webAppUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.webAppUrl = config.get('WEB_APP_URL', { infer: true });
  }

  verifyEmail(to: string, { id, token }: { id: string; token: string }): Email {
    return {
      kind: 'verify-email',
      id,
      to,
      subject: 'Verify your email address',
      text: [
        'Open this link and enter your password to finish creating your account:',
        this.link('/verify-email', token),
        'The link works once, for 24 hours.',
        // Someone else may have registered this address with a password the
        // owner does not know. A reset proves ownership and also verifies.
        `Don't know the password? Someone else may have used your address. Reset the password to take the account over:\n${this.webAppUrl}/forgot-password`,
        'If you did not create an account, ignore this email.',
      ].join('\n\n'),
    };
  }

  resetPassword(to: string, { id, token }: { id: string; token: string }): Email {
    return {
      kind: 'reset-password',
      id,
      to,
      subject: 'Reset your password',
      text: [
        'Open this link to choose a new password:',
        this.link('/reset-password', token),
        'The link works once, for 30 minutes. Using it signs you out on every device.',
        'If you did not ask for this, ignore this email. Your password stays the same.',
      ].join('\n\n'),
    };
  }

  existingAccount(to: string): Email {
    return {
      kind: 'existing-account',
      id: randomUUID(),
      to,
      subject: 'Someone tried to register with this address',
      text: [
        'If it was you, sign in or reset your password:',
        `${this.webAppUrl}/login\n${this.webAppUrl}/forgot-password`,
        'If it was not you, there is nothing to do. Nothing has changed.',
      ].join('\n\n'),
    };
  }

  passwordChanged(to: string): Email {
    return {
      kind: 'password-changed',
      id: randomUUID(),
      to,
      subject: 'Your password was changed',
      text: [
        'Your password was changed and you were signed out on every device.',
        'If this was not you, reset your password now:',
        `${this.webAppUrl}/forgot-password`,
      ].join('\n\n'),
    };
  }

  /** The token follows a #, a part of the address that browsers never send to a server. */
  private link(path: string, token: string): string {
    return `${this.webAppUrl}${path}#token=${token}`;
  }
}
