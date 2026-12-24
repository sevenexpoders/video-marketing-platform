/**
 * Redis outage and queue tests against the real Redis and PostgreSQL named in
 * apps/api/.env. The API connects through a local TCP proxy, so an outage can
 * be simulated without stopping the Redis service. Only reads from PostgreSQL.
 */
import { type AddressInfo, connect, createServer, type Server, type Socket } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Queue, Worker } from 'bullmq';
import { config } from 'dotenv';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { redisConnectionFromUrl } from '../src/queue/redis-connection.js';
import { VideoQueueProducer } from '../src/queue/video-queue.producer.js';

class RedisProxy {
  private server: Server | undefined;
  private readonly sockets = new Set<Socket>();
  private port = 0;

  constructor(private readonly target: URL) {}

  async start(): Promise<number> {
    const server = createServer((client) => {
      const upstream = connect(Number(this.target.port || 6379), this.target.hostname);
      for (const socket of [client, upstream]) {
        this.sockets.add(socket);
        socket.on('error', () => {});
        socket.on('close', () => {
          this.sockets.delete(socket);
          client.destroy();
          upstream.destroy();
        });
      }
      client.pipe(upstream).pipe(client);
    });
    this.server = server;
    await new Promise<void>((resolve) => server.listen(this.port, '127.0.0.1', resolve));
    this.port = (server.address() as AddressInfo).port;
    return this.port;
  }

  async stop(): Promise<void> {
    const { server } = this;
    if (!server) return;
    this.server = undefined;
    const closed = new Promise<void>((resolve) => server.close(() => resolve()));
    for (const socket of this.sockets) socket.destroy();
    await closed;
  }
}

describe.runIf(process.env.INTEGRATION_TESTS === 'true')('Redis (integration)', () => {
  let app: INestApplication<App>;
  let proxy: RedisProxy;
  let redisUrl: string;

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

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await proxy?.stop();
  });

  it('is ready when PostgreSQL and Redis are up', async () => {
    await expectReady();
  });

  it('delivers a temporary job and returns its result', async () => {
    const connection = redisConnectionFromUrl(redisUrl);
    const name = `test-${crypto.randomUUID()}`;
    const queue = new Queue(name, { connection });
    let worker: Worker | undefined;
    try {
      const job = await new VideoQueueProducer(queue).enqueueSystemPing('temporary');
      const processed = new Promise<unknown>((resolve, reject) => {
        worker = new Worker(name, async ({ data }) => ({ echo: data.message }), { connection });
        worker.on('completed', (_job, result) => resolve(result));
        worker.on('failed', (_job, error) => reject(error));
        worker.on('error', reject);
      });
      await expect(processed).resolves.toEqual({ echo: 'temporary' });
      expect(await job.getState()).toBe('completed');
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
