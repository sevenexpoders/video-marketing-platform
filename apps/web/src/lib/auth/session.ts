import 'server-only';
import { cache } from 'react';
import { type CurrentSession, currentSessionSchema } from '@vmp/shared';
import { connection } from 'next/server';
import { ApiError, apiFetch, bearer } from '@/lib/api/client';
import type { Session } from './authorization';
import { readSessionToken } from './cookie';

/** The signed-in user as the API describes them right now, for display. */
export interface CurrentUser {
  id: string;
  email: string;
  name: string | null;
  role: Session['role'];
  /** When the session ends at the latest (ISO 8601). */
  sessionExpiresAt: string;
}

/**
 * One GET /api/auth/me per page render, shared by getSession and
 * getCurrentUser. The API checks the session on every request, so sign-outs
 * and role changes count at once. Never cached beyond one render.
 *
 * Throws when the API cannot answer: an outage is not a sign-out.
 */
const loadCurrentSession = cache(async (): Promise<CurrentSession | null> => {
  // Always evaluate per request, never at build time.
  await connection();

  const token = await readSessionToken();
  if (!token) return null;

  const response = await apiFetch('/auth/me', { headers: bearer(token) });
  if (response.status === 401) return null;
  if (!response.ok) throw new ApiError('Could not check the session', response.status);

  return currentSessionSchema.parse(await response.json());
});

/** Returns the signed-in user's session, or null. Throws when the API cannot answer. */
export const getSession = cache(async (): Promise<Session | null> => {
  const current = await loadCurrentSession();
  return current && { userId: current.user.id, role: current.user.role };
});

/**
 * Returns the signed-in user's details for display, or null. Not an access
 * check: pages still call their guard (lib/auth/guards.ts) first. Throws when
 * the API cannot answer.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const current = await loadCurrentSession();
  if (!current) return null;
  const { id, email, name, role } = current.user;
  return { id, email, name, role, sessionExpiresAt: current.expiresAt };
});
