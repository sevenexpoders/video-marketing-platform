import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { MailServer } from '../../test/support/mail-server.js';
import { AccountEmails } from './account-emails.js';
import { BREVO_ENDPOINT, BrevoEmailSender } from './brevo-email-sender.js';
import { ConsoleEmailSender } from './console-email-sender.js';
import { EmailOutbox } from './email-outbox.js';
import { type Email, EmailError, EmailSender } from './email.js';
import { ResendEmailSender } from './resend-email-sender.js';

const email: Email = {
  kind: 'verify-email',
  id: 'row-1',
  to: 'ada@example.test',
  subject: 'Hello',
  text: 'link-canary',
};

let logged: unknown[][];

beforeEach(() => {
  logged = [];
  for (const level of ['log', 'warn', 'error'] as const) {
    vi.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
      logged.push([level, ...args]);
    });
  }
});

afterEach(() => {
  expect(JSON.stringify(logged)).not.toMatch(/canary|ada@example/);
  vi.restoreAllMocks();
});

describe('ConsoleEmailSender', () => {
  it('writes to the terminal, not to the logs', async () => {
    const lines: string[] = [];
    await new ConsoleEmailSender('development', (text) => lines.push(text)).send(email);
    expect(lines.join('')).toContain('link-canary');
    expect(logged).toEqual([]);
  });

  it('cannot be created in production', () => {
    expect(() => new ConsoleEmailSender('production')).toThrow(/production/);
  });
});

describe('sending through Resend', () => {
  const server = new MailServer();
  let apiUrl: string;

  beforeAll(async () => {
    apiUrl = await server.start();
  });
  afterAll(() => server.stop());
  beforeEach(() => {
    server.requests.length = 0;
    server.delivered.length = 0;
  });

  const deliver = async (id: string) => {
    const sender = new ResendEmailSender({ apiUrl, apiKey: 'key-canary', from: 'a@b.co' });
    const outbox = new EmailOutbox(sender, [1, 1]);
    outbox.enqueue('test', async () => ({ ...email, id }));
    await outbox.settled();
  };

  it('sends the email with its key', async () => {
    await deliver('ok');
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]).toMatchObject({
      from: 'a@b.co',
      to: ['ada@example.test'],
      subject: 'Hello',
      text: 'link-canary',
      headers: { authorization: 'Bearer key-canary', 'idempotency-key': 'verify-email/ok' },
    });
    expect(logged).toEqual([
      [
        'log',
        { kind: 'verify-email', id: 'ok', attempt: 1, providerId: 'stand-in-id' },
        'Email sent',
      ],
    ]);
  });

  it('repeats the same request after 429 and 5xx', async () => {
    server.failures.push(429, 503);
    await deliver('retried');
    expect(server.requests).toHaveLength(3);
    const bodies = server.requests.map(({ headers, ...body }) => [
      headers['idempotency-key'],
      body,
    ]);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
    expect(server.delivered).toHaveLength(1);
  });

  it('delivers once when the reply to the first attempt is lost', async () => {
    server.failures.push('lost');
    await deliver('lost-reply');
    expect(server.requests).toHaveLength(2);
    expect(server.delivered).toHaveLength(1);
  });

  it('gives up after 3 attempts, and at once when repeating is pointless', async () => {
    server.failures.push(500, 500, 500);
    await deliver('always-failing');
    expect(server.requests).toHaveLength(3);
    server.failures.push(422);
    await deliver('rejected');
    expect(server.requests).toHaveLength(4);
    expect(server.delivered).toHaveLength(0);
    expect(logged.at(-1)).toEqual([
      'error',
      { kind: 'verify-email', id: 'rejected', attempt: 1, reason: 'status 422' },
      'Email not sent',
    ]);
  });

  it('stops waiting for a provider that does not answer', async () => {
    const silent = createServer(() => {});
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
    const { port } = silent.address() as AddressInfo;
    const sender = new ResendEmailSender({
      apiUrl: `http://127.0.0.1:${port}`,
      apiKey: 'k',
      from: 'a@b.co',
      timeoutMs: 50,
    });
    await expect(sender.send(email)).rejects.toMatchObject({ reason: 'timeout', canRetry: true });
    silent.closeAllConnections();
    silent.close();
  });
});

