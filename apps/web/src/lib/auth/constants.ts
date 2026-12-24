/**
 * Name of the session cookie. The authentication milestone sets it; the
 * proxy only checks that it is present (an optimistic check). Real
 * validation happens server-side in getSession().
 */
export const SESSION_COOKIE = 'vmp_session';

/** Path prefixes that need a signed-in user. */
export const PROTECTED_PREFIXES = ['/dashboard', '/admin'] as const;
