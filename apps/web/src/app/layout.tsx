import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google';
import { publicSiteUrl, searchIndexingEnabled } from '@/lib/seo/site-url';
import { siteConfig } from '@/lib/site-config';
import './globals.css';

// next/font downloads the fonts at build time and serves them from this
// site: visitors make no requests to Google.
const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

// No page uses the monospace font yet: don't download it on every visit.
// If something does use it, the browser still fetches it on demand.
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  preload: false,
});

/** Headlines. */
const display = Bricolage_Grotesque({
  variable: '--font-display-face',
  subsets: ['latin'],
  display: 'swap',
});

const site = publicSiteUrl();
const indexing = searchIndexingEnabled();

/**
 * Defaults for every page. metadataBase is set only from a real public
 * https address (see lib/seo/site-url.ts), never from localhost. Pages are
 * indexable by default only while search indexing is on; otherwise noindex.
 * Public pages set their own title, description, robots, canonical URL and
 * social cards through metadataFor(); private pages set noindex themselves.
 */
export const metadata: Metadata = {
  ...(site ? { metadataBase: site } : {}),
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  robots: indexing ? { index: true, follow: true } : { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#060914',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
