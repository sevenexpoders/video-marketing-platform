import { siteConfig } from '@/lib/site-config';
import { publicSiteUrl } from './site-url';

/**
 * Organization and WebSite structured data for the home page, or nothing
 * when the site has no public address (structured data needs absolute URLs).
 *
 * Deliberately absent:
 * - SoftwareApplication: video creation is not available yet, so its claims
 *   (an application people can use, with its offers) would not be true.
 *   Add it when the product launches, with real prices only.
 * - FAQPage: Google shows FAQ results almost only for government and health
 *   sites; the FAQ stays visible on the page without it.
 * - Ratings and reviews: none exist.
 */
export function homeStructuredData(
  env: Record<string, string | undefined> = process.env,
): object[] {
  const site = publicSiteUrl(env);
  if (!site) return [];
  const url = site.href;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${url}#organization`,
      name: siteConfig.name,
      url,
      logo: new URL('/icon.svg', site).href,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${url}#website`,
      name: siteConfig.name,
      url,
      description: siteConfig.description,
      publisher: { '@id': `${url}#organization` },
      inLanguage: 'en',
    },
  ];
}

/** JSON for a <script type="application/ld+json">, safe to inline in HTML. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
