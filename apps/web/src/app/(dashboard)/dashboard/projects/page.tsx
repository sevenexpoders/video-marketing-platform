import {
  ArrowLeft,
  ArrowRight,
  Film,
  FolderOpen,
  Palette,
  Upload,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { EmptyState } from '@/components/app/empty-state';
import { Panel } from '@/components/app/panel';
import { FlashToast } from '@/components/app/toast';
import { PageHeader } from '@/components/layout/page-header';
import { CreateProjectDialog } from '@/components/projects/create-project-dialog';
import { ProjectCard } from '@/components/projects/project-card';
import { requireCustomerArea } from '@/lib/auth/guards';
import { STEPS } from '@/lib/marketing/content';
import { listProjects } from '@/lib/projects/api';
import { PROJECTS_PATH, projectsPageHref } from '@/lib/projects/format';
import { PRIVATE_PAGE_ROBOTS } from '@/lib/seo/metadata';

export const metadata: Metadata = { title: 'Projects', robots: PRIVATE_PAGE_ROBOTS };

/** Icons for the three steps the marketing site describes (lib/marketing/content.ts). */
const STEP_ICONS: LucideIcon[] = [Upload, Palette, Film];

const pagerLinkClass =
  'inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40';

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireCustomerArea(PROJECTS_PATH);
  const params = await searchParams;
  const cursor = typeof params.cursor === 'string' ? params.cursor : undefined;
  const page = await listProjects({ cursor });
  // An edited or outdated link: start again from the newest projects.
  if (!page) redirect(PROJECTS_PATH);

  const isFirstPage = cursor === undefined;
  const hasProjects = page.items.length > 0;

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="One project for each marketing video. Video upload arrives in a later release."
        actions={hasProjects || !isFirstPage ? <CreateProjectDialog /> : null}
      />

      {hasProjects ? (
        <section aria-labelledby="projects-heading" className="space-y-6">
          <h2 id="projects-heading" className="sr-only">
            {isFirstPage ? 'Your projects, newest first' : 'Older projects'}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
            {page.items.map((project) => (
              <li key={project.id} className="flex">
                <div className="flex-1">
                  <ProjectCard project={project} />
                </div>
              </li>
            ))}
          </ul>
          <Pager isFirstPage={isFirstPage} nextCursor={page.nextCursor} />
        </section>
      ) : isFirstPage ? (
        <div className="space-y-6 lg:space-y-8">
          <EmptyState
            headingLevel={2}
            icon={FolderOpen}
            title="No projects yet"
            description="Create a project for your first marketing video. You can name it now; uploading footage comes in a later release."
            className="bg-card"
          >
            <CreateProjectDialog label="Create your first project" />
          </EmptyState>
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
      ) : (
        <EmptyState
          headingLevel={2}
          icon={FolderOpen}
          title="No older projects"
          description="There is nothing further back in your list."
          className="bg-card"
        >
          <Link href={PROJECTS_PATH} className={pagerLinkClass}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Newest projects
          </Link>
        </EmptyState>
      )}

      {params.deleted === '1' ? <FlashToast message="Project deleted." param="deleted" /> : null}
    </>
  );
}

function Pager({ isFirstPage, nextCursor }: { isFirstPage: boolean; nextCursor: string | null }) {
  if (isFirstPage && !nextCursor) return null;
  return (
    <nav aria-label="More projects" className="flex flex-wrap items-center justify-between gap-3">
      {isFirstPage ? (
        <span />
      ) : (
        <Link href={PROJECTS_PATH} className={pagerLinkClass}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          Newest projects
        </Link>
      )}
      {nextCursor ? (
        <Link href={projectsPageHref(nextCursor)} className={pagerLinkClass}>
          Older projects
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
