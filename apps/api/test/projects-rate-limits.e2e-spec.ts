/**
 * Per-user rate limits on project changes, over HTTP with a fake database and
 * an in-process Redis (FakeRedis, atomic like the real Lua script): the
 * numbers, parallel requests, two API servers sharing one Redis, invalid
 * requests not counted, reads never limited, and a Redis outage answered with
 * 503 rather than counted in memory.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { INTERNAL_REQUEST_HEADERS } from '@vmp/shared';
import request from 'supertest';
import { hashToken } from '../src/auth/session.service.js';
import { FakePrisma } from './support/fake-prisma.js';
import { FakeRedis } from './support/fake-redis.js';
import { startApp } from './support/start-app.js';

const HOUR = 60 * 60 * 1000;
/** REDIS_KEY_PREFIX of these apps (the default). */
const PREFIX = 'vmp';

describe('Project rate limits (e2e, fake database and Redis)', () => {
  let app: NestExpressApplication;
  let second: NestExpressApplication;
  const prisma = new FakePrisma();
  const redis = new FakeRedis();

  const signedIn = (email: string) => {
    const user = prisma.addUser({ email });
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    prisma.sessions.push({
      id: randomUUID(),
      userId: user.id,
      tokenHash: hashToken(token),
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + 24 * HOUR),
    });
    return { user, token };
  };

  const api = (token: string, on: NestExpressApplication = app) => {
    const server = on.getHttpServer();
    const auth = <T extends request.Test>(req: T) => req.set('Authorization', `Bearer ${token}`);
    return {
      get: (path: string) => auth(request(server).get(`/api${path}`)),
      post: (path: string, body: object) => auth(request(server).post(`/api${path}`)).send(body),
      patch: (path: string, body: object) => auth(request(server).patch(`/api${path}`)).send(body),
      delete: (path: string) => auth(request(server).delete(`/api${path}`)),
    };
  };

  const statuses = (results: request.Response[]) =>
    results.map((r) => r.status).sort((a, b) => a - b);
  const times = (n: number, status: number) => Array<number>(n).fill(status);
  const ownProjects = (userId: string) => prisma.projects.filter((p) => p.userId === userId);

  /** A refusal for too many changes: 429, the usual error shape, a Retry-After header. */
  const expectRateLimited = (res: request.Response, maxSeconds: number) => {
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ statusCode: 429, code: 'RATE_LIMITED' });
    const retryAfter = Number(res.headers['retry-after']);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(maxSeconds);
  };

  beforeAll(async () => {
    ({ app } = await startApp({ fakePrisma: prisma, redis }));
    // A second API server on the same Redis, as when Render runs two.
    ({ app: second } = await startApp({ fakePrisma: prisma, redis }));
  });

  afterAll(async () => {
    await app?.close();
    await second?.close();
  });

  beforeEach(() => {
    redis.status = 'ready';
    redis.failCommands = null;
  });

  it('allows 20 creates in 10 minutes, also when 25 arrive at once on two servers', async () => {
    const { user, token } = signedIn('burst@example.test');
    const results = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        api(token, i % 2 ? second : app).post('/projects', { name: `Burst ${i}` }),
      ),
    );
    expect(statuses(results)).toEqual([...times(20, 201), ...times(5, 429)]);
    for (const refused of results.filter((r) => r.status === 429)) {
      expectRateLimited(refused, 10 * 60);
    }
    // Refused requests never reached the database.
    expect(ownProjects(user.id)).toHaveLength(20);

    // Per user: someone else creates as usual.
    const other = signedIn('burst-other@example.test');
    await api(other.token).post('/projects', { name: 'Unaffected' }).expect(201);
  });

  it('allows 200 creates in 24 hours, and gives the 10-minute count back when that refuses', async () => {
    const { user, token } = signedIn('daily@example.test');
    const daily = `${PREFIX}:projects:create:24h:${user.id}`;
    const short = `${PREFIX}:projects:create:10m:${user.id}`;
    redis.seed(daily, 199, (5 * HOUR) / 1000);

    await api(token).post('/projects', { name: 'Number 200' }).expect(201);
    const refused = await api(token).post('/projects', { name: 'Number 201' });
    expectRateLimited(refused, 5 * 60 * 60);
    expect(ownProjects(user.id).map((p) => p.name)).toEqual(['Number 200']);
    expect(redis.peek(short)).toBe(1);
  });

  it('allows 60 renames in 10 minutes', async () => {
    const { user, token } = signedIn('renames@example.test');
    const project = prisma.addProject({ userId: user.id, name: 'Start' });
    const results = await Promise.all(
      Array.from({ length: 65 }, (_, i) =>
        api(token, i % 2 ? second : app).patch(`/projects/${project.id}`, { name: `Name ${i}` }),
      ),
    );
    expect(statuses(results)).toEqual([...times(60, 200), ...times(5, 429)]);
    expectRateLimited(
      results.find((r) => r.status === 429)!,
      10 * 60,
    );
  });

  it('allows 60 deletes in 10 minutes', async () => {
    const { user, token } = signedIn('deletes@example.test');
    const projects = Array.from({ length: 65 }, (_, i) =>
      prisma.addProject({ userId: user.id, name: `Delete ${i}` }),
    );
    const results = await Promise.all(
      projects.map(({ id }, i) => api(token, i % 2 ? second : app).delete(`/projects/${id}`)),
    );
    expect(statuses(results)).toEqual([...times(60, 204), ...times(5, 429)]);
    expect(ownProjects(user.id)).toHaveLength(5);
  });

  it('does not count invalid requests', async () => {
    const { user, token } = signedIn('invalid@example.test');
    const project = prisma.addProject({ userId: user.id, name: 'Kept' });
    for (let i = 0; i < 30; i++) {
      await api(token).post('/projects', { name: ' ' }).expect(400);
      await api(token).post('/projects', { name: 'A\u202Eevil' }).expect(400);
      await api(token).patch(`/projects/${project.id}`, { name: '' }).expect(400);
      await api(token).patch('/projects/not-a-uuid', { name: 'Fine' }).expect(400);
      await api(token).delete('/projects/not-a-uuid').expect(400);
    }
    for (const name of ['create:10m', 'create:24h', 'rename', 'delete']) {
      expect(redis.peek(`${PREFIX}:projects:${name}:${user.id}`)).toBeNull();
    }
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => api(token).post('/projects', { name: `Valid ${i}` })),
    );
    expect(statuses(results)).toEqual(times(20, 201));
  });

  it('never limits listing and opening projects', async () => {
    const { user, token } = signedIn('reader@example.test');
    const project = prisma.addProject({ userId: user.id, name: 'Read me' });
    for (const name of ['create:10m', 'rename', 'delete']) {
      redis.seed(`${PREFIX}:projects:${name}:${user.id}`, 1000, 600);
    }
    const reads = await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        i % 2 ? api(token).get('/projects') : api(token).get(`/projects/${project.id}`),
      ),
    );
    expect(statuses(reads)).toEqual(times(100, 200));
    await api(token).post('/projects', { name: 'No' }).expect(429);
  });

  it('keys counts by user id only, under REDIS_KEY_PREFIX', async () => {
    const { user, token } = signedIn('keys@example.test');
    await api(token).post('/projects', { name: 'Secret launch name' }).expect(201);
    const mine = redis.keys().filter((key) => key.endsWith(user.id));
    expect(mine.sort()).toEqual([
      `${PREFIX}:projects:create:10m:${user.id}`,
      `${PREFIX}:projects:create:24h:${user.id}`,
    ]);
    expect(redis.keys().join(' ')).not.toContain('Secret');
    expect(redis.keys().join(' ')).not.toContain('keys@example.test');
  });

  describe('while Redis is down', () => {
    for (const [what, outage] of [
      ['not connected', () => (redis.status = 'reconnecting')],
      ['failing commands', () => (redis.failCommands = 'Command timed out')],
    ] as const) {
      it(`refuses every change with 503 (${what}), never counting in memory`, async () => {
        const { user, token } = signedIn(`outage-${what.replace(' ', '-')}@example.test`);
        const project = prisma.addProject({ userId: user.id, name: 'Unchanged' });
        outage();
        prisma.project.create.mockClear();

        // Many times over every limit: a memory fallback would let the first ones through.
        const results = await Promise.all(
          Array.from({ length: 70 }, (_, i) =>
            [
              () => api(token).post('/projects', { name: `Outage ${i}` }),
              () => api(token).patch(`/projects/${project.id}`, { name: 'Changed' }),
              () => api(token).delete(`/projects/${project.id}`),
            ][i % 3]!(),
          ),
        );
        expect(statuses(results)).toEqual(times(70, 503));
        expect(results[0]?.body).toMatchObject({
          statusCode: 503,
          code: 'PROJECTS_UNAVAILABLE',
          message: 'Projects are temporarily unavailable',
        });
        expect(JSON.stringify(results.map((r) => r.body))).not.toContain('timed out');
        expect(prisma.project.create).not.toHaveBeenCalled();
        expect(ownProjects(user.id)).toEqual([expect.objectContaining({ name: 'Unchanged' })]);

        // Reading still works.
        await api(token).get(`/projects/${project.id}`).expect(200);
        await api(token).get('/projects').expect(200);

        // Back to normal once Redis is.
        redis.status = 'ready';
        redis.failCommands = null;
        await api(token).patch(`/projects/${project.id}`, { name: 'Changed' }).expect(200);
      });
    }
  });
});

describe('Project rate limits in production', () => {
  it('also refuse with 503 while Redis is down', async () => {
    const prisma = new FakePrisma();
    const redis = new FakeRedis();
    redis.status = 'reconnecting';
    const { app } = await startApp({
      fakePrisma: prisma,
      redis,
      env: { NODE_ENV: 'production', INTERNAL_API_SECRET: 's'.repeat(40) },
    });
    try {
      const user = prisma.addUser({ email: 'prod@example.test' });
      const token = randomBytes(32).toString('base64url');
      const now = new Date();
      prisma.sessions.push({
        id: randomUUID(),
        userId: user.id,
        tokenHash: hashToken(token),
        createdAt: now,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + HOUR),
      });
      const res = await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', `Bearer ${token}`)
        .set(INTERNAL_REQUEST_HEADERS.secret, 's'.repeat(40))
        .send({ name: 'Prod' })
        .expect(503);
      expect(res.body.code).toBe('PROJECTS_UNAVAILABLE');
      expect(prisma.projects).toHaveLength(0);
    } finally {
      await app.close();
    }
  });
});
