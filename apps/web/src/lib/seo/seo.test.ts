import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountPageMetadata } from '@/app/(auth)/account-page-metadata';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { ACCOUNT_PAGES } from '@/lib/security-headers';
import { metadataFor } from './metadata';
import { PRIVATE_PATHS, PUBLIC_PAGES, type PublicPageKey } from './pages';
import { PRIVATE_ROBOTS_TAG, robotsHeaderRules, SITE_CLOSED_ROBOTS_TAG } from './robots-headers';
import { publicSiteUrl, searchIndexing, searchIndexingEnabled } from './site-url';
import { homeStructuredData, serializeJsonLd } from './structured-data';

/** A public address, indexing not asked for: the preview site as it is today. */
const PROD = { NODE_ENV: 'production', WEB_APP_URL: 'https://postframe.example' };
/** A public address with indexing deliberately switched on: the launched site. */
const INDEXED = { ...PROD, ENABLE_SEARCH_INDEXING: 'true' };
const INDEXABLE_KEYS = (Object.keys(PUBLIC_PAGES) as PublicPageKey[]).filter(
  (key) => PUBLIC_PAGES[key].index,
);
const INDEXABLE_URLS = [
  'https://postframe.example/',
  'https://postframe.example/features',
  'https://postframe.example/how-it-works',
  'https://postframe.example/pricing',
  'https://postframe.example/about',
];

/** robots() and sitemap() read process.env, as they do during `next build`. */
function stubEnv(env: Record<string, string | undefined>) {
  for (const name of ['NODE_ENV', 'WEB_APP_URL', 'ENABLE_SEARCH_INDEXING', 'VERCEL_ENV']) {
    vi.stubEnv(name, env[name]);
  }
}

afterEach(() => vi.unstubAllEnvs());

describe('publicSiteUrl', () => {
  it('accepts only a real https address in production', () => {
    expect(publicSiteUrl(PROD)?.href).toBe('https://postframe.example/');
    expect(
      publicSiteUrl({ ...PROD, WEB_APP_URL: 'https://postframe.example/some/path?x=1' })?.href,
    ).toBe('https://postframe.example/');
  });

  it('never returns localhost, a private name, plain http, or anything outside production', () => {
    for (const WEB_APP_URL of [
      'http://localhost:3000',
      'https://localhost',
      'https://127.0.0.1',
      'https://[::1]',
      'https://0.0.0.0',
      'https://app.localhost',
      'https://box.local',
      'https://api.internal',
      'https://user.invalid',
      'https://site.test',
      'http://postframe.example',
      'not a url',
      '',
    ]) {
      expect(publicSiteUrl({ NODE_ENV: 'production', WEB_APP_URL }), WEB_APP_URL).toBeNull();
    }
    expect(publicSiteUrl({ NODE_ENV: 'production' })).toBeNull();
    expect(publicSiteUrl({ ...PROD, NODE_ENV: 'development' })).toBeNull();
    expect(publicSiteUrl({ ...PROD, NODE_ENV: 'test' })).toBeNull();
  });
});

describe('searchIndexing', () => {
  it('is on only with a production build, exactly "true" and a public https address', () => {
    expect(searchIndexing(INDEXED)).toEqual({ enabled: true });
    expect(searchIndexingEnabled({ ...INDEXED, VERCEL_ENV: 'production' })).toBe(true);
  });

  it('is off, quietly, when the variable is missing or "false"', () => {
    for (const env of [PROD, { ...PROD, ENABLE_SEARCH_INDEXING: 'false' }]) {
      expect(searchIndexing(env)).toMatchObject({ enabled: false, warn: false });
    }
  });

  it('is off, with a warning that never repeats the value, for anything but "true" or "false"', () => {
    const reasons = new Set<string>();
    for (const value of [
      '1',
      'TRUE',
      'True',
      'yes',
      'on',
      ' true',
      'true ',
      '',
      'sk-looks-like-a-pasted-secret-7f3a9c',
    ]) {
      const result = searchIndexing({ ...PROD, ENABLE_SEARCH_INDEXING: value });
      expect(result, JSON.stringify(value)).toMatchObject({ enabled: false, warn: true });
      if (!result.enabled) reasons.add(result.reason);
    }
    // One fixed message, whatever was supplied: the value itself is never echoed.
    expect(reasons.size).toBe(1);
    expect([...reasons][0]).not.toContain('7f3a9c');
  });

  it('stays off outside production builds', () => {
    for (const NODE_ENV of ['development', 'test', undefined]) {
      expect(searchIndexingEnabled({ ...INDEXED, NODE_ENV }), String(NODE_ENV)).toBe(false);
    }
  });

  it('can never open a Vercel preview or development deployment', () => {
    for (const VERCEL_ENV of ['preview', 'development', '', 'Production', 'staging']) {
      expect(searchIndexingEnabled({ ...INDEXED, VERCEL_ENV }), VERCEL_ENV).toBe(false);
    }
  });

  it('needs a public https address, and warns when "true" comes without one', () => {
    for (const WEB_APP_URL of [undefined, 'http://postframe.example', 'https://localhost', 'x']) {
      expect(searchIndexing({ ...INDEXED, WEB_APP_URL }), String(WEB_APP_URL)).toMatchObject({
        enabled: false,
        warn: true,
      });
    }
  });
});

