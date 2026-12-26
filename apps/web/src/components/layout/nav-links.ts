import { PUBLIC_PAGES } from '@/lib/seo/pages';

/** Main navigation of the marketing site. */
export const MAIN_NAV = [
  { href: PUBLIC_PAGES.features.path, label: 'Features' },
  { href: PUBLIC_PAGES.howItWorks.path, label: 'How it works' },
  { href: PUBLIC_PAGES.pricing.path, label: 'Pricing' },
  { href: PUBLIC_PAGES.about.path, label: 'About' },
] as const;

export const FOOTER_NAV = [
  {
    title: 'Product',
    links: [
      { href: PUBLIC_PAGES.features.path, label: 'Features' },
      { href: PUBLIC_PAGES.howItWorks.path, label: 'How it works' },
      { href: PUBLIC_PAGES.pricing.path, label: 'Pricing' },
      { href: '/register', label: 'Create account' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: PUBLIC_PAGES.about.path, label: 'About' },
      { href: PUBLIC_PAGES.contact.path, label: 'Contact' },
      { href: '/status', label: 'System status' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: PUBLIC_PAGES.privacy.path, label: 'Privacy Policy' },
      { href: PUBLIC_PAGES.terms.path, label: 'Terms of Service' },
    ],
  },
] as const;
