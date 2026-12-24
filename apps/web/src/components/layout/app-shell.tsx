import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth/actions';
import { siteConfig } from '@/lib/site-config';

export interface NavItem {
  href: string;
  label: string;
}

interface AppShellProps {
  area: string;
  nav: readonly NavItem[];
  children: ReactNode;
}

/**
 * Shared frame for the customer dashboard and the admin dashboard: a sidebar
 * on wide screens, a scrollable tab row on phones.
 */
export function AppShell({ area, nav, children }: AppShellProps) {
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="border-b md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <Link href="/" className="truncate font-semibold tracking-tight">
            {siteConfig.shortName}
          </Link>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{area}</Badge>
            <form action={signOut}>
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
        <nav
          aria-label={`${area} navigation`}
          className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible"
        >
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