describe('metadataFor', () => {
  it('gives every public page its own title and description', () => {
    const titles = Object.values(PUBLIC_PAGES).map((page) => page.title);
    const descriptions = Object.values(PUBLIC_PAGES).map((page) => page.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const page of Object.values(PUBLIC_PAGES)) {
      expect(page.description.length, page.path).toBeGreaterThan(50);
      expect(page.description.length, page.path).toBeLessThanOrEqual(220);
    }
  });

  it('adds canonical, Open Graph and X cards with a public address', () => {
    const metadata = metadataFor('features', INDEXED);
    expect(metadata.alternates?.canonical).toBe('/features');
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.openGraph).toMatchObject({
      url: '/features',
      siteName: 'Postframe',
      type: 'website',
    });
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' });
    expect(metadataFor('home', PROD).title).toEqual({ absolute: PUBLIC_PAGES.home.title });
  });

  it('gives the same canonical and social URLs whether indexing is on or off', () => {
    for (const key of Object.keys(PUBLIC_PAGES) as PublicPageKey[]) {
      const off = metadataFor(key, PROD);
      const on = metadataFor(key, INDEXED);
      expect({ ...off, robots: undefined }, key).toEqual({ ...on, robots: undefined });
    }
    const home = metadataFor('home', PROD);
    expect(home.alternates?.canonical).toBe('/');
    expect(home.openGraph).toMatchObject({ url: '/' });
  });

  it('marks every public page noindex while indexing is off, and keeps links followed', () => {
    for (const env of [PROD, { ...PROD, ENABLE_SEARCH_INDEXING: 'false' }]) {
      for (const key of Object.keys(PUBLIC_PAGES) as PublicPageKey[]) {
        expect(metadataFor(key, env).robots, key).toEqual({ index: false, follow: true });
      }
    }
  });

  it('marks exactly the indexable pages index while indexing is on', () => {
    for (const key of Object.keys(PUBLIC_PAGES) as PublicPageKey[]) {
      expect(metadataFor(key, INDEXED).robots, key).toEqual({
        index: PUBLIC_PAGES[key].index,
        follow: true,
      });
    }
    expect(INDEXABLE_KEYS).toEqual(['home', 'features', 'howItWorks', 'pricing', 'about']);
  });

  it('keeps a Vercel preview noindex even with indexing switched on', () => {
    const preview = { ...INDEXED, VERCEL_ENV: 'preview' };
    for (const key of INDEXABLE_KEYS) {
      expect(metadataFor(key, preview).robots, key).toMatchObject({ index: false });
    }
  });

  it('emits no URLs and noindex without a public address', () => {
    for (const env of [
      { NODE_ENV: 'development' },
      { NODE_ENV: 'production' },
      { NODE_ENV: 'production', ENABLE_SEARCH_INDEXING: 'true' },
      {
        NODE_ENV: 'development',
        WEB_APP_URL: 'http://localhost:3000',
        ENABLE_SEARCH_INDEXING: 'true',
      },
    ]) {
      const metadata = metadataFor('home', env);
      expect(metadata.alternates).toBeUndefined();
      expect(metadata.openGraph).toBeUndefined();
      expect(metadata.twitter).toBeUndefined();
      expect(metadata.robots).toMatchObject({ index: false });
      expect(JSON.stringify(metadata)).not.toMatch(/localhost|127\.0\.0\.1/);
    }
  });

  it('keeps placeholder pages out of search results, without a canonical URL', () => {
    for (const env of [PROD, INDEXED]) {
      for (const key of ['contact', 'privacy', 'terms'] as const) {
        expect(metadataFor(key, env).robots).toMatchObject({ index: false });
        expect(metadataFor(key, env).alternates).toBeUndefined();
      }
    }
  });
});

