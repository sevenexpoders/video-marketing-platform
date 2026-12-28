import type { MetadataRoute } from 'next';
import { publicSiteUrl, searchIndexingEnabled } from '@/lib/seo/site-url';

/**
 * Nothing is blocked, whether search indexing is on or off. Pages stay out of
 * search results through noindex (meta tag and X-Robots-Tag header), which
 * crawlers can only read on pages they may fetch: a page blocked here can
 * still be listed from links to it. Private pages are not listed here either:
 * this file is public, and listing them would only advertise them. They are
 * protected by sign-in, not by being hidden.
 *
 * The sitemap is named only while indexing is on, the only time it has entries.
 */
export default function robots(): MetadataRoute.Robots {
  const site = publicSiteUrl();
  const rules = { userAgent: '*', allow: '/' };
  if (!site || !searchIndexingEnabled()) return { rules };
  return { rules, sitemap: new URL('/sitemap.xml', site).href };
}
