import { type Email, EmailSender } from '../../src/email/email.js';

/**
 * Takes the place of the real email sender in tests that start AppModule
 * themselves, so no provider is created from apps/api/.env. Keeps what it
 * would have sent.
 */
export class RecordingEmailSender extends EmailSender {
  readonly sent: Email[] = [];

  async send(email: Email): Promise<string> {
    this.sent.push(email);
    return 'recorded';
  }
}
