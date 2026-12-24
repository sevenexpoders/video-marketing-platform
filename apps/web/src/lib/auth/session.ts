import 'server-only';
import { cache } from 'react';
import { currentSessionSchema } from '@vmp/shared';
import { connection } from 'next/server';
import { ApiError, apiFetch, bearer } from '@/lib/api/client';
import type { Session } from './authorization';
import { readSessionToken } from './cookie';

/**
 * Returns the signed-in user's session, or null. The API checks the session on
 * every request, so sign-outs and role changes count at once. The result is
 * shared within one page render only and must not be cached any longer.
 *
 * Throws when the API cannot answer: an outage is not a sign-out.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  // Always evaluate per request, never at build time.
  await connection();

  const token = await readSessionToken();
  if (!token) return null;

  const response = await apiFetch('/auth/me', { headers: bearer(token) });
  if (response.status === 401) return null;
  if (!response.ok) throw new ApiError('Could not check the session', response.status);

  const { user } = currentSessionSchema.parse(await response.json());
  return { userId: user.id, role: user.role };
});
