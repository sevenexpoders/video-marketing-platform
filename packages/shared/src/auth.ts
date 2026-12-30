import { z } from 'zod';
import { isCommonPassword } from './common-passwords.js';
import { USER_ROLES } from './roles.js';

/**
 * Authentication contract between the web app's server and the API. The
 * session token travels only between those two servers and in an HttpOnly
 * cookie: never pass a LoginResponse to a Client Component.
 */

/** Trims and lower-cases, so one address always means one account. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(320));

export const loginRequestSchema = z.strictObject({
  email: emailSchema,
  /** Length only caps the hashing work. The password rules apply when one is chosen. */
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

/** Rules for choosing a password. Length and guessability only, no required symbols. */
export const newPasswordSchema = z
  .string()
  .min(12, { error: 'Use at least 12 characters.', abort: true })
  .max(128, { error: 'Use at most 128 characters.', abort: true })
  .refine((password) => !isCommonPassword(password), {
    error: 'This password is too common. Choose one that is harder to guess.',
  });

export const registerRequestSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^\P{Cc}*$/u, { error: 'Contains characters that are not allowed.' })
    .optional(),
  email: emailSchema,
  password: newPasswordSchema,
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;

/** For requests that send an email: a new verification link or a reset link. */
export const emailRequestSchema = z.strictObject({ email: emailSchema });
export type EmailRequest = z.infer<typeof emailRequestSchema>;

/** Only capped here: a malformed token gets the same answer as an expired one. */
const linkTokenSchema = z.string().min(1).max(200);

export const verifyEmailRequestSchema = z.strictObject({
  token: linkTokenSchema,
  password: loginRequestSchema.shape.password,
});
export type VerifyEmailRequest = z.infer<typeof verifyEmailRequestSchema>;

export const resetPasswordRequestSchema = z.strictObject({
  token: linkTokenSchema,
  password: newPasswordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

/**
 * The one answer to every request that may send an email. It must not depend on
 * whether the address has an account.
 */
export const EMAIL_REQUEST_ACCEPTED =
  'If this address can receive an email from us, it is on its way.';

export const currentUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string().nullable(),
  role: z.enum(USER_ROLES),
});
export type CurrentUser = z.infer<typeof currentUserSchema>;

export const loginResponseSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.iso.datetime(),
  user: currentUserSchema,
});
export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const currentSessionSchema = z.object({
  user: currentUserSchema,
  expiresAt: z.iso.datetime(),
});
export type CurrentSession = z.infer<typeof currentSessionSchema>;

/** Machine-readable `code` values in API error responses. */
export const API_ERROR_CODES = {
  validationFailed: 'VALIDATION_FAILED',
  invalidCredentials: 'INVALID_CREDENTIALS',
  unauthenticated: 'UNAUTHENTICATED',
  invalidLink: 'INVALID_OR_EXPIRED_LINK',
  forbidden: 'FORBIDDEN',
  rateLimited: 'RATE_LIMITED',
  authUnavailable: 'AUTH_UNAVAILABLE',
  /** No such resource for this user. Also the answer for someone else's. */
  notFound: 'NOT_FOUND',
  /** The user already has PROJECT_LIMIT_PER_USER projects. */
  projectLimitReached: 'PROJECT_LIMIT_REACHED',
  /** Project changes are refused while their rate limits cannot be checked (Redis down). */
  projectsUnavailable: 'PROJECTS_UNAVAILABLE',
  /**
   * The request did not carry the internal API secret. Only the Next.js server
   * may call the API (the liveness check aside). Answered with 403, not 401, so the
   * web app treats it as a fault and not as a signed-out visitor.
   */
  internalRequestRequired: 'INTERNAL_REQUEST_REQUIRED',
} as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];

/**
 * Headers the Next.js server adds to its API requests (lower case, as Node.js
 * reports them). The API believes the client address only on a request whose
 * secret is right.
 */
export const INTERNAL_REQUEST_HEADERS = {
  /** INTERNAL_API_SECRET, shared by the web app and the API. */
  secret: 'x-vmp-internal-secret',
  /** The visitor's address, as the Next.js server worked it out. */
  clientIp: 'x-vmp-client-ip',
} as const;

/**
 * Format of INTERNAL_API_SECRET in both apps: 32 to 256 visible ASCII
 * characters, safe in an HTTP header. `openssl rand -hex 32` makes one.
 */
export const INTERNAL_API_SECRET_PATTERN = /^[\x21-\x7e]{32,256}$/;
