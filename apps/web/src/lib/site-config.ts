/**
 * The brand in one place. "Postframe" is a provisional name: trademark and
 * domain checks are still open, so renaming must only take a change here
 * (and the logo mark in components/brand/logo.tsx).
 *
 * Internal identifiers are deliberately NOT derived from this: the `vmp`
 * cookie names, Redis prefix, package names and API identifiers stay as they
 * are when the brand changes.
 */
export const siteConfig = {
  name: 'Postframe',
  /** Used where space is tight, e.g. the dashboard header. */
  shortName: 'Postframe',
  tagline: 'Turn raw videos into marketing content',
  description:
    'Postframe is being built to turn the clips on your phone into polished, vertical marketing videos for social media, without hours of editing.',
  /**
   * The product is in development: video creation is not available yet.
   * Copy and calls to action read from this so they stay honest.
   */
  stage: 'early-access',
  cta: {
    primary: { label: 'Create your account', href: '/register' },
    secondary: { label: 'See how it works', href: '/how-it-works' },
    signIn: { label: 'Sign in', href: '/login' },
  },
  /** No public contact address exists yet. Do not invent one. */
  contactEmail: null,
} as const;
