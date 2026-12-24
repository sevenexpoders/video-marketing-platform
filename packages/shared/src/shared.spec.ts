import { describe, expect, it } from 'vitest';
import { JOB_NAMES, QUEUE_NAMES, isUserRole, systemPingJobSchema } from './index.js';

describe('isUserRole', () => {
  it('accepts known roles', () => {
    expect(isUserRole('CUSTOMER')).toBe(true);
    expect(isUserRole('ADMIN')).toBe(true);
  });

  it('rejects unknown values', () => {
    expect(isUserRole('admin')).toBe(false);
    expect(isUserRole('SUPERUSER')).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
    expect(isUserRole(1)).toBe(false);
  });
});

describe('queue contract', () => {
  it('uses stable names the worker depends on', () => {
    expect(QUEUE_NAMES.videoProcessing).toBe('video-processing');
    expect(JOB_NAMES.systemPing).toBe('system.ping');
  });

  it('validates system ping payloads', () => {
    expect(systemPingJobSchema.safeParse({ requestedAt: '2026-01-01T00:00:00Z' }).success).toBe(
      true,
    );
    expect(systemPingJobSchema.safeParse({ requestedAt: 'yesterday' }).success).toBe(false);
    expect(
      systemPingJobSchema.safeParse({ requestedAt: '2026-01-01T00:00:00Z', extra: true }).success,
    ).toBe(false);
  });
});
