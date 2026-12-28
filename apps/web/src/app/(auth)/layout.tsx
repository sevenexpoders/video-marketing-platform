import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AuthShowcase } from '@/components/auth/auth-showcase';
import { Logo } from '@/components/brand/logo';
import { siteConfig } from '@/lib/site-config';
import '../(marketing)/marketing.css';
import './auth.css';

/**
 * Every account page: the dark brand backdrop, the form card on the right
 * and, on wide screens, the edit-suite illustration with a headline for the
 * page on the left.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pf-hero-bg relative isolate flex flex-1 flex-col overflow-hidden text-white">
      <div aria-hidden="true" className="pf-grid pointer-events-none absolute inset-0 -z-10" />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link
          href="/"
          aria-label={`${siteConfig.name} home`}
          className="rounded-md text-lg outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Logo />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md text-sm text-white/70 outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to site
        </Link>
      </header>

      <main
        id="main"
        className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 pt-4 pb-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-20"
      >
        <AuthShowcase />
        <div className="mx-auto w-full max-w-[27rem]">{children}</div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 pb-6 text-xs text-white/55 sm:px-8">
        <p>{siteConfig.name} is in early access.</p>
        <nav aria-label="Legal" className="flex gap-4">
          <Link href="/terms" className="hover:text-white">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-white">
            Privacy
          </Link>
        </nav>
      </footer>
    </div>
  );
}
