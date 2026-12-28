import type { Metadata } from 'next';
import { siteConfig } from '@/lib/site-config';
import { PUBLIC_PAGES, type PublicPageKey } from './pages';
import { publicSiteUrl, searchIndexingEnabled } from './site-url';

export const OG_IMAGE = { path: '/og-image', width: 1200, height: 630 } as const;

/**
 * Metadata of one public page: its own title and description, and when the
 * site has a public address, a canonical URL plus Open Graph and X cards.
 * Without a public address nothing URL-based is emitted.
 *
 * The address and indexing are independent (see site-url.ts): a page is
 * indexable only when search indexing is on and the page itself allows it.
 * Indexing on implies a public address, so an indexable page always has a
 * canonical URL.
 */
export function metadataFor(
  key: PublicPageKey,
  env: Record<string, string | undefined> = process.env,
): Metadata {
  const page = PUBLIC_PAGES[key];
  const site = publicSiteUrl(env);
  const isHome = page.path === '/';
  const socialTitle = isHome ? page.title : `${page.title} · ${siteConfig.name}`;
  const indexable = page.index && searchIndexingEnabled(env);

  const metadata: Metadata = {
    title: isHome ? { absolute: page.title } : page.title,
    description: page.description,
    robots: indexable ? { index: true, follow: true } : { index: false, follow: true },
  };
  if (!site) return metadata;

  const image = {
    url: OG_IMAGE.path,
    width: OG_IMAGE.width,
    height: OG_IMAGE.height,
    alt: `${siteConfig.name}: ${siteConfig.tagline}`,
  };
  return {
    ...metadata,
    // Only pages that may be indexed once indexing is on. A page that is never
    // indexed (a placeholder) gets none: that would send mixed signals.
    ...(page.index ? { alternates: { canonical: page.path } } : {}),
    openGraph: {
      type: 'website',
      siteName: siteConfig.name,
      locale: 'en',
      title: socialTitle,
      description: page.description,
      url: page.path,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description: page.description,
      images: [image],
    },
  };
}

/** For pages that must never appear in search results. */
export const PRIVATE_PAGE_ROBOTS = { index: false, follow: false } as const;
