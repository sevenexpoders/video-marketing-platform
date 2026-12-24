import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { AppShell } from '@/components/layout/app-shell';

const nav = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard#projects', label: 'Projects' },
  { href: '/dashboard#brand-kit', label: 'Brand kit' },
  { href: '/dashboard#credits', label: 'Credits' },
] as const;

/**
 * Customer area frame. Access is enforced by proxy.ts (anonymous visitors)
 * and by requireCustomerArea() in each page (session and role).
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell area="Dashboard" nav={nav}>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>{children}</Suspense>
    </AppShell>
  );
}
