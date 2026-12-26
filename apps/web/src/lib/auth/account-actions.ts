'use server';

import {
  emailSchema,
  loginRequestSchema,
  loginResponseSchema,
  newPasswordSchema,
} from '@vmp/shared';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { ApiError, apiFetch, bearer } from '@/lib/api/client';
import { serverEnv } from '@/lib/env';
import { describeAccountError, MESSAGES, readErrorReply } from './api-errors';
import { clientIp } from './client-ip';
import { clearSessionCookie, readSessionToken, setSessionCookie } from './cookie';
import { isTrustedOrigin } from './origin';

/**
 * Server Actions of the account pages: registration, verification emails,
 * email verification and password reset.
 *
 * Every action checks the Origin header first, then validates its input, then
 * calls the API. What they return goes to the browser: it never holds a
 * password or a link token. Link tokens arrive as an argument from memory in
 * the page, never as a form field.
 */

/** Sent to the browser. Must never hold a password or token. */
export interface AccountFormState {
  error?: string;
  /** Problems per field, shown next to it. */
  fieldErrors?: Partial<Record<'name' | 'email' | 'password', string>>;
  /** Typed values worth keeping after an error. Never the password. */
  values?: { name?: string; email?: string };
  /** A neutral confirmation, the same for every address. */
  notice?: string;
}

export interface LinkSubmission {
  token: string;
  password: string;
}

const SENT_NOTICE =
  'If this address can receive email from us, a message is on its way. It can take a few minutes.';

/** Checks Origin and works out the visitor's address, as signIn does. */
async function checkRequest(): Promise<{ trusted: false } | { trusted: true; ip?: string }> {
  const requestHeaders = await headers();
  const env = serverEnv();
  if (!isTrustedOrigin(requestHeaders.get('origin'), env.WEB_APP_URL)) return { trusted: false };
  const ip = clientIp(requestHeaders.get('x-forwarded-for'), env.TRUSTED_PROXY_COUNT);
  return ip ? { trusted: true, ip } : { trusted: true };
}

function post(path: string, body: unknown, ip: string | undefined, extra = {}) {
  return apiFetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ip ? { 'X-Forwarded-For': ip } : {}),
      ...extra,
    },
    body: JSON.stringify(body),
    // Password hashing takes longer when many people use it at once.
    timeoutMs: 15_000,
  });
}

const text = (formData: FormData, name: string, max: number): string => {
  const value = formData.get(name);
  return typeof value === 'string' ? value.slice(0, max) : '';
};

/** The first problem of each field, in words for people. */
function fieldErrorsOf(error: z.ZodError): AccountFormState['fieldErrors'] {
  const errors: NonNullable<AccountFormState['fieldErrors']> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if ((field === 'name' || field === 'email' || field === 'password') && !errors[field]) {
      errors[field] = field === 'email' ? 'Enter a valid email address.' : issue.message;
    }
  }
  return errors;
}

function failed(error: unknown, action: string): AccountFormState {
  // Only the kind of failure: the message of a bad reply could hold anything.
  console.error(`${action} failed:`, error instanceof ApiError ? error.message : 'bad API reply');
  return { error: MESSAGES.unavailable };
}

const registerFormSchema = z.object({
  name: z
    .string()
    .trim()
    .max(120, { error: 'Use at most 120 characters.' })
    .regex(/^\P{Cc}*$/u, { error: 'Contains characters that are not allowed.' })
    .transform((name) => name || undefined),
  email: emailSchema,
  password: newPasswordSchema,
});

export async function registerAccount(
  _previous: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const request = await checkRequest();
  if (!request.trusted) return { error: MESSAGES.foreignOrigin };

  const values = { name: text(formData, 'name', 120), email: text(formData, 'email', 320) };
  const parsed = registerFormSchema.safeParse({
    ...values,
    password: text(formData, 'password', 256),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values };

  try {
    const { name, email, password } = parsed.data;
    const response = await post(
      '/auth/register',
      { ...(name ? { name } : {}), email, password },
      request.ip,
    );
    if (response.status !== 202) {
      return { error: describeAccountError(await readErrorReply(response)), values };
    }
  } catch (error) {
    return { ...failed(error, 'Registration'), values };
  }
  redirect('/check-email');
}

/** Used by "send the verification email again" and "forgot password". */
async function requestEmail(
  route: '/auth/resend-verification' | '/auth/forgot-password',
  formData: FormData,
): Promise<AccountFormState> {
  const request = await checkRequest();
  if (!request.trusted) return { error: MESSAGES.foreignOrigin };

  const typed = text(formData, 'email', 320);
  const email = emailSchema.safeParse(typed);
  if (!email.success) {
    return { fieldErrors: { email: 'Enter a valid email address.' }, values: { email: typed } };
  }
  try {
    const response = await post(route, { email: email.data }, request.ip);
    if (response.status !== 202) {
      return {
        error: describeAccountError(await readErrorReply(response)),
        values: { email: typed },
      };
    }
  } catch (error) {
    return { ...failed(error, 'Email request'), values: { email: typed } };
  }
  // The same for every address, whether or not it has an account.
  return { notice: SENT_NOTICE };
}

export async function resendVerificationEmail(
  _previous: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  return requestEmail('/auth/resend-verification', formData);
}

export async function requestPasswordReset(
  _previous: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  return requestEmail('/auth/forgot-password', formData);
}

/** A token the way links carry it. Checked here only to refuse garbage early. */
const linkTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);

/** Verifies the address with the link's token and the password, then signs in. */
export async function verifyEmail(submission: LinkSubmission): Promise<AccountFormState> {
  const request = await checkRequest();
  if (!request.trusted) return { error: MESSAGES.foreignOrigin };

  const token = linkTokenSchema.safeParse(submission?.token);
  if (!token.success) return { error: MESSAGES.invalidLink };
  const password = loginRequestSchema.shape.password.safeParse(submission?.password);
  if (!password.success) return { fieldErrors: { password: 'Enter your password.' } };

  let destination: string;
  try {
    const previousToken = await readSessionToken();
    const response = await post(
      '/auth/verify-email',
      { token: token.data, password: password.data },
      request.ip,
      // Lets the API end the session this browser is replacing.
      previousToken ? bearer(previousToken) : {},
    );
    if (!response.ok) return { error: describeAccountError(await readErrorReply(response)) };

    const session = loginResponseSchema.parse(await response.json());
    await setSessionCookie(session.token, session.expiresAt);
    destination = session.user.role === 'ADMIN' ? '/admin' : '/dashboard';
  } catch (error) {
    return failed(error, 'Email verification');
  }
  redirect(destination);
}

/** Sets a new password with the link's token. Signs out everywhere. */
export async function resetPassword(submission: LinkSubmission): Promise<AccountFormState> {
  const request = await checkRequest();
  if (!request.trusted) return { error: MESSAGES.foreignOrigin };

  const token = linkTokenSchema.safeParse(submission?.token);
  if (!token.success) return { error: MESSAGES.invalidLink };
  const password = newPasswordSchema.safeParse(
    typeof submission?.password === 'string' ? submission.password.slice(0, 256) : '',
  );
  if (!password.success) {
    return { fieldErrors: { password: password.error.issues[0]?.message ?? MESSAGES.badRequest } };
  }

  try {
    const response = await post(
      '/auth/reset-password',
      { token: token.data, password: password.data },
      request.ip,
    );
    if (response.status !== 204) {
      return { error: describeAccountError(await readErrorReply(response)) };
    }
  } catch (error) {
    return failed(error, 'Password reset');
  }
  // The API has ended every session, this browser's included.
  await clearSessionCookie();
  redirect('/login?reset=done');
}
