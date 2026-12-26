import type { Metadata } from 'next';
import { ACCOUNT_REFERRER_POLICY } from '@/lib/security-headers';

/**
 * For every account page: no Referer reaches another site (the reset and
 * verification pages open from links with secrets) and search engines skip
 * them. next.config.ts and proxy.ts add the matching HTTP headers; the policy
 * and why it is not `no-referrer` are explained in lib/security-headers.ts.
 */
export const accountPageMetadata = (title: string): Metadata => ({
  title,
  referrer: ACCOUNT_REFERRER_POLICY,
  robots: { index: false, follow: false },
});
