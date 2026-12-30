import { Activity, ArrowRight, ListChecks, Users, type LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Panel } from '@/components/app/panel';
import { SoonBadge } from '@/components/app/soon-badge';
import { PageHeader } from '@/components/layout/page-header';
import { requireAdmin } from '@/lib/auth/guards';
import { PRIVATE_PAGE_ROBOTS } from '@/lib/seo/metadata';

export const metadata: Metadata = { title: 'Admin', robots: PRIVATE_PAGE_ROBOTS };

const PLANNED: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: Users, title: 'Users', description: 'Customer accounts and roles.' },
  { icon: ListChecks, title: 'Jobs', description: 'Video processing queue and failures.' },
];

export default async function AdminPage() {
  await requireAdmin('/admin');

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Admin overview"
        description="Platform operations. Tools appear here as their features are built."
      />
      <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
        {PLANNED.map(({ icon: Icon, title, description }) => (
          <Panel key={title}>
            <div className="flex items-start gap-4">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold">{title}</h2>
                  <SoonBadge />
                </div>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </div>
          </Panel>
        ))}

        <Panel className="md:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="pf-gradient inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-white">
              <Activity aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-display text-lg font-semibold">System status</h2>
              <p className="text-sm text-muted-foreground">
                Live checks of the API, the database and the job queue.
              </p>
            </div>
            <Link
              href="/status"
              className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-4 focus-visible:ring-ring/30 sm:self-center"
            >
              Open status page
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </Panel>
      </div>
    </>
  );
}
