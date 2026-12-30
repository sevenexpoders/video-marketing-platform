import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/app/page-skeleton';
import { AppShell } from '@/components/layout/app-shell';
import '../app-area.css';

/**
 * Customer area frame. Access is enforced by proxy.ts (anonymous visitors)
 * and by requireCustomerArea() in each page (session and role).
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell area="customer">
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </AppShell>
  );
}