describe('sending through Brevo', () => {
  interface BrevoRequest {
    headers: IncomingHttpHeaders;
    body: Record<string, unknown>;
  }
  /** Replies for the next requests: a status with a body, `lost` (accepted, then the connection drops) or a redirect. */
  const replies: ({ status: number; body?: unknown } | 'lost' | { redirect: string })[] = [];
  const requests: BrevoRequest[] = [];
  let endpoint: string;
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      requests.push({ headers: req.headers, body: JSON.parse(Buffer.concat(chunks).toString()) });
      const reply = replies.shift() ?? { status: 201, body: { messageId: '<1.2@relay.test>' } };
      if (reply === 'lost') return void res.destroy();
      if ('redirect' in reply) return void res.writeHead(307, { location: reply.redirect }).end();
      res.writeHead(reply.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(reply.body ?? {}));
    });
  });

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v3/smtp/email`;
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  beforeEach(() => {
    requests.length = 0;
    replies.length = 0;
  });

  const sender = (from = 'Postframe <accounts@example.test>') =>
    new BrevoEmailSender({ endpoint, apiKey: 'xkeysib-canary', from });
  const deliver = async (id: string, from?: string) => {
    const outbox = new EmailOutbox(sender(from), [1, 1]);
    outbox.enqueue('test', async () => ({ ...email, id }));
    await outbox.settled();
  };

  it('sends the plain-text email with the key in its header only', async () => {
    await deliver('ok');
    expect(requests).toHaveLength(1);
    const [{ headers, body }] = requests as [BrevoRequest];
    expect(headers['api-key']).toBe('xkeysib-canary');
    expect(headers['content-type']).toBe('application/json');
    expect(body).toEqual({
      sender: { name: 'Postframe', email: 'accounts@example.test' },
      to: [{ email: 'ada@example.test' }],
      subject: 'Hello',
      textContent: 'link-canary',
      tags: ['verify-email'],
    });
    expect(logged).toEqual([
      [
        'log',
        { kind: 'verify-email', id: 'ok', attempt: 1, providerId: '<1.2@relay.test>' },
        'Email sent',
      ],
    ]);
  });

  it('accepts a sender without a name', async () => {
    await deliver('plain', 'accounts@example.test');
    expect(requests[0]?.body.sender).toEqual({ email: 'accounts@example.test' });
  });

  it('keeps no provider id that does not look like one', async () => {
    replies.push({ status: 201, body: { messageId: 'ada@example.test' } });
    await expect(sender().send(email)).resolves.toBeUndefined();
  });

  it('repeats the same request after 429 and 5xx', async () => {
    replies.push({ status: 429 }, { status: 503 });
    await deliver('retried');
    expect(requests).toHaveLength(3);
    expect(requests[1]).toEqual(requests[0]);
    expect(requests[2]).toEqual(requests[0]);
    expect(logged.map(([level]) => level)).toEqual(['warn', 'warn', 'log']);
  });

  it('repeats after a lost reply, so the email can arrive twice', async () => {
    replies.push('lost');
    await deliver('lost-reply');
    // Brevo has no idempotency key: both requests may have been delivered.
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual(requests[0]);
  });

  it('gives up at once on errors that repeating cannot fix, keeping only the error code', async () => {
    for (const [status, code] of [
      [400, 'invalid_parameter'],
      [401, 'unauthorized'],
      [402, 'not_enough_credits'],
      [403, 'permission_denied'],
    ] as const) {
      replies.push({ status, body: { code, message: 'Sender ada@example.test is not valid' } });
      await expect(sender().send(email)).rejects.toMatchObject({
        reason: `status ${status} (${code})`,
        canRetry: false,
      });
    }
    replies.push({ status: 401, body: { code: 'unauthorized' } });
    await deliver('bad-key');
    expect(requests).toHaveLength(5);
    expect(logged.at(-1)).toEqual([
      'error',
      { kind: 'verify-email', id: 'bad-key', attempt: 1, reason: 'status 401 (unauthorized)' },
      'Email not sent',
    ]);
  });

  it('drops an error code that could hold an address, and copes with no body', async () => {
    replies.push({ status: 400, body: { code: 'ada@example.test' } });
    await expect(sender().send(email)).rejects.toMatchObject({ reason: 'status 400' });
    replies.push({ status: 500, body: 'not json' });
    await expect(sender().send(email)).rejects.toMatchObject({
      reason: 'status 500',
      canRetry: true,
    });
  });

  it('never follows a redirect, which would carry the key elsewhere', async () => {
    const elsewhere: IncomingHttpHeaders[] = [];
    const other = createServer((req, res) => {
      elsewhere.push(req.headers);
      res.end();
    });
    await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
    replies.push({ redirect: `http://127.0.0.1:${(other.address() as AddressInfo).port}/` });
    await expect(sender().send(email)).rejects.toMatchObject({ reason: 'network error' });
    expect(elsewhere).toEqual([]);
    other.close();
  });

  it('stops waiting for a provider that does not answer', async () => {
    const silent = createServer(() => {});
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
    const { port } = silent.address() as AddressInfo;
    const slow = new BrevoEmailSender({
      endpoint: `http://127.0.0.1:${port}/v3/smtp/email`,
      apiKey: 'k',
      from: 'a@b.co',
      timeoutMs: 50,
    });
    await expect(slow.send(email)).rejects.toMatchObject({ reason: 'timeout', canRetry: true });
    silent.closeAllConnections();
    silent.close();
  });

  it('sends the key only to the real endpoint, or to a loopback stand-in', () => {
    const make = (url?: string) =>
      new BrevoEmailSender({ endpoint: url, apiKey: 'k', from: 'a@b.co' });
    expect(() => make()).not.toThrow();
    expect(() => make(BREVO_ENDPOINT)).not.toThrow();
    expect(BREVO_ENDPOINT).toBe('https://api.brevo.com/v3/smtp/email');
    for (const url of [
      'https://evil.example/v3/smtp/email',
      'http://api.brevo.com/v3/smtp/email',
      'https://api.brevo.com.evil.test/v3/smtp/email',
      'https://api.brevo.com/v3/other',
      'https://127.0.0.1/v3/smtp/email',
      'http://10.0.0.1/v3/smtp/email',
    ]) {
      expect(() => make(url), url).toThrow(/loopback/);
    }
  });
});

