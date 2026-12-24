import type { CurrentUser } from '@vmp/shared';

/** The signed-in user, set on `request.user` by AuthGuard. */
export interface AuthenticatedUser extends CurrentUser {
  sessionId: string;
  sessionExpiresAt: Date;
}

export interface RequestWithUser {
  headers: { authorization?: string | undefined };
  user?: AuthenticatedUser;
}
