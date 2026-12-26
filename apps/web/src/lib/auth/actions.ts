'use server';

import { API_ERROR_CODES, loginRequestSchema, loginResponseSchema } from '@vmp/shared';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ApiError, apiFetch, bearer } from '@/lib/api/client';
import { serverEnv } from '@/lib/env';
import { safeNextPath } from './authorization';
import { clientIp } from './client-ip';
import { clearSessionCookie, readSessionToken, setSessionCookie } from './cookie';
import { isTrustedOrigin } from './origin';

/** Sent to the browser. Must never hold a password or token. */
export interface SignInState {
  error?: string;
  email?: string;
}

const UNAVAILABLE = 'Sign-in is temporarily unavailable. Please try again soon.';

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const requestHeaders = await headers();
  const env = serverEnv();
  if (!isTrustedOrigin(requestHeaders.get('origin'), env.WEB_APP_URL)) {
    return { error: 'This request did not come from our website. Reload the page and try again.' };
  }

  const typedEmail = formData.get('email');
  const email = typeof typedEmail === 'string' ? typedEmail.slice(0, 320) : '';
  const credentials = loginRequestSchema.safeParse({ email, password: formData.get('password') });
  if (!credentials.success) return { error: 'Enter your email address and password.', email };

  const previousToken = await readSessionToken();
  const ip = clientIp(requestHeaders.get('x-forwarded-for'), env.TRUSTED_PROXY_COUNT);

  let destination: string;
  try {
    const response = await apiFetch('/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Lets the API end the session this browser is replacing.
        ...(previousToken ? bearer(previousToken) : {}),
        ...(ip ? { 'X-Forwarded-For': ip } : {}),
      },
      body: JSON.stringify(credentials.data),
      // Hashing takes longer when many people sign in at once.
      timeoutMs: 15_000,
    });
    if (!response.ok) return { error: await signInError(response), email };

    const { token, expiresAt, user } = loginResponseSchema.parse(await response.json());
    await setSessionCookie(token, expiresAt);
    const next = formData.get('next');
    destination = safeNextPath(
      typeof next === 'string' ? next : null,
      user.role === 'ADMIN' ? '/admin' : '/dashboard',
    );
  } catch (error) {
    console.error('Sign-in failed:', error instanceof ApiError ? error.message : 'bad API reply');
    return { error: UNAVAILABLE, email };
  }
  redirect(destination);
}

export async function signOut(): Promise<void> {
  const origin = (await headers()).get('origin');
  if (!isTrustedOrigin(origin, serverEnv().WEB_APP_URL)) {
    throw new Error('Sign-out refused: missing or foreign Origin header');
  }

  const token = await readSessionToken();
  if (token) {
    try {
      const response = await apiFetch('/auth/logout', { method: 'POST', headers: bearer(token) });
      // 401: the session had already ended.
      if (!response.ok && response.status !== 401) {
        throw new ApiError(`API answered ${response.status}`, response.status);
      }
    } catch (error) {
      // Keep the cookie, so that signing out can be tried again. Dropping it
      // would look like a sign-out while the session is still valid.
      console.error('Sign-out failed:', error instanceof ApiError ? error.message : 'unknown');
      throw new Error('Sign-out failed. Please try again.');
    }
  }
  await clearSessionCookie();
  redirect('/login');
}

async function signInError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
  switch (body?.code) {
    // Also the answer for an unverified account, so that signing in does not
    // reveal whether an address is registered.
    case API_ERROR_CODES.invalidCredentials:
      return 'Incorrect email or password.';
    case API_ERROR_CODES.validationFailed:
      return 'Enter your email address and password.';
    case API_ERROR_CODES.rateLimited: {
      const minutes = Math.ceil(Number(response.headers.get('retry-after')) / 60) || 15;
      return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
    }
    default:
      return UNAVAILABLE;
  }
}
