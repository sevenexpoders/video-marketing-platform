import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import type { Email } from './email.js';
import { EMAIL_BRAND, type EmailContent, renderEmail } from './email-layout.js';

/**
 * Texts of the account emails. Names are left out on purpose: anyone can
 * register someone else's address with a "name" that is really a message.
 *
 * Each email has a plain-text version. Verification and the notices also come
 * as branded HTML (see email-layout.ts), in which the verification token
 * appears in exactly one link, the button.
 *
 * Limitation: an HTML email can be changed by the provider on its way out.
 * Brevo adds an open-tracking pixel to it, and its click tracking may rewrite
 * its links through Brevo's own redirect, which would carry the verification
 * token through Brevo and into its click records. Whether it does so for this
 * email has not been checked. Nothing here prevents it: only the provider's
 * account settings can. Password reset stays plain text only for this reason.
 * See docs/authentication.md.
 */
@Injectable()
export class AccountEmails {
  /** From our own settings, never from the request, so links cannot be redirected. */
  private readonly webAppUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.webAppUrl = config.get('WEB_APP_URL', { infer: true });
  }

  /** Plain text and HTML. The token is in one HTML link only (see the limitation above). */
  verifyEmail(to: string, { id, token }: { id: string; token: string }): Email {
    const link = this.link('/verify-email', token);
    return {
      kind: 'verify-email',
      id,
      to,
      subject: 'Verify your email address',
      text: [
        'Open this link and enter your password to finish creating your account:',
        link,
        'The link works once, for 24 hours.',
        // Someone else may have registered this address with a password the
        // owner does not know. A reset proves ownership and also verifies.
        `Don't know the password? Someone else may have used your address. Reset the password to take the account over:\n${this.webAppUrl}/forgot-password`,
        'If you did not create an account, ignore this email.',
      ].join('\n\n'),
      html: this.html({
        preview: `Confirm your address to finish creating your ${EMAIL_BRAND.name} account.`,
        eyebrow: 'Confirm your email',
        heading: 'One step to finish signing up',
        intro: ['Open the link below and enter your password to finish creating your account.'],
        action: { label: 'Verify my email', url: link },
        facts: ['The link works once, for 24 hours.'],
        notice: {
          title: "Don't know the password?",
          text: 'Someone else may have used your address. Reset the password to take the account over.',
          action: { label: 'Reset the password', url: `${this.webAppUrl}/forgot-password` },
        },
        closing: 'If you did not create an account, ignore this email.',
      }),
    };
  }

  /** Plain text only: its link must not pass through HTML click tracking (see above). */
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
      html: this.html({
        preview: `This address already has a ${EMAIL_BRAND.name} account.`,
        eyebrow: 'Account notice',
        heading: 'Someone tried to register with this address',
        intro: ['If it was you, you already have an account: sign in, or reset your password.'],
        action: { label: 'Sign in', url: `${this.webAppUrl}/login` },
        notice: {
          title: 'Forgot your password?',
          text: 'Choose a new one and sign in again.',
          action: { label: 'Reset your password', url: `${this.webAppUrl}/forgot-password` },
        },
        closing: 'If it was not you, there is nothing to do. Nothing has changed.',
      }),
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
      html: this.html({
        preview: `Your ${EMAIL_BRAND.name} password was changed.`,
        eyebrow: 'Security notice',
        heading: 'Your password was changed',
        intro: ['Your password was changed and you were signed out on every device.'],
        notice: {
          title: 'Was this not you?',
          text: 'Reset your password now to take your account back.',
          action: { label: 'Reset your password', url: `${this.webAppUrl}/forgot-password` },
        },
      }),
    };
  }

  /** Branded HTML. Never for the password reset (see above). */
  private html(content: EmailContent): string {
    return renderEmail(content, this.webAppUrl);
  }

  /** The token follows a #, a part of the address that browsers never send to a server. */
  private link(path: string, token: string): string {
    return `${this.webAppUrl}${path}#token=${token}`;
  }
}
