import { Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { EventEmitter } from 'node:events';
import { requireQueueConnection } from './queue-connection.js';
import { QueueConnectionLogger } from './queue-connection.logger.js';

const queueWith = (client: Promise<unknown>) =>
  ({ getBackend: () => ({ client }) }) as unknown as Queue;

describe('requireQueueConnection', () => {
  it('returns the client when Redis is ready', async () => {
    const client = { status: 'ready' };
    await expect(requireQueueConnection(queueWith(Promise.resolve(client)))).resolves.toBe(client);
  });

  it('fails with a 503 when the connection was lost', async () => {
    const queue = queueWith(Promise.resolve({ status: 'reconnecting' }));
    await expect(requireQueueConnection(queue)).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('reconnecting'),
    });
  });

  it('fails instead of hanging when Redis was never reachable', async () => {
    const queue = queueWith(new Promise(() => {}));
    await expect(requireQueueConnection(queue, 20)).rejects.toMatchObject({ status: 503 });
  });
});

describe('QueueConnectionLogger', () => {
  it('logs a repeated error once per outage', () => {
    const errorLog = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const infoLog = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const backend = new EventEmitter();
    const queue = Object.assign(new EventEmitter(), { getBackend: () => backend });
    new QueueConnectionLogger(queue as unknown as Queue).onModuleInit();

    const refused = new Error('connect ECONNREFUSED');
    queue.emit('error', refused);
    queue.emit('error', refused);
    expect(errorLog).toHaveBeenCalledTimes(1);

    backend.emit('ready');
    expect(infoLog).toHaveBeenCalledTimes(1);
    queue.emit('error', refused);
    expect(errorLog).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
