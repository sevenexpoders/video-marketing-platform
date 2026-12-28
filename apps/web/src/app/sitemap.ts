import type { MetadataRoute } from 'next';
import { PUBLIC_PAGES } from '@/lib/seo/pages';
import { publicSiteUrl, searchIndexingEnabled } from '@/lib/seo/site-url';

/**
 * Indexable public pages only: never private, account or placeholder pages.
 * Empty while search indexing is off (see site-url.ts). No lastModified: we
 * have no real dates to give, and a made-up one would be misleading.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const site = publicSiteUrl();
  if (!site || !searchIndexingEnabled()) return [];
  return Object.values(PUBLIC_PAGES)
    .filter((page) => page.index)
    .map((page) => ({
      url: new URL(page.path, site).href,
      changeFrequency: 'monthly' as const,
      priority: page.path === '/' ? 1 : 0.7,
    }));
}
