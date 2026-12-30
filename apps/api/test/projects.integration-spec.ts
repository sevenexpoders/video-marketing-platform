/**
 * Projects against the real PostgreSQL and Redis given in the environment (or
 * apps/api/.env), with the projects migration applied. Proves what the fakes
 * cannot: the owner filter in real SQL, the row lock behind the per-user
 * limit, the cascade on account deletion, the name check constraints, and
 * the rate limits in real Redis (keys under vmp-test only), including a Redis
 * outage through a local proxy.
 *
 * Creates temporary users under a reserved domain and deletes them (and so
 * their projects) afterwards, also when tests fail. The last step proves that
 * all other rows are unchanged.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PROJECT_LIMIT_PER_USER } from '@vmp/shared';
import { config } from 'dotenv';
import { Redis } from 'ioredis';
import request from 'supertest';
import { hashToken } from '../src/auth/session.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { startApp } from './support/start-app.js';
import { RedisProxy } from './support/redis-proxy.js';
import { databaseState, deleteTestUsers, testEmail } from './support/test-database.js';
import { TEST_KEY_PREFIX, testKeys } from './support/test-redis.js';

const DAY = 24 * 60 * 60 * 1000;

/** This file's own rate-limit keys (vmp-test:projects:…), and no other key. */
async function deleteProjectLimitKeys(redis: Redis): Promise<void> {
  const prefix = `${TEST_KEY_PREFIX}:projects:`;
  const keys = (await testKeys(redis)).filter((key) => key.startsWith(prefix));
  if (keys.length > 0) await redis.del(...keys);
}

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('Projects (integration)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let stateBefore: unknown;
  let proxy: RedisProxy;
  let redis: Redis;

  /** A temporary user with a session, made directly in the database. */
  const signedIn = async (name: string, role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') => {
    const user = await prisma.user.create({
      data: { email: testEmail(name), role, emailVerifiedAt: new Date() },
    });
    const token = randomBytes(32).toString('base64url');
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + DAY),
      },
    });
    return { user, token };
  };
  const as = (token: string) => {
    const server = app.getHttpServer();
    return {
      get: (path: string) =>
        request(server).get(`/api${path}`).set('Authorization', `Bearer ${token}`),
      post: (path: string, body: object) =>
        request(server).post(`/api${path}`).set('Authorization', `Bearer ${token}`).send(body),
      patch: (path: string, body: object) =>
        request(server).patch(`/api${path}`).set('Authorization', `Bearer ${token}`).send(body),
      delete: (path: string) =>
        request(server).delete(`/api${path}`).set('Authorization', `Bearer ${token}`),
    };
  };

  beforeAll(async () => {
    config({ quiet: true });
    const redisUrl = process.env.REDIS_URL ?? '';
    redis = new Redis(redisUrl);
    await deleteProjectLimitKeys(redis); // Left behind if an earlier run was killed.
    proxy = new RedisProxy(new URL(redisUrl));
    const proxied = new URL(redisUrl);
    proxied.hostname = '127.0.0.1';
    proxied.port = String(await proxy.start());
    ({ app, prisma } = await startApp({
      env: {
        NODE_ENV: 'development',
        REDIS_URL: proxied.toString(),
        REDIS_KEY_PREFIX: TEST_KEY_PREFIX,
      },
    }));
    await deleteTestUsers(prisma); // Left behind if an earlier run was killed.
    stateBefore = await databaseState(prisma);
  }, 60_000);

  afterAll(async () => {
    try {
      if (prisma) {
        await deleteTestUsers(prisma);
        if (stateBefore) expect(await databaseState(prisma)).toEqual(stateBefore);
      }
    } finally {
      await app?.close();
      await proxy?.stop();
      try {
        if (redis) await deleteProjectLimitKeys(redis);
      } finally {
        redis?.disconnect();
      }
    }
  });

  it('creates, lists, renames and deletes with the owner filter in real SQL', async () => {
    const alice = await signedIn('projects-alice');
    const bob = await signedIn('projects-bob');
    const created = await as(alice.token).post('/projects', { name: ' Launch ' }).expect(201);
    expect(created.body.name).toBe('Launch');
    await as(bob.token).post('/projects', { name: 'Bob only' }).expect(201);

    const list = await as(alice.token).get('/projects').expect(200);
    expect(list.body.items.map((p: { name: string }) => p.name)).toEqual(['Launch']);

    const id = created.body.id as string;
    await as(bob.token).get(`/projects/${id}`).expect(404);
    await as(bob.token).patch(`/projects/${id}`, { name: 'Stolen' }).expect(404);
    await as(bob.token).delete(`/projects/${id}`).expect(404);

    const renamed = await as(alice.token).patch(`/projects/${id}`, { name: 'Final' }).expect(200);
    expect(Date.parse(renamed.body.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(created.body.updatedAt),
    );
    await as(alice.token).delete(`/projects/${id}`).expect(204);
    await as(alice.token).get(`/projects/${id}`).expect(404);
  });

  it('pages through rows that share a creation time', async () => {
    const { user, token } = await signedIn('projects-pages');
    const createdAt = new Date();
    await prisma.project.createMany({
      data: Array.from({ length: 5 }, (_, i) => ({ userId: user.id, name: `Tie ${i}`, createdAt })),
    });
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res: request.Response = await as(token)
        .get(`/projects?limit=2${cursor ? `&cursor=${cursor}` : ''}`)
        .expect(200);
      seen.push(...res.body.items.map((p: { id: string }) => p.id));
      cursor = res.body.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(5);
    expect(seen).toHaveLength(5);
  });

  it('holds the limit under parallel requests, with real row locks', async () => {
    const { user, token } = await signedIn('projects-limit');
    await prisma.project.createMany({
      data: Array.from({ length: PROJECT_LIMIT_PER_USER - 1 }, (_, i) => ({
        userId: user.id,
        name: `Filler ${i}`,
      })),
    });
    const results = await Promise.all(
      Array.from({ length: 4 }, (_, i) => as(token).post('/projects', { name: `Race ${i}` })),
    );
    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409, 409, 409]);
    expect(await prisma.project.count({ where: { userId: user.id } })).toBe(PROJECT_LIMIT_PER_USER);
  });

  it("deletes a user's projects with the account, and only theirs", async () => {
    const gone = await signedIn('projects-gone');
    const stays = await signedIn('projects-stays');
    await as(gone.token).post('/projects', { name: 'Goes' }).expect(201);
    await as(stays.token).post('/projects', { name: 'Stays' }).expect(201);
    await prisma.user.delete({ where: { id: gone.user.id } });
    expect(await prisma.project.count({ where: { userId: gone.user.id } })).toBe(0);
    expect(await prisma.project.count({ where: { userId: stays.user.id } })).toBe(1);
  });

  it('refuses blank names and unknown owners in the database itself', async () => {
    const { user } = await signedIn('projects-constraints');
    await expect(
      prisma.$executeRaw`INSERT INTO projects (id, user_id, name, updated_at) VALUES (${randomUUID()}::uuid, ${user.id}::uuid, '   ', now())`,
    ).rejects.toThrow();
    await expect(
      prisma.project.create({ data: { userId: randomUUID(), name: 'Orphan' } }),
    ).rejects.toThrow();
  });

  it('stores names in any script and refuses invisible formatting in the database itself', async () => {
    const { user, token } = await signedIn('projects-names');
    const names = [
      'إطلاق المنتج ٢٠٢٧',
      'می‌خواهم ویدیو',
      '春季新品发布',
      '👩‍👩‍👧‍👦 Family',
      '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F} Wales',
    ];
    for (const name of names) {
      const res = await as(token).post('/projects', { name }).expect(201);
      expect(res.body.name).toBe(name);
    }
    const composed = await as(token).post('/projects', { name: 'Cafe\u0301' }).expect(201);
    expect(composed.body.name).toBe('Caf\u00e9');
    await as(token).post('/projects', { name: 'A\u202Eevil' }).expect(400);

    for (const name of [
      'A\u202Eevil',
      'a\u200Bb',
      'a\u2066b',
      '\u3164',
      'a\uE000b',
      'Cafe\u0301',
    ]) {
      await expect(
        prisma.$executeRaw`INSERT INTO projects (id, user_id, name, updated_at) VALUES (${randomUUID()}::uuid, ${user.id}::uuid, ${name}, now())`,
      ).rejects.toThrow();
    }
  });

  it('rate limits creates in real Redis, also for parallel requests', async () => {
    const { user, token } = await signedIn('projects-rate');
    const results = await Promise.all(
      Array.from({ length: 25 }, (_, i) => as(token).post('/projects', { name: `Burst ${i}` })),
    );
    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      ...Array<number>(20).fill(201),
      ...Array<number>(5).fill(429),
    ]);
    const refused = results.find((r) => r.status === 429)!;
    expect(refused.body.code).toBe('RATE_LIMITED');
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    expect(await prisma.project.count({ where: { userId: user.id } })).toBe(20);

    const keys = (await testKeys(redis)).filter((key) => key.endsWith(user.id));
    expect(keys.sort()).toEqual([
      `${TEST_KEY_PREFIX}:projects:create:10m:${user.id}`,
      `${TEST_KEY_PREFIX}:projects:create:24h:${user.id}`,
    ]);
    for (const key of keys) expect(await redis.ttl(key)).toBeGreaterThan(0);
  });

  it('refuses project changes with 503 while Redis is down, never counting in memory', async () => {
    const { user, token } = await signedIn('projects-outage');
    const project = await prisma.project.create({ data: { userId: user.id, name: 'Before' } });
    await proxy.stop();
    try {
      await vi.waitFor(
        async () => {
          const res = await as(token).post('/projects', { name: 'During' });
          expect(res.status).toBe(503);
          expect(res.body.code).toBe('PROJECTS_UNAVAILABLE');
        },
        { timeout: 15_000, interval: 250 },
      );
      await as(token).patch(`/projects/${project.id}`, { name: 'During' }).expect(503);
      await as(token).delete(`/projects/${project.id}`).expect(503);
      await as(token).get(`/projects/${project.id}`).expect(200);
      expect(await prisma.project.findMany({ where: { userId: user.id } })).toEqual([
        expect.objectContaining({ name: 'Before' }),
      ]);
    } finally {
      await proxy.start();
    }
    await vi.waitFor(
      () => as(token).patch(`/projects/${project.id}`, { name: 'After' }).expect(200),
      { timeout: 15_000, interval: 250 },
    );
  });
});
