/**
 * Two separate questions, answered at build time:
 *
 * - publicSiteUrl: which address do canonical URLs, Open Graph URLs and
 *   structured data use? Set by WEB_APP_URL.
 * - searchIndexingEnabled: may search engines index the public pages? Set by
 *   ENABLE_SEARCH_INDEXING, and off unless it is exactly "true".
 *
 * Having an address never turns indexing on, so a preview site can have
 * correct canonical URLs and still stay out of search results.
 *
 * Pages are prerendered, so both must be set when `next build` runs, not only
 * when the server starts. Changing either needs a new deployment.
 */

/**
 * The public address search engines and social networks may see, or null.
 * Only in a production build whose WEB_APP_URL is a real https address, so
 * localhost or a missing setting can never be published as the canonical site.
 */
const NOT_PUBLIC_HOST =
  /^(localhost|0\.0\.0\.0|127(\.\d{1,3}){3}|\[::1?\])$|\.(localhost|local|internal|test|invalid)$/i;

export function publicSiteUrl(env: Record<string, string | undefined> = process.env): URL | null {
  if (env.NODE_ENV !== 'production') return null;
  const raw = env.WEB_APP_URL?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || NOT_PUBLIC_HOST.test(url.hostname)) return null;
  return new URL(url.origin);
}

export const SEARCH_INDEXING_VARIABLE = 'ENABLE_SEARCH_INDEXING';

export type SearchIndexing =
  | { enabled: true }
  | {
      enabled: false;
      /** Why indexing is off, for the build log. Never contains the variable's value. */
      reason: string;
      /** True when the setting looks like a mistake rather than a deliberate "off". */
      warn: boolean;
    };

/**
 * Whether search engines may index the eligible public pages. Fails closed:
 * on only when every condition holds.
 *
 * - NODE_ENV is production (every `next build`, but not `next dev`).
 * - ENABLE_SEARCH_INDEXING is exactly "true". Missing or "false" means off;
 *   anything else ("1", "TRUE", " true") is treated as a mistake: off, with a
 *   warning.
 * - WEB_APP_URL is a public https address (publicSiteUrl), so an indexed page
 *   always has a correct canonical URL.
 * - VERCEL_ENV is unset or "production". Vercel sets it to "preview" or
 *   "development" elsewhere, so a value meant for production that is also
 *   given to previews cannot open them to search engines.
 *
 * Private pages stay noindex whatever this returns (see PRIVATE_PATHS).
 */
export function searchIndexing(
  env: Record<string, string | undefined> = process.env,
): SearchIndexing {
  const value = env[SEARCH_INDEXING_VARIABLE];
  if (value === undefined || value === 'false') {
    return { enabled: false, reason: `${SEARCH_INDEXING_VARIABLE} is not "true"`, warn: false };
  }
  if (value !== 'true') {
    return {
      enabled: false,
      reason: `${SEARCH_INDEXING_VARIABLE} is neither "true" nor "false"`,
      warn: true,
    };
  }
  if (env.NODE_ENV !== 'production') {
    return { enabled: false, reason: 'this is not a production build', warn: false };
  }
  if (env.VERCEL_ENV !== undefined && env.VERCEL_ENV !== 'production') {
    return { enabled: false, reason: 'this is not a Vercel production deployment', warn: false };
  }
  if (!publicSiteUrl(env)) {
    return { enabled: false, reason: 'WEB_APP_URL is not a public https address', warn: true };
  }
  return { enabled: true };
}

export function searchIndexingEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return searchIndexing(env).enabled;
}
