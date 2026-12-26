/**
 * Every public marketing page: its address, title, description and whether
 * search engines may index it. The sitemap and each page's metadata read
 * from here, so they cannot disagree.
 *
 * Placeholder pages (contact, privacy, terms) stay out of search results
 * until their real content exists.
 */
export type PublicPage = {
  path: `/${string}`;
  title: string;
  description: string;
  index: boolean;
};

export const PUBLIC_PAGES = {
  home: {
    path: '/',
    title: 'Postframe: turn raw videos into marketing content',
    description:
      'Postframe is being built to turn the clips on your phone into captioned, vertical marketing videos for Reels, TikTok and Shorts, without hours of editing. Create your account for early access.',
    index: true,
  },
  features: {
    path: '/features',
    title: 'Features',
    description:
      'What Postframe will do for your videos: silence removal, animated captions, 9:16 formatting, speaker reframing, headlines, product overlays, logo branding and music. See what is available now and what is planned.',
    index: true,
  },
  howItWorks: {
    path: '/how-it-works',
    title: 'How it works',
    description:
      'Upload a raw clip, choose a style, get a video ready for social media. How Postframe is designed to turn everyday footage into marketing videos.',
    index: true,
  },
  pricing: {
    path: '/pricing',
    title: 'Pricing',
    description:
      'Postframe pricing is not final yet. Creating an account is free, and no payment system exists yet. Plans and credits will be announced before video creation opens.',
    index: true,
  },
  about: {
    path: '/about',
    title: 'About',
    description:
      'Why Postframe exists: professional video marketing should not need an editing team. Our principles and where the product stands today.',
    index: true,
  },
  contact: {
    path: '/contact',
    title: 'Contact',
    description: 'Contact details for Postframe will be published before launch.',
    index: false,
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy',
    description: 'Draft privacy information for Postframe. The final policy is not yet in effect.',
    index: false,
  },
  terms: {
    path: '/terms',
    title: 'Terms',
    description: 'Draft terms for Postframe. The final terms of service are not yet in effect.',
    index: false,
  },
} as const satisfies Record<string, PublicPage>;

export type PublicPageKey = keyof typeof PUBLIC_PAGES;

/**
 * Never indexed and never in the sitemap. They get noindex metadata and an
 * X-Robots-Tag header (next.config.ts). None of them is blocked in robots.txt
 * on purpose: a crawler must be able to fetch a page to read its noindex, and
 * a blocked page can still be listed from links to it. robots.txt is not
 * access control either: the dashboard and admin pages are protected by
 * sign-in (proxy.ts), not by being hidden.
 */
export const PRIVATE_PATHS = [
  '/dashboard',
  '/admin',
  '/login',
  '/register',
  '/check-email',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/status',
  '/healthz',
] as const;
