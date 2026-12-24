const PRODUCTION = process.env.NODE_ENV === 'production';

/**
 * Name of the session cookie. In production the __Host- prefix makes browsers
 * insist on HTTPS and on this exact host, so no other subdomain can set it.
 */
export const SESSION_COOKIE = PRODUCTION ? '__Host-vmp_session' : 'vmp_session';

/** `Secure` cookies do not work over plain http, which local development uses. */
export const SESSION_COOKIE_SECURE = PRODUCTION;

/** Path prefixes that need a signed-in user. */
export const PROTECTED_PREFIXES = ['/dashboard', '/admin'] as const;
