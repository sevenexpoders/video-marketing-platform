import { ServiceUnavailableException } from '@nestjs/common';
import type { Queue } from 'bullmq';

const CONNECT_TIMEOUT_MS = 1_000;

/**
 * Returns the queue's Redis client, or throws a 503 when Redis is not
 * connected. BullMQ itself waits for Redis indefinitely, so callers that must
 * not hang (HTTP requests, health checks) go through this first.
 */
export async function requireQueueConnection(queue: Queue, timeoutMs = CONNECT_TIMEOUT_MS) {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(unavailable('not connected')), timeoutMs);
  });
  try {
    const client = await Promise.race([queue.getBackend().client, timeout]);
    if (client.status !== 'ready') {
      throw unavailable(client.status);
    }
    return client;
  } finally {
    clearTimeout(timer);
  }
}

function unavailable(status: string): ServiceUnavailableException {
  return new ServiceUnavailableException(`Job queue unavailable: Redis is ${status}`);
}
