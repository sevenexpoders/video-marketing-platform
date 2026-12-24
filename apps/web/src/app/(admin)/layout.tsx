import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { AppShell } from '@/components/layout/app-shell';

const nav = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin#users', label: 'Users' },
  { href: '/admin#jobs', label: 'Jobs' },
] as const;

/**
 * Admin area frame. Access is enforced by proxy.ts and by requireAdmin() in
 * each page. The API enforces the same rule on every admin endpoint with
 * @Roles(['ADMIN']).
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell area="Admin" nav={nav}>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>{children}</Suspense>
    </AppShell>
  );
}
