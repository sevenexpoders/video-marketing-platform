import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { JOB_NAMES, QUEUE_NAMES, systemPingJobSchema, type SystemPingJob } from '@vmp/shared';
import type { Job, Queue } from 'bullmq';
import { requireQueueConnection } from './queue-connection.js';

/**
 * Adds jobs to the video-processing queue. Payloads are validated first, and
 * adding fails right away with a 503 when Redis is unavailable.
 */
@Injectable()
export class VideoQueueProducer {
  constructor(@InjectQueue(QUEUE_NAMES.videoProcessing) private readonly queue: Queue) {}

  /** Diagnostic job that proves the API -> Redis -> worker path works. */
  async enqueueSystemPing(message?: string): Promise<Job<SystemPingJob>> {
    const payload = systemPingJobSchema.parse({
      requestedAt: new Date().toISOString(),
      ...(message === undefined ? {} : { message }),
    });
    await requireQueueConnection(this.queue);
    return this.queue.add(JOB_NAMES.systemPing, payload, { attempts: 1 });
  }
}
