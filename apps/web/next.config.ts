import path from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import { PRIVATE_PATHS } from './src/lib/seo/pages';
import { publicSiteUrl } from './src/lib/seo/site-url';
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
      // robots.txt or the page's own noindex tag.
      ...PRIVATE_PATHS.flatMap((path) => [path, `${path}/:rest*`]).map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
};

/**
 * Pages are prerendered, so the public address is fixed when `next build`
 * runs. Say which one, so a deployment without WEB_APP_URL (whose pages are
 * all noindex) or with the wrong one is noticed in the build log.
 */
function reportPublicAddress() {
  // Build workers load this file again; they inherit the parent's environment.
  if (process.env.VMP_PUBLIC_ADDRESS_REPORTED) return;
  process.env.VMP_PUBLIC_ADDRESS_REPORTED = '1';
  const site = publicSiteUrl({ ...process.env, NODE_ENV: 'production' });
  if (site) {
    console.log(`\n  Public address for canonical URLs and the sitemap: ${site.origin}\n`);
  } else {
    console.warn(
      '\n  WEB_APP_URL is not a public https address: every page of this build is noindex,' +
        '\n  robots.txt blocks all crawlers and the sitemap is empty. Fine for local builds;' +
        '\n  for a public deployment set WEB_APP_URL before `next build`.\n',
    );
  }
}

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) reportPublicAddress();
  return nextConfig;
}
