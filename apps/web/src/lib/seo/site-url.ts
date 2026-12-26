/**
 * The public address search engines and social networks may see, or null.
 *
 * Canonical URLs, Open Graph URLs, the sitemap and structured data are only
 * produced when this returns an address. That happens only in a production
 * build whose WEB_APP_URL is a real https address, so localhost or a missing
 * setting can never be published as the canonical site. Without one, every
 * page is marked noindex and robots.txt disallows everything.
 *
 * Pages are prerendered, so WEB_APP_URL must be set when `next build` runs,
 * not only when the server starts.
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
