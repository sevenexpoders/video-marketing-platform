import { getQueueToken } from '@nestjs/bullmq';
import { Module, type Type } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { QUEUE_NAMES } from '@vmp/shared';
import { LoggerModule, Logger } from 'nestjs-pino';

interface Options {
  /** Environment for this app only. Settings are read when AppModule is imported. */
  env?: Record<string, string>;
  /** Replaces the database and the job queue, for tests without real services. */
  fakePrisma?: object;
  controllers?: Type[];
  /** Where emails go. Nowhere by default. */
  mailUrl?: string;
  /** Replaces the rate limits' Redis client (AUTH_REDIS), e.g. with a FakeRedis. */
  redis?: object;
}

/**
 * Starts the real AppModule with its own environment. Everything it logs, at
 * the most detailed level, is collected in `logs`.
 */
export async function startApp({
  env = {},
  fakePrisma,
  controllers = [],
  mailUrl = 'http://127.0.0.1:1',
  redis,
}: Options = {}) {
  vi.resetModules();
  const mailEnv = {
    WEB_APP_URL: 'https://app.example.test',
    EMAIL_PROVIDER: 'resend',
    RESEND_API_KEY: 'resend-key-canary',
    MAIL_FROM: 'Test <accounts@example.test>',
  };
  for (const [name, value] of Object.entries({ ...mailEnv, ...env })) vi.stubEnv(name, value);
  const { AppModule } = await import('../../src/app.module.js');
  const { configureApp } = await import('../../src/configure-app.js');
  const { PrismaService } = await import('../../src/prisma/prisma.service.js');
  const { EmailOutbox, EMAIL_RETRY_DELAYS } = await import('../../src/email/email-outbox.js');
  const { BREVO_API_URL, RESEND_API_URL } = await import('../../src/email/email.module.js');
  const { LoggingModule, PINO_HTTP_OPTIONS } = await import('../../src/logging/logging.module.js');
  const { AUTH_REDIS } = await import('../../src/auth/rate-limits.js');

  const logs: string[] = [];
  const stream = { write: (line: string) => void logs.push(line) };

  @Module({
    imports: [
      LoggerModule.forRoot({ pinoHttp: [{ ...PINO_HTTP_OPTIONS, level: 'trace' }, stream] }),
    ],
  })
  class CapturedLoggingModule {}

  const builder = Test.createTestingModule({ imports: [AppModule, DiscoveryModule], controllers })
    .overrideModule(LoggingModule)
    .useModule(CapturedLoggingModule)
    // Always replaced, so that no test can send a real email.
    .overrideProvider(RESEND_API_URL)
    .useValue(mailUrl)
    .overrideProvider(BREVO_API_URL)
    .useValue('http://127.0.0.1:1/v3/smtp/email')
    .overrideProvider(EMAIL_RETRY_DELAYS)
    .useValue([10, 20]);
  if (redis) builder.overrideProvider(AUTH_REDIS).useValue(redis);
  if (fakePrisma) {
    builder
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(getQueueToken(QUEUE_NAMES.videoProcessing))
      .useValue({
        name: QUEUE_NAMES.videoProcessing,
        on: () => {},
        getBackend: () => ({ on: () => {}, client: Promise.resolve({ status: 'ready' }) }),
        close: async () => {},
      });
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  await app.init();
  vi.unstubAllEnvs();
  return { app, prisma: app.get(PrismaService), outbox: app.get(EmailOutbox), logs };
}
