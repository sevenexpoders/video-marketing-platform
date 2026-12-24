import { isIP } from 'node:net';

/**
 * The visitor's address, from X-Forwarded-For. Visitors can send that header
 * themselves, so only the entries added by our own reverse proxies count: the
 * last `trustedProxyCount` ones. With 0 the header is ignored.
 */
export function clientIp(
  forwardedFor: string | null,
  trustedProxyCount: number,
): string | undefined {
  if (!forwardedFor || trustedProxyCount < 1) return undefined;
  const address = forwardedFor.split(',').at(-trustedProxyCount)?.trim() ?? '';
  return isIP(address) ? address : undefined;
}
