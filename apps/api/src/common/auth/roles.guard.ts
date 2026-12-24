import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestWithUser } from './authenticated-user.js';
import { Roles } from './roles.decorator.js';

/**
 * Global authorization guard.
 *
 * - Routes without `@Roles` are unaffected.
 * - Routes with `@Roles` need an authenticated user (401 otherwise) whose
 *   role is in the list (403 otherwise).
 *
 * Until authentication exists no request has a user, so every
 * `@Roles`-protected route is denied: the safe default.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride(Roles, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<RequestWithUser>();
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (!required.includes(user.role)) {
      throw new ForbiddenException('Insufficient role');
    }
    return true;
  }
}
