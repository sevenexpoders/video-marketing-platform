import { type Email, EmailError, EmailSender } from './email.js';

export interface ResendOptions {
  apiUrl: string;
  apiKey: string;
  from: string;
  timeoutMs?: number;
}

/** Sends through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendEmailSender extends EmailSender {
  constructor(private readonly options: ResendOptions) {
    super();
  }

  async send({ kind, id, to, subject, text, html }: Email): Promise<string | undefined> {
    const { apiUrl, apiKey, from, timeoutMs = 10_000 } = this.options;
    let response: Response;
    try {
      response = await fetch(new URL('/emails', apiUrl), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          // Resend sends one email per key within 24 hours, however often it is asked.
          'Idempotency-Key': `${kind}/${id}`,
        },
        body: JSON.stringify({ from, to: [to], subject, text, ...(html ? { html } : {}) }),
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      throw new EmailError(timedOut ? 'timeout' : 'network error', true);
    }

    if (!response.ok) {
      // The reply can quote the address, so only the status is kept.
      await response.body?.cancel().catch(() => {});
      throw new EmailError(
        `status ${response.status}`,
        response.status === 429 || response.status >= 500,
      );
    }
    const reply = (await response.json().catch(() => null)) as { id?: unknown } | null;
    return typeof reply?.id === 'string' && /^[\w-]{1,64}$/.test(reply.id) ? reply.id : undefined;
  }
}
