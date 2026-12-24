import type { Queue } from 'bullmq';
import { VideoQueueProducer } from './video-queue.producer.js';

describe('VideoQueueProducer', () => {
  it('adds a validated system ping job', async () => {
    const add = vi.fn().mockResolvedValue({ id: '1' });
    const getBackend = () => ({ client: Promise.resolve({ status: 'ready' }) });
    const producer = new VideoQueueProducer({ add, getBackend } as unknown as Queue);

    await producer.enqueueSystemPing('hello');

    expect(add).toHaveBeenCalledWith(
      'system.ping',
      expect.objectContaining({ message: 'hello', requestedAt: expect.any(String) }),
      { attempts: 1 },
    );
  });

  it('does not add a job while Redis is disconnected', async () => {
    const add = vi.fn();
    const getBackend = () => ({ client: Promise.resolve({ status: 'reconnecting' }) });
    const producer = new VideoQueueProducer({ add, getBackend } as unknown as Queue);

    await expect(producer.enqueueSystemPing()).rejects.toMatchObject({ status: 503 });
    expect(add).not.toHaveBeenCalled();
  });

  it('refuses invalid payloads before touching the queue', async () => {
    const add = vi.fn();
    const producer = new VideoQueueProducer({ add } as unknown as Queue);

    await expect(producer.enqueueSystemPing('x'.repeat(201))).rejects.toThrow();
    expect(add).not.toHaveBeenCalled();
  });
});