describe('private pages', () => {
  it('are always noindex, nofollow in their own metadata', () => {
    for (const title of ['Sign in', 'Create an account', 'Choose a new password']) {
      expect(accountPageMetadata(title).robots).toEqual({ index: false, follow: false });
    }
  });

  it('get "noindex, nofollow" headers with indexing on or off, on every sub-path too', () => {
    for (const enabled of [true, false]) {
      const rules = robotsHeaderRules(enabled);
      for (const path of PRIVATE_PATHS) {
        for (const source of [path, `${path}/:rest*`]) {
          const matching = rules.filter((rule) => rule.source === source);
          expect(matching, source).toHaveLength(1);
          expect(matching[0]!.headers).toEqual([
            { key: 'X-Robots-Tag', value: PRIVATE_ROBOTS_TAG },
          ]);
        }
      }
    }
    expect(PRIVATE_ROBOTS_TAG).toBe('noindex, nofollow');
  });

  it('cover every account page, the dashboard, admin and status', () => {
    for (const path of [...ACCOUNT_PAGES, '/dashboard', '/admin', '/status']) {
      expect(PRIVATE_PATHS, path).toContain(path);
    }
  });

  it('keep the stricter header: the site-wide rule comes before them, never after', () => {
    // Next.js applies the last matching rule for a header.
    const rules = robotsHeaderRules(false);
    const siteWide = rules.findIndex((rule) => rule.source === '/:path*');
    expect(siteWide).toBe(0);
    expect(rules[0]!.headers).toEqual([{ key: 'X-Robots-Tag', value: SITE_CLOSED_ROBOTS_TAG }]);
    expect(rules.slice(1).every((rule) => rule.headers[0]!.value === PRIVATE_ROBOTS_TAG)).toBe(
      true,
    );
  });

  it('are the only header rules while indexing is on', () => {
    const rules = robotsHeaderRules(true);
    expect(rules.some((rule) => rule.source === '/:path*')).toBe(false);
    expect(rules).toHaveLength(PRIVATE_PATHS.length * 2);
  });
});

describe('sitemap and robots', () => {
  it('list only indexable public pages, with the public address, while indexing is on', () => {
    stubEnv(INDEXED);
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual(INDEXABLE_URLS);
    for (const path of [...PRIVATE_PATHS, '/contact', '/privacy', '/terms']) {
      expect(urls).not.toContain(`https://postframe.example${path}`);
    }
    expect(sitemap().every((entry) => entry.lastModified === undefined)).toBe(true);

    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/' },
      sitemap: 'https://postframe.example/sitemap.xml',
    });
  });

  it('allow crawling but have an empty sitemap and name none while indexing is off', () => {
    for (const env of [
      PROD,
      { ...PROD, ENABLE_SEARCH_INDEXING: 'false' },
      { ...PROD, ENABLE_SEARCH_INDEXING: 'TRUE' },
      { ...INDEXED, VERCEL_ENV: 'preview' },
      { ...INDEXED, WEB_APP_URL: 'http://localhost:3000' },
      { NODE_ENV: 'production' },
      { ...INDEXED, NODE_ENV: 'development' },
    ]) {
      stubEnv(env);
      expect(sitemap(), JSON.stringify(env)).toEqual([]);
      expect(robots(), JSON.stringify(env)).toEqual({ rules: { userAgent: '*', allow: '/' } });
    }
  });

  it("never block anything, so crawlers can read each page's noindex", () => {
    for (const env of [PROD, INDEXED, { NODE_ENV: 'development' }]) {
      stubEnv(env);
      const rules = robots().rules;
      expect(JSON.stringify(rules)).not.toMatch(/disallow/i);
      for (const path of PRIVATE_PATHS) expect(JSON.stringify(robots())).not.toContain(path);
    }
  });

  it('agree: robots.txt names the sitemap exactly when the sitemap has entries', () => {
    for (const env of [
      PROD,
      INDEXED,
      { ...INDEXED, VERCEL_ENV: 'preview' },
      { NODE_ENV: 'test' },
    ]) {
      stubEnv(env);
      expect(robots().sitemap !== undefined, JSON.stringify(env)).toBe(sitemap().length > 0);
    }
  });
});

describe('structured data', () => {
  it('describes the organization and website only, with no invented claims', () => {
    const data = homeStructuredData(PROD);
    expect(data.map((item) => (item as { '@type': string })['@type'])).toEqual([
      'Organization',
      'WebSite',
    ]);
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/aggregateRating|review|offers|price|SoftwareApplication|FAQPage/i);
    expect(json).toContain('https://postframe.example/');
    expect(homeStructuredData({ NODE_ENV: 'development' })).toEqual([]);
    // Follows the address, not indexing: the same with indexing on.
    expect(homeStructuredData(INDEXED)).toEqual(data);
  });

  it('cannot break out of its script tag', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>&' });
    expect(out).not.toMatch(/[<>&]/);
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>&' });
  });
});
