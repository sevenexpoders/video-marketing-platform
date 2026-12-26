import type { Env } from '../config/env.schema.js';
import { type Email, EmailSender } from './email.js';

/**
 * Development only: prints emails to the terminal. Writes to it directly, not
 * through the logger, so links never end up wherever logs are kept.
 */
export class ConsoleEmailSender extends EmailSender {
  constructor(
    environment: Env['NODE_ENV'],
    private readonly write: (text: string) => void = (text) => void process.stdout.write(text),
  ) {
    super();
    if (environment === 'production') {
      throw new Error('EMAIL_PROVIDER=console must not be used in production');
    }
  }

  async send({ to, subject, text }: Email): Promise<undefined> {
    const line = '-'.repeat(72);
    this.write(
      `\n${line}\nDevelopment email (not sent)\nTo: ${to}\n${subject}\n\n${text}\n${line}\n`,
    );
  }
}
