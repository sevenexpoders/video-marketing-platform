import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QUEUE_NAMES } from '@vmp/shared';
import type { Env } from '../config/env.schema.js';
import { QueueConnectionLogger } from './queue-connection.logger.js';
import { redisConnectionFromUrl } from './redis-connection.js';
import { VideoQueueProducer } from './video-queue.producer.js';

/**
 * Redis-backed job queues. The API only produces jobs; the Python worker in
 * services/worker consumes them. Video rendering never happens in the API.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        connection: redisConnectionFromUrl(config.get('REDIS_URL', { infer: true })),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
          removeOnFail: { age: 7 * 24 * 60 * 60 },
        },
      }),
    }),
    BullModule.registerQueue({ name: QUEUE_NAMES.videoProcessing }),
  ],
  providers: [QueueConnectionLogger, VideoQueueProducer],
  exports: [BullModule, VideoQueueProducer],
})
export class QueueModule {}
