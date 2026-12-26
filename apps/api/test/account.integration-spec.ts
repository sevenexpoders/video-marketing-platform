/**
 * Registration, verification and reset against the real PostgreSQL and Redis
 * named in apps/api/.env. Emails go to a local stand-in. Temporary users are
 * deleted afterwards, also when tests fail.
 */
import { randomBytes } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { config } from 'dotenv';
import { Redis } from 'ioredis';
import request from 'supertest';
import type { EmailOutbox } from '../src/email/email-outbox.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { MailServer } from './support/mail-server.js';
import { RedisProxy } from './support/redis-proxy.js';
import { startApp } from './support/start-app.js';
import {
  addedOtherKeys,
  deleteTestKeys,
  otherKeys,
  TEST_KEY_PREFIX,
  testKeys,
} from './support/test-redis.js';
import { databaseState, deleteTestUsers, testEmail } from './support/test-database.js';

const PASSWORD = `first ${randomBytes(12).toString('hex')}`;
const NEW_PASSWORD = `second ${randomBytes(12).toString('hex')}`;
/** Every request from another network, so that only the limit under test applies. */
const newIp = () =>
  `2001:db8:${randomBytes(2).toString('hex')}:${randomBytes(2).toString('hex')}::1`;

type Work = (tx: Record<string | symbol, unknown>) => Promise<unknown>;
type Transaction = (work: Work) => Promise<unknown>;

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('Accounts (integration)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let outbox: EmailOutbox;
  let logs: string[];
  let redis: Redis;
  let proxy: RedisProxy;
  let otherKeysBefore: Set<string>;
  let stateBefore: unknown;
  const mail = new MailServer();

  const post = (route: string, body: object, ip = newIp()) =>
    request(app.getHttpServer()).post(`/api/auth/${route}`).set('X-Forwarded-For', ip).send(body);
  const me = (token: string) =>
    request(app.getHttpServer()).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  const register = async (name: string) => {
    const email = testEmail(name);
    await post('register', { email, password: PASSWORD }).expect(202);
    await outbox.settled();
    return { email, link: mail.tokenFor(email, 'verify-email') };
  };
  const createVerified = async (name: string) => {
    const { email, link } = await register(name);
    const res = await post('verify-email', { token: link, password: PASSWORD }).expect(200);
    return { email, id: res.body.user.id as string, session: res.body.token as string };
  };
  const resetLink = async (email: string) => {
    await post('forgot-password', { email }).expect(202);
    await outbox.settled();
    return mail.tokenFor(email, 'reset-password');
  };
  const rows = async (userId: string) => ({
    sessions: await prisma.session.count({ where: { userId } }),
    links: await prisma.authToken.count({ where: { userId } }),
  });
  /** Changes how the next transaction runs, to hold it or break it. */
  const interceptTransaction = (
    change: (original: Transaction, work: Work) => Promise<unknown>,
  ) => {
    const original = prisma.$transaction.bind(prisma) as unknown as Transaction;
    vi.spyOn(prisma, '$transaction').mockImplementationOnce(((work: Work) =>
      change(original, work)) as never);
  };

  beforeAll(async () => {
    config({ quiet: true });
    const redisUrl = process.env.REDIS_URL ?? '';
    redis = new Redis(redisUrl);
    // Left behind if an earlier run was killed. Only test keys are touched.
    await deleteTestKeys(redis);
    otherKeysBefore = await otherKeys(redis);
    proxy = new RedisProxy(new URL(redisUrl));
    const proxied = new URL(redisUrl);
    proxied.hostname = '127.0.0.1';
    proxied.port = String(await proxy.start());
    ({ app, prisma, outbox, logs } = await startApp({
      mailUrl: await mail.start(),
      env: {
        NODE_ENV: 'production',
        TRUST_PROXY: 'loopback',
        REDIS_URL: proxied.toString(),
        REDIS_KEY_PREFIX: TEST_KEY_PREFIX,
      },
    }));
    await deleteTestUsers(prisma);
    stateBefore = await databaseState(prisma);
  }, 60_000);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    try {
      if (prisma) {
        // An email still being prepared could otherwise add a row afterwards.
        await outbox.settled();
        await deleteTestUsers(prisma);
        if (stateBefore) expect(await databaseState(prisma)).toEqual(stateBefore);
      }
      if (otherKeysBefore) {
        await deleteTestKeys(redis);
        expect(await addedOtherKeys(redis, otherKeysBefore)).toEqual([]);
      }
    } finally {
      await app?.close();
      await proxy?.stop();
      await mail.stop();
      redis?.disconnect();
    }
  }, 60_000);

  it('registers, verifies, resets and signs in', async () => {
    const { email, id, session } = await createVerified('flow');
    await me(session).expect(200);
    const token = await resetLink(email);
    const [stored] = await prisma.$queryRaw<{ row: string }[]>`
      SELECT t::text AS row FROM auth_tokens t WHERE user_id = ${id}::uuid`;
    expect(stored?.row).toBeTruthy();
    expect(stored?.row).not.toContain(token);

    await post('reset-password', { token, password: NEW_PASSWORD }).expect(204);
    await me(session).expect(401);
    expect(await rows(id)).toEqual({ sessions: 0, links: 0 });
    await post('login', { email, password: PASSWORD }).expect(401);
    await post('login', { email, password: NEW_PASSWORD }).expect(200);
  });

  it('lets exactly one of 10 simultaneous verifications through', async () => {
    const { email, link } = await register('verify-race');
    const all = await Promise.all(
      // 5 per email and address are allowed, so these come from different ones.
      Array.from({ length: 10 }, () => post('verify-email', { token: link, password: PASSWORD })),
    );
    expect(all.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([
      200,
      ...Array(9).fill(400),
    ]);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await rows(user.id)).toEqual({ sessions: 1, links: 0 });
  });

  it('lets exactly one of 10 simultaneous resets through', async () => {
    const { email } = await createVerified('reset-race');
    const token = await resetLink(email);
    const passwords = Array.from({ length: 10 }, (_, i) => `${NEW_PASSWORD} ${i}`);
    const all = await Promise.all(
      passwords.map((password) => post('reset-password', { token, password })),
    );
    expect(all.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([
      204,
      ...Array(9).fill(400),
    ]);
    const winner = passwords[all.findIndex(({ status }) => status === 204)];
    await post('login', { email, password: winner }).expect(200);
  });

  it('lets one of two different links win when used together', async () => {
    const { email } = await createVerified('two-links');
    const [first, second] = [await resetLink(email), await resetLink(email)];
    const all = await Promise.all([
      post('reset-password', { token: first, password: `${NEW_PASSWORD} a` }),
      post('reset-password', { token: second, password: `${NEW_PASSWORD} b` }),
    ]);
    expect(all.map(({ status }) => status).toSorted((a, b) => a - b)).toEqual([204, 400]);
  });

  it('keeps a link usable after a wrong password', async () => {
    const { link } = await register('wrong-password');
    await post('verify-email', { token: link, password: 'something else' }).expect(401);
    await post('verify-email', { token: link, password: PASSWORD }).expect(200);
  });

  it('changes nothing when a reset fails halfway', async () => {
    const { email, id, session } = await createVerified('rollback');
    const token = await resetLink(email);
    const before = await databaseState(prisma);
    const broken = { deleteMany: () => Promise.reject(new Error('connection lost')) };
    interceptTransaction((original, work) =>
      original((tx) =>
        // By now the link is used up and the new password written.
        work(new Proxy(tx, { get: (target, key) => (key === 'session' ? broken : target[key]) })),
      ),
    );
    await post('reset-password', { token, password: NEW_PASSWORD }).expect(500);
    expect(await databaseState(prisma)).toEqual(before);
    expect(await rows(id)).toEqual({ sessions: 1, links: 1 });
    await me(session).expect(200);
    await post('reset-password', { token, password: NEW_PASSWORD }).expect(204);
  });

  it('stops a sign-in that checked the old password before a reset', async () => {
    const { email, id } = await createVerified('login-race');
    const token = await resetLink(email);
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    let held = () => {};
    const waiting = new Promise<void>((resolve) => (held = resolve));
    interceptTransaction(async (original, work) => {
      held();
      await gate;
      return original(work);
    });
    // Sends the request now; supertest otherwise waits until it is awaited.
    const login = post('login', { email, password: PASSWORD }).then((res) => res);
    await waiting;
    await post('reset-password', { token, password: NEW_PASSWORD }).expect(204);
    release();
    const res = await login;
    expect([res.status, res.body.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect(await rows(id)).toEqual({ sessions: 0, links: 0 });
  });

  it('leaves no session of the old password, whatever the timing', async () => {
    const { email, id } = await createVerified('login-storm');
    const token = await resetLink(email);
    const [reset] = await Promise.all([
      post('reset-password', { token, password: NEW_PASSWORD }),
      ...Array.from({ length: 8 }, (_, i) =>
        new Promise((resolve) => setTimeout(resolve, i * 40)).then(() =>
          post('login', { email, password: PASSWORD }),
        ),
      ),
    ]);
    expect(reset.status).toBe(204);
    expect(await rows(id)).toEqual({ sessions: 0, links: 0 });
  });

  it('shares limits through Redis without storing addresses or links', async () => {
    const { email } = await register('limits');
    // Registering was the first of the 3 emails.
    const all = await Promise.all(
      Array.from({ length: 8 }, () => post('forgot-password', { email })),
    );
    expect(all.filter(({ status }) => status === 202)).toHaveLength(2);
    expect(all.filter(({ status }) => status === 429)).toHaveLength(6);
    const keys = (await testKeys(redis)).filter((key) => key.includes(':auth:'));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.join()).not.toContain('@');
    for (const key of keys) {
      expect(await redis.ttl(key)).toBeGreaterThan(0);
      expect(await redis.get(key)).toMatch(/^\d+$/);
    }
    await outbox.settled();
  });

  it('takes about as long for known as for unknown addresses', async () => {
    const { email: verified } = await createVerified('timing');
    const { email: unverified } = await register('timing');
    const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;
    const time = async (route: string, body: object) => {
      const startedAt = performance.now();
      await post(route, body).expect(202);
      const elapsed = performance.now() - startedAt;
      await outbox.settled();
      return elapsed;
    };
    const measured: Record<string, number> = {};
    for (const route of ['register', 'forgot-password']) {
      const times: Record<string, number[]> = { unknown: [], verified: [], unverified: [] };
      for (let i = 0; i < 9; i++) {
        // The 3-per-hour limit would stop repeated use of one address.
        const recipients = (await testKeys(redis)).filter((key) =>
          key.includes(':auth:recipient:'),
        );
        if (recipients.length > 0) await redis.del(...recipients);
        const emails = { unknown: testEmail('timing-new'), verified, unverified };
        for (const [kind, email] of Object.entries(emails)) {
          const body = route === 'register' ? { email, password: PASSWORD } : { email };
          times[kind]?.push(await time(route, body));
        }
      }
      for (const [kind, values] of Object.entries(times)) {
        measured[`${route} ${kind}`] = Math.round(median(values));
      }
      const medians = Object.values(times).map(median);
      expect(Math.max(...medians) - Math.min(...medians)).toBeLessThan(40);
    }
    console.info('Median reply times in ms:', measured);
  }, 90_000);

  it('answers 503 during a Redis outage, then recovers', async () => {
    const email = testEmail('outage');
    const token = 'a'.repeat(64);
    await proxy.stop();
    try {
      for (const [route, body] of [
        ['register', { email, password: PASSWORD }],
        ['resend-verification', { email }],
        ['forgot-password', { email }],
        ['verify-email', { token, password: PASSWORD }],
        ['reset-password', { token, password: PASSWORD }],
      ] as const) {
        await vi.waitFor(async () => {
          const res = await post(route, body);
          expect([route, res.status, res.body.code]).toEqual([route, 503, 'AUTH_UNAVAILABLE']);
        });
      }
      expect(await prisma.user.count({ where: { email } })).toBe(0);
    } finally {
      await proxy.start();
    }
    await vi.waitFor(() => post('forgot-password', { email }).expect(202), {
      timeout: 15_000,
      interval: 250,
    });
  });

  it('never logs passwords, links or addresses', () => {
    const output = logs.join('');
    expect(output).toContain('Email sent');
    const links = mail.requests.flatMap(({ text }) => text.match(/[0-9a-f]{64}/g) ?? []);
    for (const secret of [PASSWORD, NEW_PASSWORD, '.invalid', '#token=', ...links]) {
      expect(output.includes(secret)).toBe(false);
    }
  });
});
