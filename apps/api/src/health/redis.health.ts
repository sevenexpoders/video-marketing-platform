import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { QUEUE_NAMES } from '@vmp/shared';
import type { Queue } from 'bullmq';
import { requireQueueConnection } from '../queue/queue-connection.js';

const PROBE_KEY = 'vmp:health:probe';

/**
 * Checks Redis through the queue's own connection. BullMQ 6's client
 * interface has no PING, so a GET on a probe key provides the round trip.
 */
@Injectable()
export class RedisHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @InjectQueue(QUEUE_NAMES.videoProcessing) private readonly queue: Queue,
  ) {}

  isHealthy(key: string) {
    return this.healthIndicatorService
      .check(key)
      .attempt(async () => {
        const client = await requireQueueConnection(this.queue);
        await client.get(PROBE_KEY);
      })
      .withTimeout('2s');
  }
}
