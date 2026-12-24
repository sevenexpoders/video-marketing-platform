/**
 * User roles. Must stay in sync with the `UserRole` enum in
 * apps/api/prisma/schema.prisma.
 */
export const USER_ROLES = ['CUSTOMER', 'ADMIN'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}
