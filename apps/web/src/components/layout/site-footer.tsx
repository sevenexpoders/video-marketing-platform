import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { siteConfig } from '@/lib/site-config';
import { FOOTER_NAV } from './nav-links';

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-ink-950 text-white/70">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
        <div className="space-y-4">
          <Link
            href="/"
            aria-label={`${siteConfig.name} home`}
            className="inline-block rounded-md text-white outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <Logo className="text-lg" />
          </Link>
          <p className="max-w-xs text-sm leading-relaxed">{siteConfig.description}</p>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1 text-xs font-medium text-white/80 ring-1 ring-white/10">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-400" />
            In development: video creation is not available yet
          </p>
        </div>
        {FOOTER_NAV.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-sm font-semibold text-white">{group.title}</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded-sm outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-6 text-xs sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <p>© {siteConfig.name}. All rights reserved.</p>
          <p>No tracking scripts or advertising cookies on this site.</p>
        </div>
      </div>
    </footer>
  );
}
