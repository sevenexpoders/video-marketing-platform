import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { siteConfig } from '@/lib/site-config';
import { MobileNav } from './mobile-nav';
import { MAIN_NAV } from './nav-links';
import { NavLink } from './nav-link';

/** Sticky dark glass header of the marketing pages. Below `md` the links move into MobileNav. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink-950/95 text-white backdrop-blur-xl">
      <a
        href="#main"
        className="sr-only rounded-md bg-white px-3 py-2 text-ink-900 focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label={`${siteConfig.name} home`}
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Logo className="text-lg" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {MAIN_NAV.map((link) => (
            <NavLink
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-white/75 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 aria-[current=page]:text-white"
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link
            href={siteConfig.cta.signIn.href}
            className="rounded-lg px-3 py-2 text-sm font-medium text-white/85 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
          >
            {siteConfig.cta.signIn.label}
          </Link>
          <Link
            href={siteConfig.cta.primary.href}
            className="pf-gradient pf-cta inline-flex h-10 items-center rounded-lg px-4 text-sm font-semibold text-white outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/40"
          >
            {siteConfig.cta.primary.label}
          </Link>
        </div>
        <MobileNav />
      </div>
    </header>
  );
}