describe('EmailOutbox', () => {
  class TestSender extends EmailSender {
    send = vi.fn<(message: Email) => Promise<string | undefined>>();
  }

  it('survives anything that goes wrong', async () => {
    const sender = new TestSender();
    const outbox = new EmailOutbox(sender, []);
    sender.send.mockRejectedValue(new TypeError('bug mentioning ada@example.test canary'));
    outbox.enqueue('send', async () => email);
    outbox.enqueue('prepare', async () => {
      throw new Error('database error mentioning canary');
    });
    outbox.enqueue('nothing', async () => null);
    await expect(outbox.settled()).resolves.toBeUndefined();
    expect(sender.send).toHaveBeenCalledOnce();
    expect(logged).toHaveLength(2);
  });

  it('drops emails when 100 are already waiting', async () => {
    const sender = new TestSender();
    const outbox = new EmailOutbox(sender, []);
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    sender.send.mockImplementation(async () => {
      await gate;
      return undefined;
    });
    for (let i = 0; i < 105; i++) outbox.enqueue('many', async () => email);
    release();
    await outbox.settled();
    expect(sender.send).toHaveBeenCalledTimes(100);
  });

  it('finishes what is waiting before the API shuts down', async () => {
    const sender = new TestSender();
    const outbox = new EmailOutbox(sender, [20]);
    sender.send.mockRejectedValueOnce(new EmailError('status 503', true));
    outbox.enqueue('shutdown', async () => email);
    await outbox.beforeApplicationShutdown();
    expect(sender.send).toHaveBeenCalledTimes(2);
  });
});

describe('AccountEmails', () => {
  const emails = new AccountEmails({
    get: () => 'https://app.example.test',
  } as unknown as ConstructorParameters<typeof AccountEmails>[0]);
  const token = 'a'.repeat(64);

  it('puts the token after # and offers a reset to whoever does not know the password', () => {
    const { text, kind, id } = emails.verifyEmail('ada@example.test', { id: 'row-1', token });
    expect([kind, id]).toEqual(['verify-email', 'row-1']);
    expect(text).toContain(`https://app.example.test/verify-email#token=${token}\n`);
    expect(text).toContain('https://app.example.test/forgot-password');
    expect(text).not.toContain(`?token=`);
  });

  it('sends reset links that last 30 minutes', () => {
    const { text } = emails.resetPassword('ada@example.test', { id: 'row-2', token });
    expect(text).toContain(`https://app.example.test/reset-password#token=${token}\n`);
    expect(text).toContain('30 minutes');
  });

  it('gives notices a fresh id each time and no working link', () => {
    const first = emails.existingAccount('ada@example.test');
    const second = emails.existingAccount('ada@example.test');
    expect(first.id).not.toBe(second.id);
    for (const { text } of [first, emails.passwordChanged('ada@example.test')]) {
      expect(text).not.toContain('#token=');
      expect(text).toContain('https://app.example.test/forgot-password');
    }
  });
});
