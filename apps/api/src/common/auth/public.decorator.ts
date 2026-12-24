import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'vmp:public';

/**
 * Opens a route to anonymous callers. Every route without it needs a signed-in
 * user. test/route-access.e2e-spec.ts holds the approved list of public routes
 * and fails when this is used anywhere else.
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);
