/**
 * Runs against real PostgreSQL and Redis. Skipped unless INTEGRATION_TESTS=true. Needs DATABASE_URL and
 * REDIS_URL in apps/api/.env or the environment, and migrations applied.
 * Creates one temporary `.invalid` user and checks that the data is left as it was.
 */
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { BREVO_ENDPOINT } from '../src/email/brevo-email-sender.js';
import { EmailSender } from '../src/email/email.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { takeBlockedHosts } from './support/network-guard.js';
import { RecordingEmailSender } from './support/recording-email-sender.js';
import { databaseState, deleteTestUsers, testEmail } from './support/test-database.js';

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('API (integration)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let stateBefore: unknown;
  const emails = new RecordingEmailSender();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailSender)
      .useValue(emails)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await deleteTestUsers(prisma); // Left behind if an earlier run was killed.
    stateBefore = await databaseState(prisma);
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await deleteTestUsers(prisma);
        if (stateBefore) expect(await databaseState(prisma)).toEqual(stateBefore);
      }
    } finally {
      await app?.close();
    }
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

  it('reports PostgreSQL and Redis as up', async () => {
    const res = await request(app.getHttpServer()).get('/api/health/ready').expect(200);
    expect(res.body.details).toMatchObject({
      database: { status: 'up' },
      redis: { status: 'up' },
    });
  });

  it('can write and read the users table created by the migration', async () => {
    const email = testEmail('foundation');
    const created = await prisma.user.create({ data: { email } });
    try {
      expect(created.role).toBe('CUSTOMER');
      const found = await prisma.user.findUnique({ where: { email } });
      expect(found?.id).toBe(created.id);
      await expect(prisma.user.create({ data: { email } })).rejects.toThrow();
    } finally {
      await prisma.user.delete({ where: { id: created.id } });
    }
  });
});
