import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { QUEUE_NAMES } from '@vmp/shared';
import type { Queue } from 'bullmq';

/**
 * Logs when the queue loses and regains Redis. The client reconnects by itself
 * and reports an error on every attempt, so repeats are logged only once per
 * outage.
 */
@Injectable()
export class QueueConnectionLogger implements OnModuleInit {
  private readonly logger = new Logger(QueueConnectionLogger.name);
  private lastError: string | undefined;

  constructor(@InjectQueue(QUEUE_NAMES.videoProcessing) private readonly queue: Queue) {}

  onModuleInit(): void {
    this.queue.on('error', (error) => {
      if (error.message === this.lastError) return;
      this.lastError = error.message;
      this.logger.error(`Redis connection error: ${error.message}`);
    });
    this.queue.getBackend().on('ready', () => {
      this.lastError = undefined;
      this.logger.log('Redis connection ready');
    });
  }
}
