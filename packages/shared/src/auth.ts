import { z } from 'zod';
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
  emailNotVerified: 'EMAIL_NOT_VERIFIED',
  forbidden: 'FORBIDDEN',
  rateLimited: 'RATE_LIMITED',
  authUnavailable: 'AUTH_UNAVAILABLE',
} as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];
