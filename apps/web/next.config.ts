import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { robotsHeaderRules } from './src/lib/seo/robots-headers';
import { publicSiteUrl, SEARCH_INDEXING_VARIABLE, searchIndexing } from './src/lib/seo/site-url';
import { ACCOUNT_PAGES, accountPageHeaders } from './src/lib/security-headers';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // Self-contained server build for the Docker image.
  output: 'standalone',
  // Monorepo root, so the standalone build includes workspace packages.
  outputFileTracingRoot: path.join(import.meta.dirname, '../..'),
  poweredByHeader: false,
  // Development prints Server Action arguments by default: here, passwords.
  logging: { serverFunctions: false },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: path.join(import.meta.dirname, '../..'),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    const development = process.env.NODE_ENV === 'development';
    return [
      { source: '/:path*', headers: securityHeaders },
      // Later entries win, so these replace Referrer-Policy on the account pages.
      ...ACCOUNT_PAGES.map((source) => ({ source, headers: accountPageHeaders(development) })),
      // Private pages stay out of search results even when a crawler ignores
      // the page's own noindex tag; while indexing is off, every page does.
      // Read at build time, like the pages' metadata.
      ...robotsHeaderRules(searchIndexing().enabled),
    ];
  },
};

/**
 * Pages are prerendered, so the public address and the indexing setting are
 * fixed when `next build` runs. Say both, so a deployment with a missing or
 * wrong value is noticed in the build log. The value of
 * ENABLE_SEARCH_INDEXING is never printed, only whether it was accepted.
 */
function reportPublicAddress() {
  // Build workers load this file again; they inherit the parent's environment.
  if (process.env.VMP_PUBLIC_ADDRESS_REPORTED) return;
  process.env.VMP_PUBLIC_ADDRESS_REPORTED = '1';
  const env = { ...process.env, NODE_ENV: 'production' };
  const site = publicSiteUrl(env);
  if (site) {
    console.log(`\n  Public address for canonical URLs and social cards: ${site.origin}`);
  } else {
    console.warn(
      '\n  WEB_APP_URL is not a public https address: this build has no canonical URLs,' +
        '\n  social cards or structured data. Fine for local builds; for a deployment set' +
        '\n  WEB_APP_URL before `next build`.',
    );
  }
  const indexing = searchIndexing(env);
  if (indexing.enabled) {
    console.log('  Search indexing: ON. Public pages may appear in search results.\n');
  } else if (indexing.warn) {
    console.warn(
      `  Search indexing: OFF, because ${indexing.reason}. Every page is noindex and the` +
        `\n  sitemap is empty. To index the site, set ${SEARCH_INDEXING_VARIABLE}=true and a` +
        '\n  public https WEB_APP_URL, then deploy again.\n',
    );
  } else {
    console.log(
      `  Search indexing: off (${indexing.reason}). Every page is noindex, the sitemap is empty.\n`,
    );
  }
}

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) reportPublicAddress();
  return nextConfig;
}
