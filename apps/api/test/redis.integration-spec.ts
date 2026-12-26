/**
 * Redis outage and queue tests against the real Redis and PostgreSQL named in
 * apps/api/.env. The API connects through a local TCP proxy, so an outage can
 * be simulated without stopping the Redis service. Only reads from PostgreSQL.
 */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Queue, Worker } from 'bullmq';
import { config } from 'dotenv';
import { Redis } from 'ioredis';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { EmailSender } from '../src/email/email.js';
import { redisConnectionFromUrl } from '../src/queue/redis-connection.js';
import { VideoQueueProducer } from '../src/queue/video-queue.producer.js';
import { RecordingEmailSender } from './support/recording-email-sender.js';
import { RedisProxy } from './support/redis-proxy.js';
import { TEST_KEY_PREFIX } from './support/test-redis.js';

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('Redis (integration)', () => {
  let app: INestApplication<App>;
  let proxy: RedisProxy;
  let redisUrl: string;
  const emails = new RecordingEmailSender();

  const ready = () => request(app.getHttpServer()).get('/api/health/ready');
  const expectReady = () =>
    vi.waitFor(
      async () => {
        const res = await ready();
        expect(res.status).toBe(200);
        expect(res.body.details).toMatchObject({
          database: { status: 'up' },
          redis: { status: 'up' },
        });
      },
      { timeout: 15_000, interval: 250 },
    );

  beforeAll(async () => {
    config({ quiet: true });
    redisUrl = process.env.REDIS_URL ?? '';
    const proxied = new URL(redisUrl);
    proxy = new RedisProxy(new URL(redisUrl));
    proxied.hostname = '127.0.0.1';
    proxied.port = String(await proxy.start());
    // AppModule reads the environment when it is imported.
    process.env.REDIS_URL = proxied.toString();
    const { AppModule } = await import('../src/app.module.js');
    const { configureApp } = await import('../src/configure-app.js');

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailSender)
      .useValue(emails)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await proxy?.stop();
    expect(emails.sent).toEqual([]);
  });

  it('is ready when PostgreSQL and Redis are up', async () => {
    await expectReady();
  });

  it('delivers a temporary job and returns its result', async () => {
    const connection = redisConnectionFromUrl(redisUrl);
    const name = `queue-${crypto.randomUUID()}`;
    // Under the test namespace, so its keys are vmp-test:queue-…, never bull:….
    const queue = new Queue(name, { connection, prefix: TEST_KEY_PREFIX });
    let worker: Worker | undefined;
    try {
      const job = await new VideoQueueProducer(queue).enqueueSystemPing('temporary');
      const processed = new Promise<unknown>((resolve, reject) => {
        worker = new Worker(name, async ({ data }) => ({ echo: data.message }), {
          connection,
          prefix: TEST_KEY_PREFIX,
        });
        worker.on('completed', (_job, result) => resolve(result));
        worker.on('failed', (_job, error) => reject(error));
        worker.on('error', reject);
      });
      await expect(processed).resolves.toEqual({ echo: 'temporary' });
      expect(await job.getState()).toBe('completed');
      // Checked while the queue exists: obliterate() removes its keys afterwards.
      const redis = new Redis(redisUrl);
      try {
        const keys = await redis.keys(`*${name}*`);
        expect(keys).not.toEqual([]);
        for (const key of keys) {
          expect(key.startsWith(`${TEST_KEY_PREFIX}:${name}:`), key).toBe(true);
        }
      } finally {
        await redis.quit();
      }
    } finally {
      await worker?.close();
      await queue.obliterate({ force: true });
      await queue.close();
    }
  });

  it('reports only Redis as down during an outage, refuses jobs, then recovers', async () => {
    await proxy.stop();
    const res = await vi.waitFor(async () => {
      const response = await ready();
      expect(response.status).toBe(503);
      return response;
    });
    expect(res.body.details).toMatchObject({
      database: { status: 'up' },
      redis: { status: 'down' },
    });
    await expect(app.get(VideoQueueProducer).enqueueSystemPing()).rejects.toMatchObject({
      status: 503,
    });

    await proxy.start();
    await expectReady();
  });

  it('shuts down promptly while Redis is unreachable', async () => {
    await proxy.stop();
    const startedAt = Date.now();
    await app.close();
    expect(Date.now() - startedAt).toBeLessThan(5_000);
  });
});
