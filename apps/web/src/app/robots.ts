import type { MetadataRoute } from 'next';
import { publicSiteUrl } from '@/lib/seo/site-url';

/**
 * Without a public address (development, or a production build without a
 * valid WEB_APP_URL) the whole site is closed to crawlers. Otherwise nothing
 * is blocked: private pages keep themselves out of search results with
 * noindex, which crawlers can only read on pages they may fetch.
 */
export default function robots(): MetadataRoute.Robots {
  const site = publicSiteUrl();
  if (!site) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: new URL('/sitemap.xml', site).href,
  };
}
