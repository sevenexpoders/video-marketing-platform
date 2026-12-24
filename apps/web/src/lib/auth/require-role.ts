import { notFound, redirect } from 'next/navigation';
import type { UserRole } from '@vmp/shared';
import { authorize, type Session } from './authorization';
import { getSession } from './session';

/**
 * Server-side gate for protected areas. Anonymous visitors go to sign-in;
 * signed-in users without the role get a 404, so the area is not revealed.
 */
export async function requireRole(
  allowedRoles: readonly UserRole[],
  returnTo: string,
): Promise<Session> {
  const session = await getSession();
  switch (authorize(session, allowedRoles)) {
    case 'unauthenticated':
      redirect(`/login?next=${encodeURIComponent(returnTo)}`);
    case 'forbidden':
      notFound();
    case 'allowed':
      return session as Session;
  }
}
