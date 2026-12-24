import { requireRole } from './require-role';

/**
 * Per-area guards. Call one at the top of every protected page (and in every
 * server action / data loader of that area), not only in layouts: layouts
 * do not re-run on client navigation and do not stop a page from rendering.
 */
export const requireCustomerArea = (returnTo = '/dashboard') =>
  requireRole(['CUSTOMER', 'ADMIN'], returnTo);

export const requireAdmin = (returnTo = '/admin') => requireRole(['ADMIN'], returnTo);
