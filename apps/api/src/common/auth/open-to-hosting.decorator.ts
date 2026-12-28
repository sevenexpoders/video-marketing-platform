import { SetMetadata } from '@nestjs/common';

export const OPEN_TO_HOSTING = 'vmp:open-to-hosting';

/**
 * Lets a route answer without the internal API secret, so that the hosting
 * platform's health checks reach it. Only for routes that reveal nothing
 * private and change nothing: today only the liveness check, GET /api/health/live.
 * test/internal-request.e2e-spec.ts holds the approved list.
 */
export const OpenToHosting = () => SetMetadata(OPEN_TO_HOSTING, true);
