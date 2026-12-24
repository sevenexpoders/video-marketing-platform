/**
 * Runs against real PostgreSQL and Redis. Skipped unless INTEGRATION_TESTS=true. Needs DATABASE_URL and
 * REDIS_URL in apps/api/.env or the environment, and migrations applied.
 */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('API (integration)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('reports PostgreSQL and Redis as up', async () => {
    const res = await request(app.getHttpServer()).get('/api/health/ready').expect(200);
    expect(res.body.details).toMatchObject({
      database: { status: 'up' },
      redis: { status: 'up' },
    });
  });

  it('can write and read the users table created by the migration', async () => {
    const email = `integration-${Date.now()}@example.test`;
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
