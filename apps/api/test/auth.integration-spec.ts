/**
 * Sign-in against the real PostgreSQL and Redis named in apps/api/.env.
 *
 * Creates temporary users under a reserved domain and deletes them afterwards,
 * also when tests fail. The last step proves that all other rows are unchanged.
 */
import { randomBytes } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { UserRole } from '@vmp/shared';
import { config } from 'dotenv';
import { Redis } from 'ioredis';
import request from 'supertest';
import { hashToken } from '../src/auth/session.service.js';
import { Roles } from '../src/common/auth/roles.decorator.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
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

@Controller('test-only')
class TestOnlyController {
  @Roles(['ADMIN'])
  @Get('admin')
  admin() {
    return { ok: true };
  }
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const PASSWORD = `test-${randomBytes(12).toString('hex')}`;
const ago = (ms: number) => new Date(Date.now() - ms);

// Random, so a run is not limited by attempts from the previous one.
const newIp = () => `198.51.100.${1 + ((randomBytes(1)[0] ?? 0) % 254)}`;

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('Authentication (integration)', () => {
  let app: NestExpressApplication;
  let production: NestExpressApplication;
  let prisma: PrismaService;
  let proxy: RedisProxy;
  let redis: Redis;
  let passwordHash: string;
  let logs: string[];
  let stateBefore: unknown;
  let otherKeysBefore: Set<string>;
  const tokens: string[] = [];

  const login = (
    email: string,
    { password = PASSWORD, ip = newIp(), token = '', on = app } = {},
  ) => {
    const req = request(on.getHttpServer()).post('/api/auth/login').set('X-Forwarded-For', ip);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req.send({ email, password });
  };
  const signIn = async (email: string, options = {}) => {
    const res = await login(email, options).expect(200);
    tokens.push(res.body.token);
    return res.body.token as string;
  };
  const get = (path: string, token: string, on = app) =>
    request(on.getHttpServer()).get(`/api${path}`).set('Authorization', `Bearer ${token}`);
  const createUser = (name: string, role: UserRole = 'CUSTOMER') =>
    prisma.user.create({
      data: { email: testEmail(name), role, passwordHash, emailVerifiedAt: new Date() },
    });
  const rowFor = (token: string) =>
    prisma.session.findUnique({ where: { tokenHash: hashToken(token) } });
  const changeRow = (token: string, data: { [K in 'createdAt' | 'lastUsedAt']?: Date }) =>
    prisma.session.update({ where: { tokenHash: hashToken(token) }, data });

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
    const env = {
      REDIS_URL: proxied.toString(),
      TRUST_PROXY: 'loopback',
      REDIS_KEY_PREFIX: TEST_KEY_PREFIX,
    };
    const controllers = [TestOnlyController];
    ({ app, prisma, logs } = await startApp({
      controllers,
      env: { ...env, NODE_ENV: 'development' },
    }));
    ({ app: production } = await startApp({
      controllers,
      env: { ...env, NODE_ENV: 'production' },
    }));

    await deleteTestUsers(prisma); // Left behind if an earlier run was killed.
    stateBefore = await databaseState(prisma);
    passwordHash = await hash(PASSWORD, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  }, 60_000);

  afterAll(async () => {
    try {
      if (prisma) {
        await deleteTestUsers(prisma);
        if (stateBefore) expect(await databaseState(prisma)).toEqual(stateBefore);
      }
      if (otherKeysBefore) {
        await deleteTestKeys(redis);
        expect(await addedOtherKeys(redis, otherKeysBefore)).toEqual([]);
      }
    } finally {
      await app?.close();
      await production?.close();
      await proxy?.stop();
      redis?.disconnect();
    }
  }, 60_000);

  it('signs in, reads the session and signs out', async () => {
    const user = await createUser('flow');
    const token = await signIn(user.email.toUpperCase());

    const row = await rowFor(token);
    expect(row).toMatchObject({ userId: user.id });
    expect(row).not.toHaveProperty('tokenHash');
    const [stored] = await prisma.$queryRaw<{ row: string }[]>`
      SELECT s::text AS row FROM sessions s WHERE user_id = ${user.id}::uuid`;
    expect(stored?.row).toContain(hashToken(token));
    expect(stored?.row).not.toContain(token);

    const me = await get('/auth/me', token).expect(200);
    expect(me.body.user).toEqual({
      id: user.id,
      email: user.email,
      name: null,
      role: 'CUSTOMER',
    });
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    expect(await rowFor(token)).toBeNull();
    await get('/auth/me', token).expect(401);
  });

  it('leaves password hashes out of query results by default', async () => {
    const { id } = await createUser('omit');
    expect(await prisma.user.findUnique({ where: { id } })).not.toHaveProperty('passwordHash');
  });

  it('keeps other devices signed in when one browser signs in again', async () => {
    const { email } = await createUser('devices');
    const [laptop, phone, tablet] = [await signIn(email), await signIn(email), await signIn(email)];
    const laptopAgain = await signIn(email, { token: laptop });
    await get('/auth/me', laptop).expect(401);
    for (const token of [phone, tablet, laptopAgain]) await get('/auth/me', token).expect(200);
  });

  it.each([
    { role: 'CUSTOMER', idle: 7 * DAY, max: 30 * DAY },
    { role: 'ADMIN', idle: HOUR, max: 12 * HOUR },
  ] as const)('ends $role sessions at the idle and maximum limits', async ({ role, idle, max }) => {
    const { email } = await createUser(`expiry-${role.toLowerCase()}`, role);
    const [unused, old] = [await signIn(email), await signIn(email)];

    await changeRow(unused, { lastUsedAt: ago(idle - MINUTE) });
    await get('/auth/me', unused).expect(200);
    await changeRow(unused, { lastUsedAt: ago(idle + 1_000) });
    await get('/auth/me', unused).expect(401);
    expect(await rowFor(unused)).toBeNull();

    await changeRow(old, { createdAt: ago(max - MINUTE) });
    await get('/auth/me', old).expect(200);
    await changeRow(old, { createdAt: ago(max + 1_000) });
    await get('/auth/me', old).expect(401);
    expect(await rowFor(old)).toBeNull();
  });

  it('saves the last use at most once a minute', async () => {
    const { email } = await createUser('touch');
    const token = await signIn(email);
    const recent = ago(30_000);
    await changeRow(token, { lastUsedAt: recent });
    await get('/auth/me', token).expect(200);
    expect((await rowFor(token))?.lastUsedAt).toEqual(recent);

    await changeRow(token, { lastUsedAt: ago(2 * MINUTE) });
    await get('/auth/me', token).expect(200);
    expect(Date.now() - ((await rowFor(token))?.lastUsedAt.getTime() ?? 0)).toBeLessThan(30_000);
  });

  it('applies a promotion or demotion on the next request', async () => {
    const { id, email } = await createUser('role');
    const setRole = (role: UserRole) => prisma.user.update({ where: { id }, data: { role } });
    const token = await signIn(email);
    await get('/test-only/admin', token).expect(403);

    await setRole('ADMIN');
    await get('/test-only/admin', token).expect(200);
    const me = await get('/auth/me', token).expect(200);
    expect(me.body.user.role).toBe('ADMIN');
    // The admin maximum now applies to a session that started with the customer one.
    expect(Date.parse(me.body.expiresAt) - Date.now()).toBeLessThanOrEqual(12 * HOUR);

    await setRole('CUSTOMER');
    await get('/test-only/admin', token).expect(403);

    await setRole('ADMIN');
    await changeRow(token, { lastUsedAt: ago(2 * HOUR) });
    await get('/test-only/admin', token).expect(401);
  });

  it('strengthens an outdated password hash at sign-in', async () => {
    const { id, email } = await createUser('rehash');
    const weak = await hash(PASSWORD, { memoryCost: 8_192, timeCost: 1, parallelism: 1 });
    await prisma.user.update({ where: { id }, data: { passwordHash: weak } });
    await signIn(email);
    const after = await prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    expect(after?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    await signIn(email);
  });

  it('shares the limits through Redis and holds under parallel requests', async () => {
    const { email } = await createUser('limits');
    const ip = `2001:db8:${randomBytes(2).toString('hex')}:1::`;
    // Half to each app, from different addresses in one IPv6 network.
    const replies = await Promise.all(
      Array.from({ length: 16 }, (_, i) =>
        login(email, {
          password: 'wrong',
          ip: `${ip}${i + 1}`,
          on: i % 2 ? app : production,
        }),
      ),
    );
    expect(replies.filter(({ status }) => status === 401)).toHaveLength(5);
    expect(replies.filter(({ status }) => status === 429)).toHaveLength(11);

    const keys = await testKeys(redis);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.join()).not.toContain('@');
    for (const key of keys) expect(await redis.ttl(key)).toBeGreaterThan(0);
  });

  it('handles a Redis outage: memory in development, refusal in production', async () => {
    const { email } = await createUser('outage');
    const token = await signIn(email, { on: production });
    await proxy.stop();
    try {
      await vi.waitFor(async () => {
        const res = await login(email, { on: production });
        expect(res.status).toBe(503);
        expect(res.body.code).toBe('AUTH_UNAVAILABLE');
      });
      await get('/auth/me', token, production).expect(200);

      const ip = newIp();
      await signIn(email, { ip });
      for (let i = 0; i < 5; i++) await login(email, { password: 'wrong', ip }).expect(401);
      await login(email, { password: 'wrong', ip }).expect(429);
    } finally {
      await proxy.start();
    }
    await vi.waitFor(() => signIn(email, { on: production }), { timeout: 15_000, interval: 250 });
  });

  it('never logs passwords, tokens or hashes', () => {
    const output = logs.join('');
    expect(output).toContain('/api/auth/login');
    for (const secret of [PASSWORD, passwordHash, ...tokens, ...tokens.map(hashToken)]) {
      expect(output.includes(secret)).toBe(false);
    }
  });
});
