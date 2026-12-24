import { z } from 'zod';

/**
 * Queue and job names shared by the API (producer) and the Python worker
 * (consumer). The worker keeps a mirror of these values in
 * services/worker/src/worker/queues.py: change both together.
 */
export const QUEUE_NAMES = {
  videoProcessing: 'video-processing',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const JOB_NAMES = {
  /** Diagnostic job: proves the API -> Redis -> worker path works. */
  systemPing: 'system.ping',
} as const;

export type JobName = (typeof JOB_NAMES)[keyof typeof JOB_NAMES];

export const systemPingJobSchema = z.strictObject({
  requestedAt: z.iso.datetime(),
  message: z.string().max(200).optional(),
});

export type SystemPingJob = z.infer<typeof systemPingJobSchema>;
