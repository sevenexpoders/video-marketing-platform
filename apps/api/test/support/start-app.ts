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
}

/**
 * Starts the real AppModule with its own environment. Everything it logs, at
 * the most detailed level, is collected in `logs`.
 */
export async function startApp({ env = {}, fakePrisma, controllers = [] }: Options = {}) {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const { AppModule } = await import('../../src/app.module.js');
  const { configureApp } = await import('../../src/configure-app.js');
  const { PrismaService } = await import('../../src/prisma/prisma.service.js');
  const { LoggingModule, PINO_HTTP_OPTIONS } = await import('../../src/logging/logging.module.js');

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
    .useModule(CapturedLoggingModule);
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
  return { app, prisma: app.get(PrismaService), logs };
}
