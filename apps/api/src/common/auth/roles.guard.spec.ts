import { ForbiddenException, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@vmp/shared';
import type { AuthenticatedUser } from './authenticated-user.js';
import { RolesGuard } from './roles.guard.js';

function userWith(role: UserRole): AuthenticatedUser {
  return {
    id: 'u1',
    email: 'user@example.test',
    name: null,
    role,
    sessionId: 's1',
    sessionExpiresAt: new Date(),
  };
}

function contextFor(user: AuthenticatedUser | undefined): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function guardRequiring(roles: UserRole[] | undefined): RolesGuard {
  const reflector = new Reflector();
  vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows routes without role requirements', () => {
    expect(guardRequiring(undefined).canActivate(contextFor(undefined))).toBe(true);
    expect(guardRequiring([]).canActivate(contextFor(undefined))).toBe(true);
  });

  it('rejects anonymous requests to protected routes with 401', () => {
    expect(() => guardRequiring(['ADMIN']).canActivate(contextFor(undefined))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects users without a required role with 403', () => {
    expect(() => guardRequiring(['ADMIN']).canActivate(contextFor(userWith('CUSTOMER')))).toThrow(
      ForbiddenException,
    );
  });

  it('allows users with a required role', () => {
    expect(guardRequiring(['ADMIN']).canActivate(contextFor(userWith('ADMIN')))).toBe(true);
  });
});
