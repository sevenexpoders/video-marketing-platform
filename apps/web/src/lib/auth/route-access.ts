import { PROTECTED_PREFIXES } from './constants';

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

interface ProxyDecisionInput {
  pathname: string;
  search: string;
  hasSessionCookie: boolean;
  devPreview: boolean;
}

/**
 * Optimistic access check run by proxy.ts before rendering. Returns the
 * sign-in URL to redirect to, or null to continue. Role checks happen on the
 * server in each protected page; this only keeps anonymous visitors out early.
 */
export function signInRedirectFor(input: ProxyDecisionInput): string | null {
  if (!isProtectedPath(input.pathname)) return null;
  if (input.hasSessionCookie || input.devPreview) return null;
  return `/login?next=${encodeURIComponent(input.pathname + input.search)}`;
}
