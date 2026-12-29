export type EmailKind = 'verify-email' | 'reset-password' | 'existing-account' | 'password-changed';

export interface Email {
  kind: EmailKind;
  /**
   * Identifies this one email. Retries reuse it, so a provider that supports
   * idempotency keys sends it once.
   */
  id: string;
  to: string;
  subject: string;
  /** Plain text. May contain a working link: never log it. */
  text: string;
  /**
   * The same message as branded HTML (see email-layout.ts), sent alongside the
   * text. May contain a working link: never log it.
   */
  html?: string;
}

/** Why sending failed, without anything taken from the email or the provider's reply. */
export class EmailError extends Error {
  constructor(
    readonly reason: string,
    readonly canRetry: boolean,
  ) {
    super(`Email not sent: ${reason}`);
    this.name = 'EmailError';
  }
}

/** One way to send email. Throws an EmailError when the email was not accepted. */
export abstract class EmailSender {
  /** Returns the provider's id for the email, if it has one. */
  abstract send(email: Email): Promise<string | undefined>;
}
