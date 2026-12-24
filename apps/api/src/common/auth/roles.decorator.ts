import { Reflector } from '@nestjs/core';
import type { UserRole } from '@vmp/shared';

/**
 * Restricts a controller or route to the given roles, e.g.
 * `@Roles(['ADMIN'])`. Enforced by RolesGuard, which is registered globally.
 */
export const Roles = Reflector.createDecorator<UserRole[]>({ key: 'vmp:roles' });
