/**
 * Sign-in over HTTP with a fake database. Redis points at an unused port, so
 * these tests also cover both rules for a Redis outage: count in memory in
 * development, refuse sign-in in production.
 */
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PasswordService } from '../src/auth/password.service.js';
import { hashToken } from '../src/auth/session.service.js';
import { Roles } from '../src/common/auth/roles.decorator.js';
import { FakePrisma } from './support/fake-prisma.js';
import { startApp } from './support/start-app.js';

@Controller('test-only')
class TestOnlyController {
  /** Neither public nor limited to a role. */
  @Get('unmarked')
  unmarked() {
    return { ok: true };
  }

  @Roles(['ADMIN'])
  @Get('admin')
  admin() {
    return { ok: true };
  }
}

const PASSWORD = 'correct-horse-battery-staple';
const WRONG = 'wrong-password-hunter2';

let nextIp = 1;
/** A fresh client address, so tests do not share limits. */
const newIp = () => `203.0.113.${nextIp++}`;

describe('Authentication (e2e, fake database)', () => {
  let app: NestExpressApplication;
  let logs: string[];
  let passwordHash: string;
  const prisma = new FakePrisma();
  const tokens: string[] = [];

  const login = (body: object, { ip = newIp(), token = '' } = {}) => {
    const req = request(app.getHttpServer()).post('/api/auth/login').set('X-Forwarded-For', ip);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return req.send(body);
  };
  const signIn = async (email: string, options = {}) => {
    const res = await login({ email, password: PASSWORD }, options).expect(200);
    tokens.push(res.body.token);
    return res.body.token as string;
  };
  const get = (path: string, token?: string) => {
    const req = request(app.getHttpServer()).get(`/api${path}`);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };
  const addUser = (email: string, values = {}) =>
    prisma.addUser({ email, passwordHash, ...values });

  beforeAll(async () => {
    passwordHash = await new PasswordService().hash(PASSWORD);
    ({ app, logs } = await startApp({
      fakePrisma: prisma,
      controllers: [TestOnlyController],
      env: { TRUST_PROXY: 'loopback', NODE_ENV: 'development' },
    }));
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('contracts', () => {
    it('signs in, normalising the email, and stores only the token hash', async () => {
      const user = addUser('ada@example.test', { name: 'Ada' });
      const res = await login({ email: '  ADA@Example.test ', password: PASSWORD }).expect(200);
      const { token, expiresAt } = res.body;
      tokens.push(token);

      expect(res.body).toEqual({
        token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        expiresAt: expect.any(String),
        user: { id: user.id, email: 'ada@example.test', name: 'Ada', role: 'CUSTOMER' },
      });
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(Date.parse(expiresAt) - Date.now()).toBeGreaterThan(29.9 * 24 * 3_600_000);

      const stored = JSON.stringify(prisma.sessions);
      expect(stored).toContain(hashToken(token));
      expect(stored).not.toContain(token);

      const me = await get('/auth/me', token).expect(200);
      expect(me.body).toEqual({ user: res.body.user, expiresAt });
      expect(me.headers['cache-control']).toBe('no-store');
    });

    it('answers the same for an unknown email, a wrong password and no password', async () => {
      addUser('known@example.test');
      addUser('no-password@example.test', { passwordHash: null });
      const replies = await Promise.all(
        ['unknown@example.test', 'known@example.test', 'no-password@example.test'].map((email) =>
          login({ email, password: WRONG }).expect(401),
        ),
      );
      const bodies = replies.map(({ body }) => ({ ...body, timestamp: '', requestId: '' }));
      expect(bodies[0]).toMatchObject({ code: 'INVALID_CREDENTIALS' });
      expect(bodies[1]).toEqual(bodies[0]);
      expect(bodies[2]).toEqual(bodies[0]);
    });

    it('mentions an unverified email only after the right password', async () => {
      addUser('new@example.test', { emailVerifiedAt: null });
      const wrong = await login({ email: 'new@example.test', password: WRONG }).expect(401);
      expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
      const right = await login({ email: 'new@example.test', password: PASSWORD }).expect(403);
      expect(right.body.code).toBe('EMAIL_NOT_VERIFIED');
      expect(right.body.token).toBeUndefined();
    });

    it('rejects malformed and unexpected input without repeating the password', async () => {
      for (const body of [
        {},
        { email: 'nope', password: WRONG },
        { email: 'a@b.co', password: WRONG, role: 'ADMIN' },
        { email: 'a@b.co', password: [WRONG] },
      ]) {
        const res = await login(body).expect(400);
        expect(res.body.code).toBe('VALIDATION_FAILED');
        expect(JSON.stringify(res.body)).not.toContain(WRONG);
      }
    });

    it('signs out only the session used', async () => {
      addUser('two@example.test');
      const [first, second] = [await signIn('two@example.test'), await signIn('two@example.test')];
      await request(app.getHttpServer())
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${first}`)
        .expect(204, {});
      const res = await get('/auth/me', first).expect(401);
      expect(res.body.code).toBe('UNAUTHENTICATED');
      await get('/auth/me', second).expect(200);
    });

    it('replaces only the session of the browser that signs in again', async () => {
      addUser('again@example.test');
      const laptop = await signIn('again@example.test');
      const phone = await signIn('again@example.test');
      // A failed sign-in changes nothing.
      await login({ email: 'again@example.test', password: WRONG }, { token: laptop }).expect(401);
      await get('/auth/me', laptop).expect(200);

      const laptopAgain = await signIn('again@example.test', { token: laptop });
      await get('/auth/me', laptop).expect(401);
      await get('/auth/me', phone).expect(200);
      await get('/auth/me', laptopAgain).expect(200);
    });
  });

  describe('access', () => {
    it('refuses anonymous callers, also on routes nobody marked', async () => {
      await get('/test-only/unmarked').expect(401);
      await get('/test-only/admin').expect(401);
      await get('/test-only/unmarked', 'x'.repeat(43)).expect(401);
      await get('/test-only/unmarked', 'short').expect(401);
    });

    it('gives customers and admins what their current role allows', async () => {
      const user = addUser('role@example.test');
      const token = await signIn(user.email);
      await get('/test-only/unmarked', token).expect(200);
      const denied = await get('/test-only/admin', token).expect(403);
      expect(denied.body.code).toBe('FORBIDDEN');

      user.role = 'ADMIN';
      await get('/test-only/admin', token).expect(200);
      user.role = 'CUSTOMER';
      await get('/test-only/admin', token).expect(403);
    });

    it('accepts the token only as a Bearer token', async () => {
      addUser('bearer@example.test');
      const token = await signIn('bearer@example.test');
      const attempts = [
        { Cookie: `vmp_session=${token}; __Host-vmp_session=${token}` },
        { Authorization: token },
        { Authorization: `Basic ${token}` },
        { 'X-Session-Token': token },
      ];
      for (const headers of attempts) {
        await get('/auth/me').set(headers).expect(401);
      }
      await get(`/auth/me?token=${token}&access_token=${token}`).expect(401);
      await get('/auth/me', token).expect(200);
    });
  });

  describe('login limits, counted in memory while Redis is down', () => {
    it('allows 5 failures per email and address, then answers 429', async () => {
      const { email } = addUser('limit@example.test');
      const ip = newIp();
      for (let i = 0; i < 5; i++) await login({ email, password: WRONG }, { ip }).expect(401);

      const res = await login({ email, password: PASSWORD }, { ip }).expect(429);
      expect(res.body.code).toBe('RATE_LIMITED');
      const retryAfter = Number(res.headers['retry-after']);
      expect(retryAfter).toBeGreaterThan(880);
      expect(retryAfter).toBeLessThanOrEqual(900);
      // The owner can still sign in from elsewhere.
      await signIn(email);
    });

    it('cannot be outrun with parallel requests', async () => {
      const { email } = addUser('parallel@example.test');
      const ip = newIp();
      const replies = await Promise.all(
        Array.from({ length: 20 }, () => login({ email, password: WRONG }, { ip })),
      );
      expect(replies.filter(({ status }) => status === 401)).toHaveLength(5);
      expect(replies.filter(({ status }) => status === 429)).toHaveLength(15);
    });

    it('does not count successful or unverified sign-ins as failures', async () => {
      const { email } = addUser('success@example.test');
      const unverified = addUser('unverified@example.test', { emailVerifiedAt: null });
      const [ip, otherIp] = [newIp(), newIp()];
      for (let i = 0; i < 4; i++) await login({ email, password: WRONG }, { ip }).expect(401);
      for (let i = 0; i < 8; i++) {
        await signIn(email, { ip });
        await login({ email: unverified.email, password: PASSWORD }, { ip: otherIp }).expect(403);
      }
      await login({ email, password: WRONG }, { ip }).expect(401);
      await login({ email, password: WRONG }, { ip }).expect(429);
    });

    it('allows 30 attempts per address, whatever the email or outcome', async () => {
      const { email } = addUser('per-ip@example.test');
      const ip = newIp();
      const statuses: number[] = [];
      for (let i = 0; i < 31; i++) {
        const body =
          i % 2 ? { email, password: PASSWORD } : { email: `x${i}@example.test`, password: WRONG };
        statuses.push((await login(body, { ip })).status);
      }
      expect(statuses.slice(0, 30)).not.toContain(429);
      expect(statuses[30]).toBe(429);
    });

    it('allows 50 failures per email over all addresses', async () => {
      const { email } = addUser('spread@example.test');
      for (let i = 0; i < 10; i++) {
        const ip = newIp();
        const replies = await Promise.all(
          // The 6th and 7th are stopped by the first limit and must not count here.
          Array.from({ length: 7 }, () => login({ email, password: WRONG }, { ip })),
        );
        expect(replies.filter(({ status }) => status === 401)).toHaveLength(5);
      }
      const res = await login({ email, password: PASSWORD }).expect(429);
      expect(Number(res.headers['retry-after'])).toBeGreaterThan(3_500);
    });
  });

  it('gives the attempt back and hides details when the database fails', async () => {
    const { email } = addUser('db-down@example.test');
    const ip = newIp();
    prisma.user.findUnique.mockRejectedValueOnce(new Error('internal database detail'));
    const res = await login({ email, password: PASSWORD }, { ip }).expect(500);
    expect(JSON.stringify(res.body)).not.toContain('internal database detail');
    for (let i = 0; i < 5; i++) await login({ email, password: WRONG }, { ip }).expect(401);
  });

  it('never logs passwords, tokens or cookies', async () => {
    const { email } = addUser('logs@example.test');
    const token = await signIn(email);
    await get('/auth/me', token).set('Cookie', 'vmp_session=cookie-canary').expect(200);
    const malformed = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(`{"email":"a@b.co","password":${WRONG}}`)
      .expect(400);
    expect(JSON.stringify(malformed.body)).not.toContain('hunter2');

    prisma.user.findUnique.mockRejectedValueOnce(new Error('database failure'));
    await request(app.getHttpServer())
      .post('/api/auth/login?secret=query-canary')
      .send({ email, password: PASSWORD })
      .expect(500);

    const output = logs.join('');
    expect(output).toContain('database failure');
    expect(output).toContain('/api/auth/login');
    expect(output).toContain('/api/auth/me');
    const secrets = [PASSWORD, WRONG, 'hunter2', 'cookie-canary', 'query-canary', passwordHash];
    for (const secret of [...secrets, ...tokens, ...tokens.map(hashToken)]) {
      expect(output.includes(secret)).toBe(false);
    }
  });
});

describe('Authentication in production mode while Redis is down', () => {
  let app: NestExpressApplication;
  const prisma = new FakePrisma();

  beforeAll(async () => {
    const passwordHash = await new PasswordService().hash(PASSWORD);
    prisma.addUser({ email: 'prod@example.test', passwordHash });
    ({ app } = await startApp({ fakePrisma: prisma, env: { NODE_ENV: 'production' } }));
  });

  afterAll(async () => {
    await app?.close();
  });

  it('refuses sign-in, but people already signed in keep working', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'prod@example.test', password: PASSWORD })
      .expect(503);
    expect(res.body.code).toBe('AUTH_UNAVAILABLE');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.sessions).toHaveLength(0);

    const token = 'a'.repeat(43);
    const now = new Date();
    await prisma.session.create({
      data: {
        userId: prisma.users[0]?.id ?? '',
        tokenHash: hashToken(token),
        createdAt: now,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + 60_000),
      },
    });
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });
});

describe('X-Forwarded-For without a trusted proxy', () => {
  it('is ignored, so it cannot be used to dodge the limits', async () => {
    const { app } = await startApp({
      fakePrisma: new FakePrisma(),
      env: { NODE_ENV: 'development', TRUST_PROXY: '' },
    });
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/auth/login')
          .set('X-Forwarded-For', newIp())
          .send({ email: 'spoof@example.test', password: WRONG });
        statuses.push(res.status);
      }
      expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    } finally {
      await app.close();
    }
  });
});
