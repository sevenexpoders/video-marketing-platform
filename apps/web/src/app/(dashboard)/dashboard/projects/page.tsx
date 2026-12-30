import { Film, FolderOpen, Palette, Upload, type LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { CreateVideoButton } from '@/components/app/create-video-button';
import { EmptyState } from '@/components/app/empty-state';
import { Panel } from '@/components/app/panel';
import { PageHeader } from '@/components/layout/page-header';
import { requireCustomerArea } from '@/lib/auth/guards';
import { STEPS } from '@/lib/marketing/content';
import { PRIVATE_PAGE_ROBOTS } from '@/lib/seo/metadata';

export const metadata: Metadata = { title: 'Projects', robots: PRIVATE_PAGE_ROBOTS };

/** Icons for the three steps the marketing site describes (lib/marketing/content.ts). */
const STEP_ICONS: LucideIcon[] = [Upload, Palette, Film];

export default async function ProjectsPage() {
  await requireCustomerArea('/dashboard/projects');

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Every video you create will live here."
        actions={<CreateVideoButton />}
      />
      <div className="space-y-6 lg:space-y-8">
        <EmptyState
          headingLevel={2}
          icon={FolderOpen}
          title="No projects yet"
          description="Video creation is not open yet. When it is, your projects, their status and finished videos appear on this page."
          className="bg-card"
        />
        <Panel title="How it will work" description="The three steps, as planned.">
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => {
              const Icon = STEP_ICONS[index] ?? Film;
              return (
                <li key={step.title} className="rounded-xl bg-muted/60 p-4">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="pf-gradient inline-flex size-9 items-center justify-center rounded-lg text-white">
                      <Icon aria-hidden="true" className="size-[18px]" />
                    </span>
                    <span className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                      Step {index + 1}
                    </span>
                  </div>
                  <h3 className="font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
                </li>
              );
            })}
          </ol>
        </Panel>
      </div>
    </>
  );
}
