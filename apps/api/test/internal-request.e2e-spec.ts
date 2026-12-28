/**
 * INTERNAL_API_SECRET: with it set, only requests that carry it reach the API
 * (the liveness check aside), and only they may name the visitor's address.
 * Fake database; Redis points at an unused port, so limits count in memory
 * (NODE_ENV=development).
 */
import { type INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { INTERNAL_REQUEST_HEADERS } from '@vmp/shared';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/auth/password.service.js';
import { OPEN_TO_HOSTING } from '../src/common/auth/open-to-hosting.decorator.js';
import { FakePrisma } from './support/fake-prisma.js';
import { startApp } from './support/start-app.js';

const SECRET = 'test-internal-secret-canary-0123456789abcdef';
const PASSWORD = 'correct-horse-battery-staple';
const WRONG = 'wrong-password-hunter2';
const { secret: SECRET_HEADER, clientIp: CLIENT_IP_HEADER } = INTERNAL_REQUEST_HEADERS;

const APPROVED_OPEN_TO_HOSTING = ['GET /health/live'];

let nextIp = 1;
const newIp = () => `198.51.100.${nextIp++}`;
let nextEmail = 1;
const newEmail = () => `internal-${nextEmail++}@example.test`;

interface Route {
  method: string;
  path: string;
  openToHosting: boolean;
}

/** Every route of the app, and whether it is marked @OpenToHosting(). */
function routesOf(app: INestApplication): Route[] {
  const reflector = app.get(Reflector);
  const scanner = new MetadataScanner();
  return app
    .get(DiscoveryService)
    .getControllers()
    .flatMap(({ metatype }) => {
      if (typeof metatype !== 'function') return [];
      const prototype = metatype.prototype as Record<string, () => unknown>;
      return scanner.getAllMethodNames(prototype).flatMap((name) => {
        const handler = prototype[name];
        if (!handler) return [];
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
        if (method === undefined) return [];
        const parts = [metatype, handler].map((target) =>
          String(Reflect.getMetadata(PATH_METADATA, target)).replace(/^\/|\/$/g, ''),
        );
        return {
          method: RequestMethod[method],
          path: `/${parts.filter(Boolean).join('/')}`,
          openToHosting:
            reflector.getAllAndOverride<boolean | undefined>(OPEN_TO_HOSTING, [
              handler,
              metatype,
            ]) === true,
        };
      });
    });
}

describe('With INTERNAL_API_SECRET set', () => {
  let app: INestApplication<App>;
  let logs: string[];
  const prisma = new FakePrisma();
  let passwordHash: string;

  const server = () => app.getHttpServer();
  /** A sign-in attempt; `secret: null` sends no secret header. */
  const login = (
    body: object,
    { secret = SECRET as string | null, clientIp = undefined as string | undefined } = {},
  ) => {
    const req = request(server()).post('/api/auth/login');
    if (secret !== null) req.set(SECRET_HEADER, secret);
    if (clientIp !== undefined) req.set(CLIENT_IP_HEADER, clientIp);
    return req.send(body);
  };
  const addUser = (email: string) => prisma.addUser({ email, passwordHash });

  beforeAll(async () => {
    passwordHash = await new PasswordService().hash(PASSWORD);
    ({ app, logs } = await startApp({
      fakePrisma: prisma,
      env: { NODE_ENV: 'development', TRUST_PROXY: '', INTERNAL_API_SECRET: SECRET },
    }));
  });

  afterAll(async () => {
    await app?.close();
  });

  it('opens only the liveness check to callers without the secret', () => {
    const open = routesOf(app).filter(({ openToHosting }) => openToHosting);
    expect(open.map(({ method, path }) => `${method} ${path}`).toSorted()).toEqual(
      APPROVED_OPEN_TO_HOSTING,
    );
  });

  it('answers the liveness check without the secret', async () => {
    await request(server()).get('/api/health/live').expect(200);
    await request(server()).get('/api/health/live').set(SECRET_HEADER, 'wrong').expect(200);
  });

  it('refuses the readiness check without the right secret, revealing nothing about dependencies', async () => {
    for (const secret of [null, '', 'wrong', SECRET.slice(0, -1), SECRET.toUpperCase()]) {
      const req = request(server()).get('/api/health/ready');
      if (secret !== null) req.set(SECRET_HEADER, secret);
      const res = await req;
      expect({ secret, status: res.status, code: res.body.code }).toEqual({
        secret,
        status: 403,
        code: 'INTERNAL_REQUEST_REQUIRED',
      });
      // Only the refusal: no health result, no dependency names or error text.
      expect(res.body.details).toBeUndefined();
      expect(res.body.error).toBe('Forbidden');
      expect(Object.keys(res.body).toSorted()).toEqual([
        'code',
        'error',
        'message',
        'path',
        'requestId',
        'statusCode',
        'timestamp',
      ]);
      expect(res.text).not.toMatch(/database|redis|prisma|ECONNREFUSED|reach|127\.0\.0\.1/i);
    }
  });

  it("answers the readiness check with the secret, with each dependency's state", async () => {
    // Redis is unreachable here (unused port): readiness reports it down, with
    // details, to the web server only.
    const ready = await request(server()).get('/api/health/ready').set(SECRET_HEADER, SECRET);
    expect(ready.status).toBe(503);
    expect(ready.body.code).toBeUndefined();
    expect(ready.body.details.database.status).toBe('up');
    expect(ready.body.details.redis.status).toBe('down');
  });

  it('refuses every other route without the secret, before any work', async () => {
    const closed = routesOf(app).filter(({ openToHosting }) => !openToHosting);
    expect(closed.length).toBeGreaterThan(5);
    const usersBefore = JSON.stringify(prisma.users);
    for (const { method, path } of closed) {
      const res = await request(server())
        [method.toLowerCase() as 'get' | 'post'](`/api${path}`)
        .send({ email: 'someone@example.test', password: PASSWORD });
      expect({ route: `${method} ${path}`, status: res.status, code: res.body.code }).toEqual({
        route: `${method} ${path}`,
        status: 403,
        code: 'INTERNAL_REQUEST_REQUIRED',
      });
    }
    expect(JSON.stringify(prisma.users)).toBe(usersBefore);
  });

  it('refuses wrong secrets, and the secret in any other place', async () => {
    const { email } = addUser(newEmail());
    const body = { email, password: PASSWORD };
    for (const wrong of [
      '',
      'wrong',
      SECRET.slice(0, -1),
      `${SECRET}x`,
      SECRET.toUpperCase(),
      `${SECRET}, ${SECRET}`,
    ]) {
      const res = await login(body, { secret: wrong });
      expect({ wrong, status: res.status }).toEqual({ wrong, status: 403 });
    }
    await request(server())
      .post('/api/auth/login')
      .set('Authorization', `Bearer ${SECRET}`)
      .send(body)
      .expect(403);
    await request(server())
      .post(`/api/auth/login?${SECRET_HEADER}=${SECRET}`)
      .send(body)
      .expect(403);
  });

  it('keeps sign-in, sessions and sign-out working with the secret', async () => {
    const { email } = addUser(newEmail());
    const { body } = await login({ email, password: PASSWORD }).expect(200);
    const token = body.token as string;

    // A valid session is not enough without the secret.
    const anonymous = await request(server())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(anonymous.body.code).toBe('INTERNAL_REQUEST_REQUIRED');

    await request(server())
      .get('/api/auth/me')
      .set(SECRET_HEADER, SECRET)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    await request(server())
      .post('/api/auth/logout')
      .set(SECRET_HEADER, SECRET)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    await request(server())
      .get('/api/auth/me')
      .set(SECRET_HEADER, SECRET)
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('counts nothing for refused requests', async () => {
    const { email } = addUser(newEmail());
    // More than the 30 attempts one address may make in 15 minutes.
    for (let i = 0; i < 35; i++) {
      await login({ email, password: WRONG }, { secret: 'wrong', clientIp: newIp() }).expect(403);
    }
    // All of them came from this machine's address; none of them counted.
    await login({ email, password: WRONG }).expect(401);
  });

  it('believes the client address of a request with the secret', async () => {
    const { email } = addUser(newEmail());
    // 5 failures per email and address: different addresses are counted apart.
    for (let i = 0; i < 6; i++) {
      await login({ email, password: WRONG }, { clientIp: newIp() }).expect(401);
    }
    const ip = newIp();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await login({ email, password: WRONG }, { clientIp: ip })).status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('ignores a client address that is not a single valid IP', async () => {
    const { email } = addUser(newEmail());
    const statuses: number[] = [];
    for (const clientIp of [
      'not-an-ip',
      '198.51.100.250, 203.0.113.9',
      '999.1.1.1',
      'localhost',
      '[2001:db8::1]',
      '2001:db8::1/64',
    ]) {
      statuses.push((await login({ email, password: WRONG }, { clientIp })).status);
    }
    // All counted under this machine's own address.
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('never logs the secret', () => {
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join('\n')).not.toContain(SECRET);
  });
});

describe('Without INTERNAL_API_SECRET', () => {
  it('never believes a forged client address header', async () => {
    const { app } = await startApp({
      fakePrisma: new FakePrisma(),
      env: { NODE_ENV: 'development', TRUST_PROXY: '' },
    });
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/auth/login')
          .set(CLIENT_IP_HEADER, newIp())
          .set(SECRET_HEADER, SECRET)
          .send({ email: 'forged@example.test', password: WRONG });
        statuses.push(res.status);
      }
      expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    } finally {
      await app.close();
    }
  });
});
