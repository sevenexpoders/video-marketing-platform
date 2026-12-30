import { ChevronLeft, Clapperboard } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EmptyState } from '@/components/app/empty-state';
import { Panel } from '@/components/app/panel';
import { SoonBadge } from '@/components/app/soon-badge';
import { FlashToast } from '@/components/app/toast';
import { PageHeader } from '@/components/layout/page-header';
import { ProjectPageActions } from '@/components/projects/project-actions';
import { ProjectName } from '@/components/projects/project-name';
import { requireCustomerArea } from '@/lib/auth/guards';
import { getProject } from '@/lib/projects/api';
import {
  formatProjectDate,
  formatProjectDateTime,
  PROJECTS_PATH,
  projectHref,
} from '@/lib/projects/format';
import { PRIVATE_PAGE_ROBOTS } from '@/lib/seo/metadata';

export const metadata: Metadata = { title: 'Project', robots: PRIVATE_PAGE_ROBOTS };

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await params;
  await requireCustomerArea(projectHref(projectId));
  // Missing, deleted, someone else's or a malformed id: all the same 404.
  const project = await getProject(projectId);
  if (!project) notFound();
  const { created } = await searchParams;

  return (
    <>
      <Link
        href={PROJECTS_PATH}
        className="-ml-1 mb-4 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        All projects
      </Link>
      <PageHeader
        eyebrow="Project"
        title={<ProjectName name={project.name} />}
        description={
          <>
            Created <time dateTime={project.createdAt}>{formatProjectDate(project.createdAt)}</time>
          </>
        }
        actions={<ProjectPageActions project={{ id: project.id, name: project.name }} />}
      />

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        <Panel
          title="Video"
          description="Footage and the finished video will appear here."
          aside={<SoonBadge />}
          className="lg:col-span-2"
        >
          <EmptyState
            icon={Clapperboard}
            title="Video upload is coming soon"
            description="Uploading your footage and choosing a style arrive in a later release. Your project is saved and ready for it."
          />
        </Panel>

        <Panel title="Details">
          <dl className="divide-y divide-border text-sm">
            <div className="space-y-0.5 pb-3">
              <dt className="text-muted-foreground">Name</dt>
              <dd className="font-medium wrap-anywhere">
                <ProjectName name={project.name} />
              </dd>
            </div>
            <div className="space-y-0.5 py-3">
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium">
                <time dateTime={project.createdAt}>{formatProjectDateTime(project.createdAt)}</time>
              </dd>
            </div>
            <div className="space-y-0.5 pt-3">
              <dt className="text-muted-foreground">Last updated</dt>
              <dd className="font-medium">
                <time dateTime={project.updatedAt}>{formatProjectDateTime(project.updatedAt)}</time>
              </dd>
            </div>
          </dl>
        </Panel>
      </div>

      {created === '1' ? <FlashToast message="Project created." param="created" /> : null}
    </>
  );
}
