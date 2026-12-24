import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_ERROR_CODES } from '@vmp/shared';
import { SessionService } from '../../auth/session.service.js';
import type { RequestWithUser } from './authenticated-user.js';
import { bearerToken } from './bearer-token.js';
import { IS_PUBLIC } from './public.decorator.js';

/**
 * Global authentication guard: every route needs a valid session unless it is
 * marked `@Public()`. Runs before RolesGuard.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic === true) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = bearerToken(request.headers.authorization);
    const user = token ? await this.sessions.authenticate(token) : null;
    if (!user) {
      throw new UnauthorizedException({
        message: 'Authentication required',
        code: API_ERROR_CODES.unauthenticated,
      });
    }
    request.user = user;
    return true;
  }
}
