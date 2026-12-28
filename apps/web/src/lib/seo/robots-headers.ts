import { PRIVATE_PATHS } from './pages';

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

/** Private pages: never indexed, and their links are not followed. */
export const PRIVATE_ROBOTS_TAG = 'noindex, nofollow';
/** Every other response while search indexing is off. Links may still be followed. */
export const SITE_CLOSED_ROBOTS_TAG = 'noindex';

/**
 * X-Robots-Tag rules for next.config.ts headers(). When several rules set the
 * same header on a path, Next.js uses the last one, so the site-wide rule
 * comes first and the private-path rules after it: a private page always gets
 * the stricter "noindex, nofollow", whether indexing is on or off.
 *
 * The header also covers what has no robots meta tag (images, /og-image,
 * /icon.svg, robots.txt itself), and crawlers that skip the page's own tag.
 */
export function robotsHeaderRules(indexingEnabled: boolean): HeaderRule[] {
  return [
    ...(indexingEnabled
      ? []
      : [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: SITE_CLOSED_ROBOTS_TAG }] }]),
    ...PRIVATE_PATHS.flatMap((path) => [path, `${path}/:rest*`]).map((source) => ({
      source,
      headers: [{ key: 'X-Robots-Tag', value: PRIVATE_ROBOTS_TAG }],
    })),
  ];
}
