import 'server-only';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, SESSION_COOKIE_SECURE } from './constants';

/**
 * The only code that touches the session cookie. The token it holds may go to
 * the API and nowhere else: never return it from a Server Action, pass it as a
 * prop or log it.
 */
const ATTRIBUTES = {
  httpOnly: true,
  secure: SESSION_COOKIE_SECURE,
  sameSite: 'lax',
  path: '/',
} as const;

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value || undefined;
}

/** Only works in Server Actions and Route Handlers. */
export async function setSessionCookie(token: string, expiresAt: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, { ...ATTRIBUTES, expires: new Date(expiresAt) });
}

/**
 * Overwrites the cookie with an expired one. `cookies().delete()` would leave
 * out `Secure`, and browsers then refuse to change a __Host- cookie.
 */
export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, '', { ...ATTRIBUTES, maxAge: 0 });
}
