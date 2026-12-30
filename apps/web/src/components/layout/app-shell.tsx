import Link from 'next/link';
import { type ReactNode, Suspense } from 'react';
import { AppNav } from '@/components/app/app-nav';
import { MobileAppNav } from '@/components/app/mobile-app-nav';
import { APP_AREAS, type AppArea } from '@/components/app/nav-items';
import { UserSlot, UserSlotSkeleton } from '@/components/app/user-slot';
import { Logo } from '@/components/brand/logo';

/**
 * Shared frame for the customer dashboard and the admin area.
 *
 * - From `lg` up: a fixed dark ink sidebar (logo, navigation, the signed-in
 *   person's menu) beside the content.
 * - Below `lg`: a dark top bar with the logo and a menu button that opens the
 *   same navigation in a panel. No sideways scrolling.
 *
 * `.pf-app` switches on the brand tokens for everything inside (app-area.css).
 * Access is not decided here: proxy.ts and each page's guard do that.
 */
export function AppShell({ area, children }: { area: AppArea; children: ReactNode }) {
  const { label, home } = APP_AREAS[area];
  const account = (
    <Suspense fallback={<UserSlotSkeleton />}>
      <UserSlot area={area} />
    </Suspense>
  );
  const brand = (
    <Link
      href={home}
      className="flex min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-violet-soft"
    >
      <Logo className="text-lg" markClassName="size-8" />
      {area === 'admin' ? (
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white/80 uppercase ring-1 ring-white/15">
          {label}
        </span>
      ) : null}
    </Link>
  );

  return (
    <div className="pf-app flex min-h-full flex-1 flex-col bg-background text-foreground lg:flex-row">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="pf-sidebar hidden text-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-white/5">
        <div className="flex h-16 items-center px-5">{brand}</div>
        <div className="flex-1 overflow-y-auto px-3 pt-4">
          <AppNav area={area} />
        </div>
        <div className="border-t border-white/10 p-3">{account}</div>
      </aside>

      <header className="pf-sidebar sticky top-0 z-40 flex h-16 items-center justify-between gap-3 px-4 text-white shadow-sm sm:px-6 lg:hidden">
        {brand}
        <MobileAppNav area={area} account={account} />
      </header>

      <main id="main" className="min-w-0 flex-1 lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
