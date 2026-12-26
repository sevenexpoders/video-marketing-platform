/**
 * HTTP headers of the account pages (sign-in, registration and the pages that
 * open emailed links). Used by next.config.ts and proxy.ts.
 */

export const ACCOUNT_PAGES = [
  '/login',
  '/register',
  '/check-email',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
] as const;

/** Referrer-Policy of the account pages, as header and meta tag. See accountPageHeaders. */
export const ACCOUNT_REFERRER_POLICY = 'same-origin';

export function isAccountPage(pathname: string): boolean {
  return (ACCOUNT_PAGES as readonly string[]).includes(pathname.replace(/\/$/, '') || '/');
}

/**
 * Only this site's own scripts, styles, fonts and connections: no third-party
 * script can run or send anything away, and no other site can frame the page
 * or receive its forms. Next.js needs inline scripts, and in development
 * eval and a WebSocket for reloading.
 */
export function accountContentSecurityPolicy(development: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${development ? ' ws: wss:' : ''}`,
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ');
}

export function accountPageHeaders(development: boolean): { key: string; value: string }[] {
  return [
    // No address of these pages may reach another site in a Referer header.
    // `same-origin` sends none to other sites. Not `no-referrer`: under it,
    // browsers send `Origin: null` with a plain form submission (before
    // JavaScript runs, or without it), and the origin checks then refuse every
    // form. Link tokens are safe either way: a Referer never contains the #
    // fragment, and the page removes it from the address at once.
    { key: 'Referrer-Policy', value: ACCOUNT_REFERRER_POLICY },
    { key: 'Cache-Control', value: 'no-store, max-age=0' },
    { key: 'Content-Security-Policy', value: accountContentSecurityPolicy(development) },
  ];
}
