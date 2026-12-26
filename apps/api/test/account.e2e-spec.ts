/**
 * Registration, verification and reset over HTTP, with a fake database and a
 * local stand-in for the email provider. Redis is unreachable, so limits count
 * in memory in development and requests are refused in production.
 */
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PasswordService } from '../src/auth/password.service.js';
import type { EmailOutbox } from '../src/email/email-outbox.js';
import { FakePrisma } from './support/fake-prisma.js';
import { MailServer } from './support/mail-server.js';
import { startApp } from './support/start-app.js';

const PASSWORD = 'violet kettle orbit';
const NEW_PASSWORD = 'amber lantern river';
const WRONG = 'not the right one';

let nextIp = 1;
const newIp = () => `203.0.113.${nextIp++}`;

const ROUTES = {
  register: (email: string) => ({ email, password: PASSWORD }),
  'resend-verification': (email: string) => ({ email }),
  'forgot-password': (email: string) => ({ email }),
};
const emailRoutes = Object.keys(ROUTES) as (keyof typeof ROUTES)[];

describe('Accounts (e2e, fake database)', () => {
  let app: NestExpressApplication;
  let outbox: EmailOutbox;
  let logs: string[];
  let passwordHash: string;
  const prisma = new FakePrisma();
  const mail = new MailServer();

  const post = (route: string, body: object, ip = newIp()) =>
    request(app.getHttpServer()).post(`/api/auth/${route}`).set('X-Forwarded-For', ip).send(body);
  const withoutIds = ({ body }: request.Response) => ({ ...body, timestamp: '', requestId: '' });
  const registered = async (email: string) => {
    await post('register', ROUTES.register(email)).expect(202);
    await outbox.settled();
    return mail.tokenFor(email, 'verify-email');
  };
  const resetLink = async (email: string) => {
    await post('forgot-password', { email }).expect(202);
    await outbox.settled();
    return mail.tokenFor(email, 'reset-password');
  };

  beforeAll(async () => {
    passwordHash = await new PasswordService().hash(PASSWORD);
    ({ app, outbox, logs } = await startApp({
      fakePrisma: prisma,
      mailUrl: await mail.start(),
      env: { TRUST_PROXY: 'loopback', NODE_ENV: 'development' },
    }));
  });

  afterAll(async () => {
    await app?.close();
    await mail.stop();
  });

  it('registers, verifies with the password and signs in', async () => {
    const email = 'ada@example.test';
    const reply = await post('register', {
      name: ' Ada ',
      email: ' ADA@example.test ',
      password: PASSWORD,
    }).expect(202);
    expect(reply.body).toEqual({
      message: 'If this address can receive an email from us, it is on its way.',
    });
    await outbox.settled();
    expect(prisma.users.find((user) => user.email === email)).toMatchObject({
      name: 'Ada',
      role: 'CUSTOMER',
      emailVerifiedAt: null,
    });
    const [message] = mail.to(email);
    expect(message?.text).toContain('https://app.example.test/verify-email#token=');
    expect(message?.text).not.toContain('Ada');

    const token = mail.tokenFor(email, 'verify-email');
    expect(JSON.stringify(prisma.authTokens)).not.toContain(token);
    await post('login', { email, password: PASSWORD }).expect(401);
    const session = await post('verify-email', { token, password: PASSWORD }).expect(200);
    expect(session.body.user).toMatchObject({ email, role: 'CUSTOMER' });
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${session.body.token}`)
      .expect(200);

    const again = await post('verify-email', { token, password: PASSWORD }).expect(400);
    expect(again.body.code).toBe('INVALID_OR_EXPIRED_LINK');
    await post('login', { email, password: PASSWORD }).expect(200);
  });

  it.each(emailRoutes)('/%s answers the same for every kind of address', async (route) => {
    prisma.addUser({ email: `verified-${route}@example.test`, passwordHash });
    prisma.addUser({
      email: `unverified-${route}@example.test`,
      passwordHash,
      emailVerifiedAt: null,
    });
    const replies: request.Response[] = [];
    for (const kind of ['unknown', 'verified', 'unverified']) {
      replies.push(await post(route, ROUTES[route](`${kind}-${route}@example.test`)).expect(202));
    }
    const headers = ({ headers: all }: request.Response) => ({
      ...all,
      date: '',
      'x-request-id': '',
    });
    for (const reply of replies) {
      expect(reply.body).toEqual(replies[0]?.body);
      expect(headers(reply)).toEqual(headers(replies[0] as request.Response));
    }
    await outbox.settled();
    const kinds = ['unknown', 'verified', 'unverified'].map((kind) =>
      mail.to(`${kind}-${route}@example.test`).map(({ subject }) => subject),
    );
    const [verify, reset, exists] = [
      'Verify your email address',
      'Reset your password',
      'Someone tried to register with this address',
    ];
    expect(kinds).toEqual(
      {
        register: [[verify], [exists], [verify]],
        'resend-verification': [[], [], [verify]],
        'forgot-password': [[], [reset], [reset]],
      }[route],
    );
  });

  it('does not let a second registration change an account', async () => {
    const email = 'twice@example.test';
    await registered(email);
    const before = { ...prisma.users.find((user) => user.email === email) };
    await post('register', { email, name: 'Mallory', password: NEW_PASSWORD }).expect(202);
    await outbox.settled();
    expect(prisma.users.filter((user) => user.email === email)).toEqual([before]);
  });

  it('cannot reveal an account by registering and then signing in', async () => {
    prisma.addUser({ email: 'victim@example.test', passwordHash });
    const replies: object[] = [];
    for (const email of ['victim@example.test', 'free@example.test']) {
      const ip = newIp();
      await post('register', { email, password: NEW_PASSWORD }).expect(202);
      const attempts: request.Response[] = [];
      for (let i = 0; i < 6; i++) {
        attempts.push(await post('login', { email, password: NEW_PASSWORD }, ip));
      }
      expect(attempts.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401, 429]);
      replies.push(withoutIds(attempts[0] as request.Response));
    }
    expect(replies[1]).toEqual(replies[0]);
  });

  it('rejects bad input, common passwords and attempts to choose a role', async () => {
    const valid = { email: 'input@example.test', password: PASSWORD };
    for (const [body, message] of [
      [{ ...valid, role: 'ADMIN' }, /role/],
      [{ ...valid, email: 'nope' }, /email/],
      [{ ...valid, password: 'short' }, /at least 12/],
      [{ ...valid, password: 'x!'.repeat(65) }, /at most 128/],
      [{ ...valid, password: 'Password1234' }, /too common/],
      [{ ...valid, password: 'qwertyqwerty' }, /too common/],
    ] as const) {
      const res = await post('register', body).expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(res.body.message.join()).toMatch(message);
      expect(JSON.stringify(res.body)).not.toMatch(/Password1234|qwertyqwerty/);
    }
    expect(prisma.users.some(({ email }) => email === valid.email)).toBe(false);

    prisma.addUser({ email: 'common-reset@example.test', passwordHash });
    const token = await resetLink('common-reset@example.test');
    const res = await post('reset-password', { token, password: 'P@ssw0rd12345' }).expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    await post('reset-password', { token, password: NEW_PASSWORD }).expect(204);
  });

  it('resets the password, ends all sessions and cancels all links', async () => {
    const user = prisma.addUser({ email: 'reset@example.test', passwordHash });
    const { email } = user;
    const sessions: string[] = [];
    for (let i = 0; i < 3; i++) {
      const res = await post('login', { email, password: PASSWORD }).expect(200);
      sessions.push(res.body.token);
    }
    const [first, second] = [await resetLink(email), await resetLink(email)];
    expect(first).not.toBe(second);

    await post('reset-password', { token: first, password: NEW_PASSWORD }).expect(204, {});
    for (const token of sessions) {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    }
    const replies: object[] = [];
    for (const token of [first, second, 'f'.repeat(64), 'malformed']) {
      const res = await post('reset-password', { token, password: NEW_PASSWORD }).expect(400);
      replies.push(withoutIds(res));
    }
    for (const reply of replies) expect(reply).toEqual(replies[0]);
    await post('login', { email, password: PASSWORD }).expect(401);
    await post('login', { email, password: NEW_PASSWORD }).expect(200);
    await outbox.settled();
    expect(mail.to(email).at(-1)?.subject).toBe('Your password was changed');
  });

  it('gives someone their address back when another person registered it first', async () => {
    const email = 'squatted@example.test';
    const link = await registered(email);
    await post('verify-email', { token: link, password: WRONG }).expect(401);
    const token = await resetLink(email);
    await post('reset-password', { token, password: NEW_PASSWORD }).expect(204);
    await post('login', { email, password: NEW_PASSWORD }).expect(200);
    await post('login', { email, password: PASSWORD }).expect(401);
    await post('verify-email', { token: link, password: PASSWORD }).expect(400);
  });

  it('refuses expired links and links of the other kind', async () => {
    const email = 'kinds@example.test';
    const verification = await registered(email);
    const reset = await resetLink(email);
    await post('reset-password', { token: verification, password: NEW_PASSWORD }).expect(400);
    await post('verify-email', { token: reset, password: PASSWORD }).expect(400);
    for (const row of prisma.authTokens) row.expiresAt = new Date();
    await post('reset-password', { token: reset, password: NEW_PASSWORD }).expect(400);
    const res = await post('verify-email', { token: verification, password: PASSWORD }).expect(400);
    expect(res.body.code).toBe('INVALID_OR_EXPIRED_LINK');
  });

  it('counts wrong passwords at verification with those at sign-in', async () => {
    const email = 'guess@example.test';
    const token = await registered(email);
    const ip = newIp();
    for (let i = 0; i < 3; i++) {
      const res = await post('verify-email', { token, password: WRONG }, ip).expect(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
    }
    for (let i = 0; i < 2; i++) await post('login', { email, password: WRONG }, ip).expect(401);
    await post('login', { email, password: WRONG }, ip).expect(429);
    await post('verify-email', { token, password: PASSWORD }, ip).expect(429);
    // The link itself still works.
    await post('verify-email', { token, password: PASSWORD }).expect(200);
  });

  describe('limits, under parallel requests', () => {
    const statuses = async (requests: PromiseLike<request.Response>[]) => {
      const all = await Promise.all(requests);
      const count = (status: number) => all.filter((res) => res.status === status).length;
      return { count, limited: all.filter(({ status }) => status === 429) };
    };

    it.each(emailRoutes)('sends one address at most 3 emails an hour: /%s', async (route) => {
      for (const [index, email] of ['known', 'unknown'].entries()) {
        const address = `${email}-limit-${route}@example.test`;
        if (index === 0) prisma.addUser({ email: address, passwordHash, emailVerifiedAt: null });
        const { count, limited } = await statuses(
          Array.from({ length: 8 }, () => post(route, ROUTES[route](address))),
        );
        expect([count(202), count(429)]).toEqual([3, 5]);
        expect(Number(limited[0]?.headers['retry-after'])).toBeGreaterThan(3_500);
      }
    });

    it('allows 10 registrations and 10 email requests per address of origin', async () => {
      const [ip, other] = [newIp(), newIp()];
      const registrations = await statuses(
        Array.from({ length: 13 }, (_, i) =>
          post('register', ROUTES.register(`r${i}@example.test`), ip),
        ),
      );
      expect(registrations.count(202)).toBe(10);
      const requests = await statuses(
        Array.from({ length: 13 }, (_, i) =>
          post(
            i % 2 ? 'forgot-password' : 'resend-verification',
            { email: `q${i}@example.test` },
            other,
          ),
        ),
      );
      expect(requests.count(202)).toBe(10);
    });

    it('allows 10 link submissions per address of origin', async () => {
      const ip = newIp();
      const { count } = await statuses(
        Array.from({ length: 13 }, (_, i) =>
          post(
            i % 2 ? 'reset-password' : 'verify-email',
            { token: 'e'.repeat(64), password: PASSWORD },
            ip,
          ),
        ),
      );
      expect([count(400), count(429)]).toEqual([10, 3]);
    });
  });

  it('keeps answering while the email provider fails', async () => {
    mail.failures.push(500, 500, 500, 403);
    await post('register', ROUTES.register('provider-down@example.test')).expect(202);
    await outbox.settled();
    await post('register', ROUTES.register('provider-refuses@example.test')).expect(202);
    await outbox.settled();
    expect(mail.to('provider-down@example.test')).toEqual([]);
    await request(app.getHttpServer()).get('/api/health/live').expect(200);
    await registered('provider-back@example.test');
  });

  it('never logs passwords, links, tokens, addresses or the provider key', async () => {
    await outbox.settled();
    const output = logs.join('');
    expect(output).toContain('Email sent');
    expect(output).toContain('Email not sent');
    const links = mail.requests.flatMap(({ text }) => text.match(/[0-9a-f]{64}/g) ?? []);
    expect(links.length).toBeGreaterThan(10);
    for (const secret of [
      PASSWORD,
      NEW_PASSWORD,
      WRONG,
      passwordHash,
      '@example.test',
      '#token=',
      'resend-key-canary',
      ...links,
    ]) {
      expect(output.includes(secret)).toBe(false);
    }
  });
});

describe('Accounts in production mode while Redis is down', () => {
  it('refuses all five requests before doing any work', async () => {
    const prisma = new FakePrisma();
    const { app } = await startApp({ fakePrisma: prisma, env: { NODE_ENV: 'production' } });
    const token = 'a'.repeat(64);
    try {
      for (const [route, body] of [
        ['register', { email: 'a@example.test', password: PASSWORD }],
        ['resend-verification', { email: 'a@example.test' }],
        ['forgot-password', { email: 'a@example.test' }],
        ['verify-email', { token, password: PASSWORD }],
        ['reset-password', { token, password: PASSWORD }],
      ] as const) {
        const res = await request(app.getHttpServer()).post(`/api/auth/${route}`).send(body);
        expect([route, res.status, res.body.code]).toEqual([route, 503, 'AUTH_UNAVAILABLE']);
      }
      expect(prisma.users).toEqual([]);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
