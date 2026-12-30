'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { cn } from '@/lib/utils';
import { APP_AREAS, type AppArea, isNavItemActive } from './nav-items';

/**
 * The area's navigation, on the dark sidebar. The current page is marked
 * (aria-current and a gradient bar). Sections that do not exist yet are plain
 * text with a "Soon" chip: not links, not focusable, nothing to click.
 */
export function AppNav(props: { area: AppArea; onNavigate?: () => void }) {
  // The current address is unknown while a route with a dynamic segment (a
  // project id) is prerendered: until it is, the same list shows with nothing
  // marked as current.
  return (
    <Suspense fallback={<AppNavList {...props} pathname={null} />}>
      <CurrentAppNav {...props} />
    </Suspense>
  );
}

function CurrentAppNav(props: { area: AppArea; onNavigate?: () => void }) {
  return <AppNavList {...props} pathname={usePathname()} />;
}

function AppNavList({
  area,
  onNavigate,
  pathname,
}: {
  area: AppArea;
  onNavigate?: () => void;
  pathname: string | null;
}) {
  const { label, nav } = APP_AREAS[area];

  return (
    <nav aria-label={`${label} navigation`}>
      <ul className="flex flex-col gap-1">
        {nav.map((item) => {
          const Icon = item.icon;
          if (!item.href) {
            return (
              <li key={item.label}>
                <span
                  aria-disabled="true"
                  className="flex min-h-11 cursor-default items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/40 select-none"
                >
                  <Icon aria-hidden="true" className="size-[18px] shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  <span className="rounded-full bg-white/8 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white/55 uppercase ring-1 ring-white/10">
                    Soon
                  </span>
                </span>
              </li>
            );
          }
          const active = pathname !== null && isNavItemActive(item, pathname);
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-violet-soft',
                  active
                    ? 'bg-white/10 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]'
                    : 'text-white/70 hover:bg-white/6 hover:text-white',
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="pf-gradient absolute inset-y-2 left-0 w-[3px] rounded-full"
                  />
                ) : null}
                <Icon
                  aria-hidden="true"
                  className={cn('size-[18px] shrink-0', active ? 'text-brand-violet-soft' : '')}
                />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
