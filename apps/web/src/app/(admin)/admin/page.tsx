import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { PlaceholderCard } from '@/components/layout/placeholder-card';
import { requireAdmin } from '@/lib/auth/guards';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminPage() {
  await requireAdmin('/admin');

  return (
    <>
      <PageHeader title="Admin overview" description="Platform operations." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div id="users" className="scroll-mt-4">
          <PlaceholderCard title="Users" description="Customer accounts and roles." />
        </div>
        <div id="jobs" className="scroll-mt-4">
          <PlaceholderCard title="Jobs" description="Video processing queue and failures." />
        </div>
      </div>
    </>
  );
}
