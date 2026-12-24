import { connection } from 'next/server';
import { serverEnv } from '@/lib/env';
import type { Session } from './authorization';

/**
 * Returns the signed-in user's session, or null.
 *
 * Authentication is not implemented yet, so this returns null, except in
 * development when DEV_AUTH_ROLE is set (for previewing protected shells).
 * The authentication milestone replaces the body with a real session read
 * (cookie validated by the API); callers do not change.
 */
export async function getSession(): Promise<Session | null> {
  // Always evaluate per request, never at build time.
  await connection();

  const env = serverEnv();
  if (env.NODE_ENV === 'development' && env.DEV_AUTH_ROLE) {
    return { userId: 'dev-preview-user', role: env.DEV_AUTH_ROLE };
  }
  return null;
}
