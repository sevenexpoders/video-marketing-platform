import type { UserRole } from '@vmp/shared';

/**
 * The identity the authentication layer will attach to `request.user`.
 * Authentication is not implemented yet, so nothing sets it today.
 */
export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}

export interface RequestWithUser {
  user?: AuthenticatedUser;
}
