import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { metadataFor } from './metadata';
import { PRIVATE_PATHS, PUBLIC_PAGES } from './pages';
import { publicSiteUrl } from './site-url';
import { homeStructuredData, serializeJsonLd } from './structured-data';

const PROD = { NODE_ENV: 'production', WEB_APP_URL: 'https://postframe.example' };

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
    const metadata = metadataFor('features', PROD);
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

  it('emits no URLs and noindex without a public address', () => {
    for (const env of [{ NODE_ENV: 'development' }, { NODE_ENV: 'production' }]) {
      const metadata = metadataFor('home', env);
      expect(metadata.alternates).toBeUndefined();
      expect(metadata.openGraph).toBeUndefined();
      expect(metadata.twitter).toBeUndefined();
      expect(metadata.robots).toMatchObject({ index: false });
      expect(JSON.stringify(metadata)).not.toMatch(/localhost|127\.0\.0\.1/);
    }
  });

  it('keeps placeholder pages out of search results', () => {
    for (const key of ['contact', 'privacy', 'terms'] as const) {
      expect(metadataFor(key, PROD).robots).toMatchObject({ index: false });
      expect(metadataFor(key, PROD).alternates).toBeUndefined();
    }
  });
});

describe('sitemap and robots', () => {
  it('lists only indexable public pages, with the public address', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('WEB_APP_URL', PROD.WEB_APP_URL);
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([
      'https://postframe.example/',
      'https://postframe.example/features',
      'https://postframe.example/how-it-works',
      'https://postframe.example/pricing',
      'https://postframe.example/about',
    ]);
    for (const path of [...PRIVATE_PATHS, '/contact', '/privacy', '/terms']) {
      expect(urls).not.toContain(`https://postframe.example${path}`);
    }
    expect(sitemap().every((entry) => entry.lastModified === undefined)).toBe(true);

    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/' },
      sitemap: 'https://postframe.example/sitemap.xml',
    });
  });

  it('closes the whole site without a public address', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('WEB_APP_URL', 'http://localhost:3000');
    expect(sitemap()).toEqual([]);
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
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
  });

  it('cannot break out of its script tag', () => {
    const out = serializeJsonLd({ name: '</script><script>alert(1)</script>&' });
    expect(out).not.toMatch(/[<>&]/);
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>&' });
  });
});
