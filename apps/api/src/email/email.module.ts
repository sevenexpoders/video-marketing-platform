import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { AccountEmails } from './account-emails.js';
import { BREVO_ENDPOINT, BrevoEmailSender } from './brevo-email-sender.js';
import { ConsoleEmailSender } from './console-email-sender.js';
import { EMAIL_RETRY_DELAYS, EmailOutbox } from './email-outbox.js';
import { EmailSender } from './email.js';
import { ResendEmailSender } from './resend-email-sender.js';

/** Not a setting: tests replace it so that they can never reach the real service. */
export const RESEND_API_URL = 'RESEND_API_URL';
/** Not a setting either: tests replace it with a loopback address, the only kind allowed. */
export const BREVO_API_URL = 'BREVO_API_URL';

@Module({
  providers: [
    AccountEmails,
    EmailOutbox,
    { provide: EMAIL_RETRY_DELAYS, useValue: [1_000, 5_000] },
    { provide: RESEND_API_URL, useValue: 'https://api.resend.com' },
    { provide: BREVO_API_URL, useValue: BREVO_ENDPOINT },
    {
      provide: EmailSender,
      inject: [ConfigService, RESEND_API_URL, BREVO_API_URL],
      useFactory: (
        config: ConfigService<Env, true>,
        apiUrl: string,
        brevoEndpoint: string,
      ): EmailSender => {
        const provider = config.get('EMAIL_PROVIDER', { infer: true });
        if (provider === 'console') {
          return new ConsoleEmailSender(config.get('NODE_ENV', { infer: true }));
        }
        // The key and MAIL_FROM are required by env.schema.ts for the chosen provider.
        const from = config.get('MAIL_FROM', { infer: true }) ?? '';
        if (provider === 'brevo') {
          return new BrevoEmailSender({
            endpoint: brevoEndpoint,
            apiKey: config.get('BREVO_API_KEY', { infer: true }) ?? '',
            from,
          });
        }
        return new ResendEmailSender({
          apiUrl,
          apiKey: config.get('RESEND_API_KEY', { infer: true }) ?? '',
          from,
        });
      },
    },
  ],
  exports: [AccountEmails, EmailOutbox],
})
export class EmailModule {}
