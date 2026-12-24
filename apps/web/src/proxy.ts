import { type NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth/constants';
import { signInRedirectFor } from '@/lib/auth/route-access';

/**
 * Keeps anonymous visitors out of protected areas with a real redirect,
 * before anything renders. Optimistic only: each protected page also checks
 * the session and role on the server (requireRole).
 */
export function proxy(request: NextRequest) {
  const target = signInRedirectFor({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    hasSessionCookie: request.cookies.has(SESSION_COOKIE),
  });

  return target ? NextResponse.redirect(new URL(target, request.url)) : NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*'],
};
