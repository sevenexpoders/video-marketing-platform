import type { UserRole } from '@vmp/shared';

export interface Session {
  userId: string;
  role: UserRole;
}

export type AuthorizationResult = 'allowed' | 'unauthenticated' | 'forbidden';

/** Pure role check, shared by every protected area of the web app. */
export function authorize(
  session: Session | null,
  allowedRoles: readonly UserRole[],
): AuthorizationResult {
  if (!session) return 'unauthenticated';
  return allowedRoles.includes(session.role) ? 'allowed' : 'forbidden';
}

/** Only same-site relative paths are accepted as post-login redirects. */
export function safeNextPath(value: string | undefined | null, fallback = '/dashboard'): string {
  // Browsers drop tabs and line breaks from URLs: "/\t/evil" becomes "//evil".
  if (!value || !/^\/(?!\/)[^\\\p{Cc}]*$/u.test(value)) return fallback;
  return value;
}
