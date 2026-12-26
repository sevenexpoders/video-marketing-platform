import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { PlaceholderCard } from '@/components/layout/placeholder-card';
import { requireCustomerArea } from '@/lib/auth/guards';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false, follow: false } };

export default async function DashboardPage() {
  await requireCustomerArea('/dashboard');

  return (
    <>
      <PageHeader title="Overview" description="Your videos, brand assets and credits." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div id="projects" className="scroll-mt-4">
          <PlaceholderCard title="Projects" description="Upload footage and create videos." />
        </div>
        <div id="brand-kit" className="scroll-mt-4">
          <PlaceholderCard title="Brand kit" description="Logos, colours and product images." />
        </div>
        <div id="credits" className="scroll-mt-4">
          <PlaceholderCard title="Credits" description="Your balance and purchase history." />
        </div>
      </div>
    </>
  );
}
