import type { UserRole } from '@vmp/shared';
import { isSessionExpired, SESSION_LIMITS, sessionEnd } from './session-policy.js';

const HOUR = 3_600_000;
const start = new Date('2026-01-01T00:00:00Z');
const after = (ms: number) => new Date(start.getTime() + ms);

function session(role: UserRole, lastUsedMs = 0) {
  return {
    createdAt: start,
    lastUsedAt: after(lastUsedMs),
    expiresAt: after(SESSION_LIMITS[role].maxAgeMs),
  };
}

describe('session policy', () => {
  it('uses the approved limits', () => {
    expect(SESSION_LIMITS).toEqual({
      CUSTOMER: { maxAgeMs: 30 * 24 * HOUR, idleMs: 7 * 24 * HOUR },
      ADMIN: { maxAgeMs: 12 * HOUR, idleMs: HOUR },
    });
  });

  it.each(['CUSTOMER', 'ADMIN'] as const)('ends an unused %s session at the idle limit', (role) => {
    const { idleMs } = SESSION_LIMITS[role];
    expect(isSessionExpired(session(role), role, after(idleMs - 1))).toBe(false);
    expect(isSessionExpired(session(role), role, after(idleMs))).toBe(true);
  });

  it.each(['CUSTOMER', 'ADMIN'] as const)('ends a busy %s session at the maximum', (role) => {
    const { maxAgeMs } = SESSION_LIMITS[role];
    const busy = session(role, maxAgeMs - 1_000);
    expect(isSessionExpired(busy, role, after(maxAgeMs - 1))).toBe(false);
    expect(isSessionExpired(busy, role, after(maxAgeMs))).toBe(true);
  });

  it('applies the admin limits to a customer session once the user is an admin', () => {
    const customer = session('CUSTOMER', 11 * HOUR);
    expect(isSessionExpired(customer, 'ADMIN', after(11.5 * HOUR))).toBe(false);
    expect(isSessionExpired(customer, 'ADMIN', after(12 * HOUR))).toBe(true);
    expect(sessionEnd(customer, 'ADMIN')).toEqual(after(12 * HOUR));
  });

  it('does not lengthen an admin session after a demotion', () => {
    expect(sessionEnd(session('ADMIN'), 'CUSTOMER')).toEqual(after(12 * HOUR));
  });
});
