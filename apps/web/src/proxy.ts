import { type NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth/constants';
import { signInRedirectFor } from '@/lib/auth/route-access';
import { accountPageHeaders, isAccountPage } from '@/lib/security-headers';

/**
 * Keeps anonymous visitors out of protected areas with a real redirect,
 * before anything renders. Optimistic only: each protected page also checks
 * the session and role on the server (requireRole).
 *
 * Also stamps the account pages' headers on their responses, because Next.js
 * may set its own Cache-Control on prerendered pages.
 */
export function proxy(request: NextRequest) {
  const target = signInRedirectFor({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    hasSessionCookie: request.cookies.has(SESSION_COOKIE),
  });
  if (target) return NextResponse.redirect(new URL(target, request.url));

  const response = NextResponse.next();
  if (isAccountPage(request.nextUrl.pathname)) {
    for (const { key, value } of accountPageHeaders(process.env.NODE_ENV === 'development')) {
      response.headers.set(key, value);
    }
  }
  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/login',
    '/register',
    '/check-email',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
  ],
};
