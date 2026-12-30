import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { AppError } from '@/components/app/app-error';
import { PageSkeleton } from '@/components/app/page-skeleton';
import { AppShell } from '@/components/layout/app-shell';
import { requireAdmin } from '@/lib/auth/guards';
import '../app-area.css';

/**
 * Admin area frame. The role is checked here, before any admin chrome is
 * drawn: a signed-in non-admin gets the root 404 (no "Admin" chip, no admin
 * navigation), so the area is not revealed. Each page still calls
 * requireAdmin() itself, because layouts do not re-run on client navigation,
 * and the API enforces the same rule on every admin endpoint with
 * @Roles(['ADMIN']).
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<NeutralLoading />}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  try {
    await requireAdmin();
  } catch (error) {
    // Redirects, notFound() and prerendering signals must pass through.
    unstable_rethrow(error);
    // The API could not answer, so the role is unknown: no admin chrome.
    console.error('Admin area: the session could not be checked', error);
    return (
      <NeutralFrame>
        <AppError homeHref="/dashboard" />
      </NeutralFrame>
    );
  }
  return (
    <AppShell area="admin">
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </AppShell>
  );
}

/** Shown while the role is checked. Deliberately carries no admin labels. */
function NeutralLoading() {
  return (
    <NeutralFrame>
      <PageSkeleton />
    </NeutralFrame>
  );
}

function NeutralFrame({ children }: { children: ReactNode }) {
  return (
    <div className="pf-app flex min-h-full flex-1 bg-background text-foreground">
      <main id="main" className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-10">
        {children}
      </main>
    </div>
  );
}
