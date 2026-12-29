import { type Email, EmailError, EmailSender } from './email.js';

/**
 * Brevo's transactional email endpoint
 * (https://developers.brevo.com/reference/sendtransacemail). Not a setting:
 * the API key must never be sent anywhere else.
 */
export const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];

export interface BrevoOptions {
  apiKey: string;
  /** MAIL_FROM: `address` or `Name <address>`, already checked by env.schema.ts. */
  from: string;
  /**
   * Automated tests only, for a local stand-in. Anything other than the real
   * endpoint or a plain-http loopback address is refused.
   */
  endpoint?: string;
  timeoutMs?: number;
}

/**
 * Sends through Brevo's HTTP API.
 *
 * Brevo documents no idempotency key. When a request times out or its reply
 * is lost after Brevo accepted it, the outbox's retry can deliver the email a
 * second time. Both copies are identical and carry the same single-use link.
 */
export class BrevoEmailSender extends EmailSender {
  private readonly endpoint: URL;
  private readonly sender: { name?: string; email: string };

  constructor(private readonly options: BrevoOptions) {
    super();
    this.endpoint = checkedEndpoint(options.endpoint ?? BREVO_ENDPOINT);
    this.sender = parseSender(options.from);
  }

  async send({ kind, to, subject, text, html }: Email): Promise<string | undefined> {
    const { apiKey, timeoutMs = 10_000 } = this.options;
    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: this.sender,
          // No recipient name: account emails leave names out on purpose.
          to: [{ email: to }],
          subject,
          textContent: text,
          ...(html ? { htmlContent: html } : {}),
          tags: [kind],
        }),
        // A redirect would carry the key to another address.
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      throw new EmailError(timedOut ? 'timeout' : 'network error', true);
    }

    if (!response.ok) {
      // Brevo's message can quote the address: only its fixed error code is kept.
      const code = errorCode(await response.json().catch(() => null));
      throw new EmailError(
        `status ${response.status}${code ? ` (${code})` : ''}`,
        response.status === 429 || response.status >= 500,
      );
    }
    const reply = (await response.json().catch(() => null)) as { messageId?: unknown } | null;
    const id = reply?.messageId;
    return typeof id === 'string' && /^<[\w.+-]{1,100}@[\w.-]{1,100}>$/.test(id) ? id : undefined;
  }
}

function checkedEndpoint(endpoint: string): URL {
  const url = new URL(endpoint);
  if (url.href === BREVO_ENDPOINT) return url;
  if (url.protocol === 'http:' && LOOPBACK_HOSTS.includes(url.hostname)) return url;
  throw new Error('The Brevo endpoint can only be replaced by a loopback address, in tests');
}

function parseSender(from: string): { name?: string; email: string } {
  const named = /^(.+) <([^<>]+)>$/.exec(from);
  return named?.[1] && named[2] ? { name: named[1].trim(), email: named[2] } : { email: from };
}

/** Brevo's error code, such as `unauthorized`, if it looks like one. */
function errorCode(reply: unknown): string | undefined {
  const code = (reply as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[\w .-]{1,64}$/.test(code) ? code : undefined;
}
