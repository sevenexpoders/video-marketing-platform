import type { UserRole } from '@vmp/shared';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

interface SessionLimits {
  /** Longest a session lasts, however much it is used. */
  maxAgeMs: number;
  /** Longest a session lasts without being used. */
  idleMs: number;
}

export const SESSION_LIMITS: Record<UserRole, SessionLimits> = {
  CUSTOMER: { maxAgeMs: 30 * DAY, idleMs: 7 * DAY },
  ADMIN: { maxAgeMs: 12 * HOUR, idleMs: HOUR },
};

/** Last use is saved at most this often, to avoid a write on every request. */
export const TOUCH_INTERVAL_MS = MINUTE;

export interface SessionTimes {
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
}

/**
 * When the session ends at the latest. The stored limit was fixed at sign-in;
 * the user's current role can only shorten it, so a customer promoted to admin
 * gets the admin limit straight away.
 */
export function sessionEnd(session: SessionTimes, role: UserRole): Date {
  const byRole = session.createdAt.getTime() + SESSION_LIMITS[role].maxAgeMs;
  return new Date(Math.min(session.expiresAt.getTime(), byRole));
}

export function isSessionExpired(session: SessionTimes, role: UserRole, now: Date): boolean {
  const idleEnd = session.lastUsedAt.getTime() + SESSION_LIMITS[role].idleMs;
  return now.getTime() >= Math.min(sessionEnd(session, role).getTime(), idleEnd);
}
