import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { MailServer } from '../../test/support/mail-server.js';
import { AccountEmails } from './account-emails.js';
import { BREVO_ENDPOINT, BrevoEmailSender } from './brevo-email-sender.js';
import { ConsoleEmailSender } from './console-email-sender.js';
import { type EmailContent, renderEmail } from './email-layout.js';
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

/** The real account emails, for an app at https://app.example.test. */
const accountEmails = new AccountEmails({
  get: () => 'https://app.example.test',
} as unknown as ConstructorParameters<typeof AccountEmails>[0]);

/** A verification email whose token the log check below would catch. */
const verification = (): Email =>
  accountEmails.verifyEmail('ada@example.test', {
    id: 'row-v',
    token: `canary${'f'.repeat(58)}`,
  });

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

  it('sends the HTML version next to the text, when the email has one', async () => {
    const sender = new ResendEmailSender({ apiUrl, apiKey: 'key-canary', from: 'a@b.co' });
    await sender.send({ ...email, id: 'html', html: '<p>html-canary</p>' });
    expect(server.requests[0]).toMatchObject({ text: 'link-canary', html: '<p>html-canary</p>' });
  });

  it('sends a verification email as text and HTML, and logs neither', async () => {
    const message = verification();
    const sender = new ResendEmailSender({ apiUrl, apiKey: 'key-canary', from: 'a@b.co' });
    const outbox = new EmailOutbox(sender, [1, 1]);
    outbox.enqueue('test', async () => message);
    await outbox.settled();
    expect(server.requests[0]).toMatchObject({ text: message.text, html: message.html });
    expect(logged).toEqual([
      [
        'log',
        { kind: 'verify-email', id: 'row-v', attempt: 1, providerId: 'stand-in-id' },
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

  it('sends the HTML version next to the text, when the email has one', async () => {
    await sender().send({ ...email, html: '<p>html-canary</p>' });
    expect(requests[0]?.body).toMatchObject({
      textContent: 'link-canary',
      htmlContent: '<p>html-canary</p>',
    });
  });

  it('sends a verification email as textContent and htmlContent, and logs neither', async () => {
    const message = verification();
    const outbox = new EmailOutbox(sender(), [1, 1]);
    outbox.enqueue('test', async () => message);
    await outbox.settled();
    expect(requests[0]?.body).toEqual({
      sender: { name: 'Postframe', email: 'accounts@example.test' },
      to: [{ email: 'ada@example.test' }],
      subject: 'Verify your email address',
      textContent: message.text,
      htmlContent: message.html,
      tags: ['verify-email'],
    });
    expect(logged).toEqual([
      [
        'log',
        { kind: 'verify-email', id: 'row-v', attempt: 1, providerId: '<1.2@relay.test>' },
        'Email sent',
      ],
    ]);
  });

  it('sends a password reset as textContent only', async () => {
    await sender().send(
      accountEmails.resetPassword('ada@example.test', { id: 'row-r', token: 'f'.repeat(64) }),
    );
    expect(requests[0]?.body).toHaveProperty('textContent');
    expect(requests[0]?.body).not.toHaveProperty('htmlContent');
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

  it('keeps the plain text of every email exactly as it was', () => {
    const origin = 'https://app.example.test';
    expect(emails.verifyEmail('ada@example.test', { id: 'row-1', token }).text).toBe(
      [
        'Open this link and enter your password to finish creating your account:',
        `${origin}/verify-email#token=${token}`,
        'The link works once, for 24 hours.',
        `Don't know the password? Someone else may have used your address. Reset the password to take the account over:\n${origin}/forgot-password`,
        'If you did not create an account, ignore this email.',
      ].join('\n\n'),
    );
    expect(emails.resetPassword('ada@example.test', { id: 'row-2', token }).text).toBe(
      [
        'Open this link to choose a new password:',
        `${origin}/reset-password#token=${token}`,
        'The link works once, for 30 minutes. Using it signs you out on every device.',
        'If you did not ask for this, ignore this email. Your password stays the same.',
      ].join('\n\n'),
    );
    expect(emails.existingAccount('ada@example.test').text).toBe(
      [
        'If it was you, sign in or reset your password:',
        `${origin}/login\n${origin}/forgot-password`,
        'If it was not you, there is nothing to do. Nothing has changed.',
      ].join('\n\n'),
    );
    expect(emails.passwordChanged('ada@example.test').text).toBe(
      [
        'Your password was changed and you were signed out on every device.',
        'If this was not you, reset your password now:',
        `${origin}/forgot-password`,
      ].join('\n\n'),
    );
  });

  it('sends password resets as plain text only, so no HTML click tracking touches their links', () => {
    const message = emails.resetPassword('ada@example.test', { id: 'row-2', token });
    expect(message.text).toContain(`#token=${token}`);
    expect(message).not.toHaveProperty('html');
    expect(Object.keys(message).sort()).toEqual(['id', 'kind', 'subject', 'text', 'to']);
  });

  it('sends verification as branded HTML too, with the token in the button link only', () => {
    // Distinctive, so that every place it appears can be counted.
    const linkToken = '0123456789abcdef'.repeat(4);
    const link = `https://app.example.test/verify-email#token=${linkToken}`;
    const { text, html } = emails.verifyEmail('ada@example.test', {
      id: 'row-1',
      token: linkToken,
    });

    // The plain-text fallback carries the same link.
    expect(text).toContain(`\n\n${link}\n\n`);

    expect(html).toBeDefined();
    const page = html ?? '';
    // The shared layout: its document, card, logo, button and footer.
    expect(page).toMatch(/^<!DOCTYPE html>/);
    expect(page).toContain('class="pf-card"');
    expect(page).toContain('>Postframe</td>');
    expect(page).toContain('class="pf-button"');
    expect(page).toContain('One step to finish signing up');
    expect(page).toContain('The link works once, for 24 hours.');
    expect(page).toContain('never asks for your password by email');
    expect(page).not.toMatch(/<img|<script|<link|src=|url\(|@import/i);

    // The token appears exactly once in the whole HTML: in the button's link.
    expect(page.split(linkToken)).toHaveLength(2);
    expect(page.split('#token=')).toHaveLength(2);
    expect(page.split('/verify-email')).toHaveLength(2);
    const tokenLinks = [...page.matchAll(/href="([^"]*)"/g)]
      .map(([, url]) => url)
      .filter((url) => url?.includes(linkToken));
    expect(tokenLinks).toEqual([link]);
    expect(page).toMatch(
      new RegExp(`<td class="pf-button"[^>]*>\\s*<a href="${escapeRegExp(link)}"`),
    );
    // Not printed as text: the fallback is a hint, not the address.
    expect(page).toContain('Button not working? Press and hold it, or right-click it');
    expect(page.replaceAll(/<[^>]*>/g, '')).not.toContain(linkToken);
    // Not in the title, the preview or any other attribute.
    const attributes = [...page.matchAll(/\s[\w-]+="([^"]*)"/g)].map(([whole]) => whole);
    expect(attributes.filter((attribute) => attribute.includes(linkToken))).toEqual([
      ` href="${link}"`,
    ]);
    expect(/<title>[^<]*<\/title>/.exec(page)?.[0]).not.toContain(linkToken);
    expect(/<div style="display:none[^>]*>[^<]*<\/div>/.exec(page)?.[0]).not.toContain(linkToken);

    // The other link is the reset offer, without a token.
    expect(page).toContain('href="https://app.example.test/forgot-password"');
  });

  it('sends the notices as branded HTML too, with the same links and no token', () => {
    const notices = [
      emails.existingAccount('ada@example.test'),
      emails.passwordChanged('ada@example.test'),
    ];
    for (const { html, text } of notices) {
      expect(html).toBeDefined();
      // The shared layout: its document, logo and footer.
      expect(html).toMatch(/^<!DOCTYPE html>/);
      expect(html).toContain('class="pf-card"');
      expect(html).toContain('>Postframe</td>');
      expect(html).toContain('never asks for your password by email');
      // No images, fonts or scripts: nothing to block, and nothing that reports an open.
      expect(html).not.toMatch(/<img|<script|<link|src=|url\(|@import/i);
      expect(html).not.toMatch(/token/i);
      // Every address in the text is a link in the HTML, and there are no others.
      const textLinks = text.match(/https:\/\/\S+/g) ?? [];
      for (const url of textLinks) expect(html).toContain(`href="${url}"`);
      const htmlLinks = [...(html ?? '').matchAll(/href="([^"]*)"/g)].map(([, url]) => url);
      expect(new Set(htmlLinks)).toEqual(new Set([...textLinks, 'https://app.example.test']));
    }
  });
});

describe('renderEmail', () => {
  const site = 'https://app.example.test';
  const content: EmailContent = {
    preview: 'p',
    eyebrow: 'e',
    heading: 'h',
    intro: [],
  };
  const withLink = (url: string): EmailContent => ({ ...content, action: { label: 'x', url } });
  const withNoticeLink = (url: string): EmailContent => ({
    ...content,
    notice: { title: 't', text: 't', action: { label: 'x', url } },
  });

  it('escapes every piece of text', () => {
    const html = renderEmail(
      {
        ...content,
        heading: '<b>"heading"</b>',
        intro: ["<script>alert('x')</script>"],
        action: { label: '<i>go</i>', url: `${site}/a?b="c"&d=<e>` },
      },
      site,
    );
    expect(html).not.toMatch(/<script|<b>|<i>|="c"/);
    expect(html).toContain('&lt;b&gt;&quot;heading&quot;&lt;/b&gt;');
    expect(html).toContain('&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;');
    expect(html).toContain(`href="${site}/a?b=&quot;c&quot;&amp;d=&lt;e&gt;"`);
  });

  it('links only into the site itself', () => {
    for (const url of [`${site}/login`, `${site}/forgot-password?x=1#y`, site]) {
      expect(() => renderEmail(withLink(url), site), url).not.toThrow();
      expect(() => renderEmail(withNoticeLink(url), site), url).not.toThrow();
    }
    for (const url of [
      'https://evil.example/login',
      'http://app.example.test/login',
      'https://app.example.test:8443/login',
      'https://app.example.test.evil.example/login',
      'https://app.example.test@evil.example/login',
      'https://user:pw@app.example.test/login',
      '//evil.example/login',
      '/login',
      'login',
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      ' https://app.example.test/login',
      'https://app.example.test/log\nin',
      'https:\\\\evil.example/login',
      '',
    ]) {
      expect(() => renderEmail(withLink(url), site), url).toThrow(/site itself/);
      expect(() => renderEmail(withNoticeLink(url), site), url).toThrow(/site itself/);
    }
  });

  it('needs an http(s) site address', () => {
    expect(() => renderEmail(content, 'javascript:alert(1)')).toThrow();
    expect(() => renderEmail(content, 'not a url')).toThrow();
  });

  it('stays fluid without its style block, and gives Outlook a fixed width', () => {
    const html = renderEmail(withLink(`${site}/login`), site);
    // Fluid card: works where the <style> block is dropped.
    expect(html).toMatch(/class="pf-card" width="100%"[^>]*style="width:100%;max-width:600px;/);
    // No fixed width outside Outlook's own conditional table.
    const withoutOutlook = html.replaceAll(/<!--\[if mso\]>.*?<!\[endif\]-->/gs, '');
    expect(withoutOutlook).not.toMatch(/width="600"|(?<!max-)width:600px/);
    expect(html).toContain(
      '<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->',
    );
    expect(html).toContain('<!--[if mso]></td></tr></table><![endif]-->');
    // The <style> block only adds desktop spacing; phones get the inline styles.
    expect(html).toMatch(/<style>\s*@media \(min-width:640px\)/);
  });

  it('puts the action address in the HTML once, as the button link, and never prints it', () => {
    const url = `${site}/somewhere?x=1#y=2`;
    const html = renderEmail(withLink(url), site);
    expect(html.split(url)).toHaveLength(2);
    expect(html.split('/somewhere')).toHaveLength(2);
    expect(html).toMatch(
      new RegExp(`<td class="pf-button"[^>]*>\\s*<a href="${escapeRegExp(url)}"`),
    );
    expect(html).toContain('Button not working? Press and hold it, or right-click it');
  });

  it('pads the button on its cell for Outlook and on the link for everyone else', () => {
    const html = renderEmail(withLink(`${site}/login`), site);
    const cell = /<td class="pf-button"[^>]*style="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(cell).toContain('mso-padding-alt:15px 34px;');
    expect(cell).toContain('background:#6a3df0;');
    expect(html).toMatch(/<td class="pf-button"[^>]*bgcolor="#6a3df0"/);
    const link = /<td class="pf-button"[^>]*>\s*<a [^>]*style="([^"]*)"/.exec(html)?.[1] ?? '';
    expect(link).toContain('display:inline-block;padding:15px 34px;');
    expect(link).toContain('color:#ffffff;');
    expect(link).toContain('mso-line-height-rule:exactly;');
  });
});
