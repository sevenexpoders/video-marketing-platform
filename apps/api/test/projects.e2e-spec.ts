/**
 * Projects over HTTP with a fake database: validation, pagination, the
 * per-user limit and, above all, that nobody reaches anyone else's projects.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PROJECT_LIMIT_PER_USER } from '@vmp/shared';
import request from 'supertest';
import { hashToken } from '../src/auth/session.service.js';
import { type FakeUser, FakePrisma } from './support/fake-prisma.js';
import { FakeRedis } from './support/fake-redis.js';
import { startApp } from './support/start-app.js';

const HOUR = 60 * 60 * 1000;

describe('Projects (e2e, fake database)', () => {
  let app: NestExpressApplication;
  let logs: string[];
  const prisma = new FakePrisma();

  /** A signed-in user and their session token. */
  const signedIn = (email: string, values: Partial<FakeUser> = {}) => {
    const user = prisma.addUser({ email, ...values });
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

  const api = (token?: string) => {
    const server = app.getHttpServer();
    const auth = <T extends request.Test>(req: T) =>
      token ? req.set('Authorization', `Bearer ${token}`) : req;
    return {
      get: (path: string) => auth(request(server).get(`/api${path}`)),
      post: (path: string, body?: object | string) =>
        auth(request(server).post(`/api${path}`)).send(body),
      patch: (path: string, body?: object | string) =>
        auth(request(server).patch(`/api${path}`)).send(body),
      delete: (path: string) => auth(request(server).delete(`/api${path}`)),
    };
  };

  beforeAll(async () => {
    // Project changes need their rate limits in Redis (see projects-rate-limits.e2e-spec.ts).
    ({ app, logs } = await startApp({ fakePrisma: prisma, redis: new FakeRedis() }));
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('create', () => {
    it('creates a project for the signed-in user, with only public fields', async () => {
      const { user, token } = signedIn('create@example.test');
      const res = await api(token).post('/projects', { name: '  Spring launch  ' }).expect(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        name: 'Spring launch',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
      expect(new Date(res.body.createdAt).toISOString()).toBe(res.body.createdAt);
      const stored = prisma.projects.find(({ id }) => id === res.body.id);
      expect(stored?.userId).toBe(user.id);
    });

    it('validates the name and refuses any other field, an owner above all', async () => {
      const { user, token } = signedIn('validate@example.test');
      const someoneElse = prisma.addUser({ email: 'victim-create@example.test' });
      const bad = [
        {},
        { name: '' },
        { name: '   ' },
        { name: 'x'.repeat(121) },
        { name: 'Line\nbreak' },
        { name: 42 },
        { name: 'Mine', userId: someoneElse.id },
        { name: 'Mine', id: randomUUID() },
      ];
      for (const body of bad) {
        const res = await api(token).post('/projects', body).expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
      }
      const malformed = await api(token)
        .post('/projects', '{"name":')
        .set('Content-Type', 'application/json')
        .expect(400);
      expect(malformed.body.statusCode).toBe(400);
      expect(prisma.projects.filter(({ userId }) => userId === someoneElse.id)).toHaveLength(0);
      expect(prisma.projects.filter(({ userId }) => userId === user.id)).toHaveLength(0);
    });

    it(`stops at ${PROJECT_LIMIT_PER_USER} projects per user, also for parallel requests`, async () => {
      const { user, token } = signedIn('limit@example.test');
      for (let i = 0; i < PROJECT_LIMIT_PER_USER - 2; i++) {
        prisma.addProject({ userId: user.id, name: `P${i}` });
      }
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) => api(token).post('/projects', { name: `Race ${i}` })),
      );
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 201, 409, 409, 409]);
      expect(results.find((r) => r.status === 409)?.body.code).toBe('PROJECT_LIMIT_REACHED');
      expect(prisma.projects.filter(({ userId }) => userId === user.id)).toHaveLength(
        PROJECT_LIMIT_PER_USER,
      );

      // The limit is per user: others are unaffected.
      const other = signedIn('limit-other@example.test');
      await api(other.token).post('/projects', { name: 'Fine' }).expect(201);
      // Deleting one makes room again.
      const [first] = prisma.projects.filter(({ userId }) => userId === user.id);
      await api(token).delete(`/projects/${first?.id}`).expect(204);
      await api(token).post('/projects', { name: 'Room again' }).expect(201);
    });
  });

  describe('list', () => {
    it("lists only the signed-in user's projects, newest first", async () => {
      const alice = signedIn('alice@example.test');
      const bob = signedIn('bob@example.test');
      const base = Date.now();
      const older = prisma.addProject({
        userId: alice.user.id,
        name: 'Older',
        createdAt: new Date(base - 2 * HOUR),
      });
      const newer = prisma.addProject({
        userId: alice.user.id,
        name: 'Newer',
        createdAt: new Date(base - HOUR),
      });
      prisma.addProject({ userId: bob.user.id, name: 'Bob secret', createdAt: new Date(base) });

      const res = await api(alice.token).get('/projects').expect(200);
      expect(res.body.items.map((p: { id: string }) => p.id)).toEqual([newer.id, older.id]);
      expect(res.body.nextCursor).toBeNull();
      expect(JSON.stringify(res.body)).not.toContain('Bob secret');
      expect(JSON.stringify(res.body)).not.toContain(alice.user.id);
      expect(res.body.items[0]).not.toHaveProperty('userId');
    });

    it('returns an empty first page for a user without projects', async () => {
      const { token } = signedIn('empty@example.test');
      const res = await api(token).get('/projects').expect(200);
      expect(res.body).toEqual({ items: [], nextCursor: null });
    });

    it('pages through every project exactly once, ties on creation time included', async () => {
      const { user, token } = signedIn('pages@example.test');
      const base = Date.now();
      const created = Array.from({ length: 7 }, (_, i) =>
        // Three share one creation time, so the id has to break the tie.
        prisma.addProject({
          userId: user.id,
          name: `Page ${i}`,
          createdAt: new Date(base - Math.min(i, 4) * HOUR),
        }),
      );
      // Another user's project in the same time range must never show up.
      const noise = signedIn('pages-noise@example.test');
      prisma.addProject({
        userId: noise.user.id,
        name: 'Noise',
        createdAt: new Date(base - 3 * HOUR),
      });

      const seen: string[] = [];
      let cursor: string | null = null;
      let pages = 0;
      do {
        const res: request.Response = await api(token)
          .get(`/projects?limit=3${cursor ? `&cursor=${cursor}` : ''}`)
          .expect(200);
        expect(res.body.items.length).toBeLessThanOrEqual(3);
        seen.push(...res.body.items.map((p: { id: string }) => p.id));
        cursor = res.body.nextCursor;
        pages++;
      } while (cursor && pages < 10);
      expect(pages).toBe(3);
      expect(seen).toHaveLength(7);
      expect(new Set(seen)).toEqual(new Set(created.map(({ id }) => id)));
    });

    it('rejects bad page sizes, malformed cursors and unknown parameters', async () => {
      const { token } = signedIn('list-validate@example.test');
      const forged = Buffer.from(`2027-01-01T00:00:00.000Z|not-a-uuid`).toString('base64url');
      for (const query of [
        'limit=0',
        'limit=51',
        'limit=abc',
        'limit=1&limit=2',
        'cursor=',
        'cursor=has%20space',
        `cursor=${forged}`,
        'cursor=bm9wZQ',
        `userId=${randomUUID()}`,
      ]) {
        const res = await api(token).get(`/projects?${query}`).expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
      }
    });

    it("cannot be steered into someone else's projects with a crafted cursor", async () => {
      const alice = signedIn('cursor-alice@example.test');
      const bob = signedIn('cursor-bob@example.test');
      const bobs = prisma.addProject({ userId: bob.user.id, name: 'Bob only' });
      const cursor = Buffer.from(
        `${new Date(Date.now() + HOUR).toISOString()}|ffffffff-ffff-4fff-bfff-ffffffffffff`,
      ).toString('base64url');
      const res = await api(alice.token).get(`/projects?cursor=${cursor}`).expect(200);
      expect(res.body.items).toEqual([]);
      expect(JSON.stringify(res.body)).not.toContain(bobs.id);
    });
  });

  describe('one project', () => {
    it('opens, renames and deletes your own project', async () => {
      const { user, token } = signedIn('own@example.test');
      const project = prisma.addProject({
        userId: user.id,
        name: 'Draft',
        createdAt: new Date(Date.now() - HOUR),
        updatedAt: new Date(Date.now() - HOUR),
      });

      const opened = await api(token).get(`/projects/${project.id}`).expect(200);
      expect(opened.body).toMatchObject({ id: project.id, name: 'Draft' });

      const renamed = await api(token)
        .patch(`/projects/${project.id}`, { name: '  Final cut ' })
        .expect(200);
      expect(renamed.body.name).toBe('Final cut');
      expect(renamed.body.createdAt).toBe(opened.body.createdAt);
      expect(Date.parse(renamed.body.updatedAt)).toBeGreaterThan(Date.parse(opened.body.updatedAt));

      await api(token).delete(`/projects/${project.id}`).expect(204);
      await api(token).get(`/projects/${project.id}`).expect(404);
      await api(token).delete(`/projects/${project.id}`).expect(404);
    });

    it('validates renames like new names', async () => {
      const { user, token } = signedIn('rename-validate@example.test');
      const project = prisma.addProject({ userId: user.id, name: 'Keep me' });
      for (const body of [
        {},
        { name: ' ' },
        { name: 'x'.repeat(121) },
        { name: 'A', userId: randomUUID() },
      ]) {
        const res = await api(token).patch(`/projects/${project.id}`, body).expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
      }
      expect(project.name).toBe('Keep me');
    });

    it("answers someone else's project exactly like a missing one, and changes nothing", async () => {
      const owner = signedIn('owner@example.test');
      const intruder = signedIn('intruder@example.test');
      const admin = signedIn('admin@example.test', { role: 'ADMIN' });
      const project = prisma.addProject({ userId: owner.user.id, name: 'Private' });
      const missing = randomUUID();

      for (const { token } of [intruder, admin]) {
        const attempts = [
          (id: string) => api(token).get(`/projects/${id}`),
          (id: string) => api(token).patch(`/projects/${id}`, { name: 'Taken over' }),
          (id: string) => api(token).delete(`/projects/${id}`),
        ];
        for (const attempt of attempts) {
          const theirs = await attempt(project.id).expect(404);
          const nobodys = await attempt(missing).expect(404);
          const strip = ({
            path: _path,
            timestamp: _timestamp,
            requestId: _id,
            ...rest
          }: Record<string, unknown>) => rest;
          expect(strip(theirs.body)).toEqual(strip(nobodys.body));
          expect(theirs.body.code).toBe('NOT_FOUND');
          expect(JSON.stringify(theirs.body)).not.toContain('Private');
        }
      }
      expect(prisma.projects.find(({ id }) => id === project.id)).toMatchObject({
        name: 'Private',
        userId: owner.user.id,
      });
      await api(owner.token).get(`/projects/${project.id}`).expect(200);
    });

    it('lets admins manage their own projects like anyone else', async () => {
      const { token } = signedIn('admin-own@example.test', { role: 'ADMIN' });
      const created = await api(token).post('/projects', { name: 'Admin test' }).expect(201);
      await api(token).patch(`/projects/${created.body.id}`, { name: 'Renamed' }).expect(200);
      const list = await api(token).get('/projects').expect(200);
      expect(list.body.items.map((p: { name: string }) => p.name)).toEqual(['Renamed']);
      await api(token).delete(`/projects/${created.body.id}`).expect(204);
    });

    it('rejects malformed ids before they reach the database', async () => {
      const { token } = signedIn('bad-id@example.test');
      prisma.project.findFirst.mockClear();
      for (const id of ['123', 'not-a-uuid', `${randomUUID()}x`, "1'%20OR%20'1'='1"]) {
        for (const res of [
          await api(token).get(`/projects/${id}`),
          await api(token).patch(`/projects/${id}`, { name: 'X' }),
          await api(token).delete(`/projects/${id}`),
        ]) {
          expect(res.status).toBe(400);
          expect(res.body.code).toBe('VALIDATION_FAILED');
        }
      }
      expect(prisma.project.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('access', () => {
    it('refuses every project route without a valid session', async () => {
      const id = randomUUID();
      const { user } = signedIn('anon-target@example.test');
      prisma.addProject({ userId: user.id, id, name: 'Target' });
      for (const token of [undefined, 'x'.repeat(43), 'short']) {
        for (const res of [
          await api(token).get('/projects'),
          await api(token).post('/projects', { name: 'Anon' }),
          await api(token).get(`/projects/${id}`),
          await api(token).patch(`/projects/${id}`, { name: 'Anon' }),
          await api(token).delete(`/projects/${id}`),
        ]) {
          expect(res.status).toBe(401);
          expect(res.body.code).toBe('UNAUTHENTICATED');
        }
      }
      expect(prisma.projects.find((p) => p.id === id)?.name).toBe('Target');
    });

    it('refuses an expired session', async () => {
      const { user, token } = signedIn('expired@example.test');
      const session = prisma.sessions.find((s) => s.userId === user.id)!;
      session.expiresAt = new Date(Date.now() - 1000);
      await api(token).get('/projects').expect(401);
    });
  });

  it('hides database details behind a generic 500', async () => {
    const { token } = signedIn('db-down@example.test');
    prisma.project.findMany.mockRejectedValueOnce(new Error('relation "projects" internal detail'));
    const res = await api(token).get('/projects').expect(500);
    expect(res.body).toMatchObject({ statusCode: 500, message: 'Internal server error' });
    expect(JSON.stringify(res.body)).not.toContain('internal detail');
    expect(logs.join('')).toContain('internal detail');

    prisma.project.create.mockRejectedValueOnce(new Error('insert internal detail'));
    const failed = await api(token).post('/projects', { name: 'Rolled back' }).expect(500);
    expect(JSON.stringify(failed.body)).not.toContain('insert internal detail');
  });
});

describe('Projects without the internal secret', () => {
  it('are refused before any project code runs', async () => {
    const prisma = new FakePrisma();
    const { app } = await startApp({
      fakePrisma: prisma,
      env: { INTERNAL_API_SECRET: 'p'.repeat(40) },
    });
    try {
      const res = await request(app.getHttpServer()).get('/api/projects').expect(403);
      expect(res.body.code).toBe('INTERNAL_REQUEST_REQUIRED');
      expect(prisma.project.findMany).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
