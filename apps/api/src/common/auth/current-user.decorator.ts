import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedUser, RequestWithUser } from './authenticated-user.js';

/** Injects the signed-in user. Only for routes without `@Public()`. */
export const SignedInUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const { user } = context.switchToHttp().getRequest<RequestWithUser>();
    if (!user) throw new Error('@SignedInUser() used on a public route');
    return user;
  },
);
