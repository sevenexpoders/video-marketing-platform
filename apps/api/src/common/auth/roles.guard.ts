import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_ERROR_CODES } from '@vmp/shared';
import type { RequestWithUser } from './authenticated-user.js';
import { Roles } from './roles.decorator.js';

/**
 * Global role check, after AuthGuard. Routes with `@Roles` need a user (401
 * otherwise) whose role is in the list (403 otherwise). Routes without it are
 * open to every signed-in user, because AuthGuard already required one.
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
      throw new UnauthorizedException({
        message: 'Authentication required',
        code: API_ERROR_CODES.unauthenticated,
      });
    }
    if (!required.includes(user.role)) {
      throw new ForbiddenException({
        message: 'Insufficient role',
        code: API_ERROR_CODES.forbidden,
      });
    }
    return true;
  }
}
