/**
 * HTTP pipeline tests. PostgreSQL and Redis are replaced with fakes so these
 * run anywhere. test/integration.e2e-spec.ts covers the real services.
 */
import { getQueueToken } from '@nestjs/bullmq';
import { Body, Controller, Get, type INestApplication, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { QUEUE_NAMES } from '@vmp/shared';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { z } from 'zod';
import { AppModule } from '../src/app.module.js';
import { Public } from '../src/common/auth/public.decorator.js';
import { Roles } from '../src/common/auth/roles.decorator.js';
import { configureApp } from '../src/configure-app.js';
import { BREVO_ENDPOINT } from '../src/email/brevo-email-sender.js';
import { EmailSender } from '../src/email/email.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { takeBlockedHosts } from './support/network-guard.js';
import { RecordingEmailSender } from './support/recording-email-sender.js';

const echoSchema = z.strictObject({ email: z.email() });

@Controller('test-only')
class TestOnlyController {
  @Public()
  @Post('echo')
  echo(@Body({ schema: echoSchema }) body: z.infer<typeof echoSchema>) {
    return body;
  }

  @Public()
  @Get('boom')
  boom(): never {
    throw new Error('internal detail that must not leak');
  }

  @Roles(['ADMIN'])
  @Get('admin')
  admin() {
    return { ok: true };
  }
}

describe('API (e2e, fake dependencies)', () => {
  let app: INestApplication<App>;
  const emails = new RecordingEmailSender();
  const prismaFake = {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    $disconnect: vi.fn().mockResolvedValue(undefined),
  };
  const redisGet = vi.fn().mockResolvedValue(null);
  const redisClient = { status: 'ready', get: redisGet };
  const queueFake = {
    name: QUEUE_NAMES.videoProcessing,
    on: vi.fn(),
    getBackend: () => ({ on: vi.fn(), client: Promise.resolve(redisClient) }),
    close: vi.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestOnlyController],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaFake)
      .overrideProvider(getQueueToken(QUEUE_NAMES.videoProcessing))
      .useValue(queueFake)
      .overrideProvider(EmailSender)
      .useValue(emails)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    expect(emails.sent).toEqual([]);
  });

  describe('test isolation', () => {
    it('never sees the email keys from apps/api/.env', () => {
      const config = app.get(ConfigService);
      expect(config.get('EMAIL_PROVIDER')).toBe('console');
      expect(config.get('BREVO_API_KEY')).toBe('test-brevo-key-canary');
      expect(config.get('RESEND_API_KEY')).toBe('test-resend-key-canary');
      expect(app.get(EmailSender)).toBe(emails);
    });

    it('cannot reach a real email provider', async () => {
      for (const url of [BREVO_ENDPOINT, 'https://api.resend.com/emails']) {
        await expect(fetch(url, { method: 'POST' })).rejects.toThrow(/network guard/);
      }
      expect(takeBlockedHosts()).toEqual(['api.brevo.com', 'api.resend.com']);
    });
  });

  it('GET /api/health/live returns ok with a request id and security headers', async () => {
    const res = await request(app.getHttpServer()).get('/api/health/live').expect(200);
    expect(res.body).toMatchObject({ status: 'ok' });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /api/health/ready reports database and redis up', async () => {
    const res = await request(app.getHttpServer()).get('/api/health/ready').expect(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      details: { database: { status: 'up' }, redis: { status: 'up' } },
    });
  });

  it('GET /api/health/ready returns 503 when the database is down', async () => {
    prismaFake.$queryRaw.mockRejectedValueOnce(new Error('connection refused'));
    const res = await request(app.getHttpServer()).get('/api/health/ready').expect(503);
    expect(res.body.details.database.status).toBe('down');
    expect(res.body.details.redis.status).toBe('up');
  });

  it('GET /api/health/ready returns 503 when only Redis is down', async () => {
    redisClient.status = 'reconnecting';
    try {
      const res = await request(app.getHttpServer()).get('/api/health/ready').expect(503);
      expect(res.body.details.database.status).toBe('up');
      expect(res.body.details.redis.status).toBe('down');
    } finally {
      redisClient.status = 'ready';
    }
  });

  it('validates request bodies against their schema', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/test-only/echo')
      .send({ email: 'not-an-email' })
      .expect(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_FAILED',
    });
    expect(JSON.stringify(res.body.message)).toContain('email');

    await request(app.getHttpServer())
      .post('/api/test-only/echo')
      .send({ email: 'a@b.co', extra: 1 })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/test-only/echo')
      .send({ email: 'a@b.co' })
      .expect(201, { email: 'a@b.co' });
  });

  it('returns the standard error shape for unknown routes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/nope')
      .set('X-Request-Id', 'trace-42')
      .expect(404);
    expect(res.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      path: '/api/nope',
      requestId: 'trace-42',
    });
  });

  it('hides internal error details', async () => {
    const res = await request(app.getHttpServer()).get('/api/test-only/boom').expect(500);
    expect(res.body.message).toBe('Internal server error');
    expect(JSON.stringify(res.body)).not.toContain('internal detail');
  });

  it('denies role-protected routes to anonymous callers', async () => {
    await request(app.getHttpServer()).get('/api/test-only/admin').expect(401);
  });
});
