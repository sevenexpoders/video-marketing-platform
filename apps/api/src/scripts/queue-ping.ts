/**
 * Diagnostic: sends a `system.ping` job to the video-processing queue and
 * waits for the Python worker to finish it. Proves the
 * API -> Redis -> worker path works end to end.
 *
 *   npm run queue:ping -w @vmp/api
 */
import { getQueueToken } from '@nestjs/bullmq';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { QUEUE_NAMES } from '@vmp/shared';
import { type Queue, QueueEvents } from 'bullmq';
import { AppModule } from '../app.module.js';
import type { Env } from '../config/env.schema.js';
import { requireQueueConnection } from '../queue/queue-connection.js';
import { redisConnectionFromUrl } from '../queue/redis-connection.js';
import { VideoQueueProducer } from '../queue/video-queue.producer.js';

const TIMEOUT_MS = 15_000;

async function main(): Promise<number> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const queue = app.get<Queue>(getQueueToken(QUEUE_NAMES.videoProcessing));
  try {
    await requireQueueConnection(queue);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    await app.close();
    return 1;
  }
  const events = new QueueEvents(QUEUE_NAMES.videoProcessing, {
    connection: redisConnectionFromUrl(config.get('REDIS_URL', { infer: true })),
  });

  try {
    await events.waitUntilReady();
    const job = await app.get(VideoQueueProducer).enqueueSystemPing('queue:ping script');
    console.log(`Enqueued job ${job.id ?? '?'} on "${queue.name}". Waiting for the worker...`);
    const result: unknown = await job.waitUntilFinished(events, TIMEOUT_MS);
    console.log('Worker result:', JSON.stringify(result));
    return 0;
  } catch (error) {
    console.error(
      `No result within ${TIMEOUT_MS / 1000}s. Is the worker running?`,
      error instanceof Error ? error.message : error,
    );
    return 1;
  } finally {
    await events.close();
    await app.close();
  }
}

process.exitCode = await main();
