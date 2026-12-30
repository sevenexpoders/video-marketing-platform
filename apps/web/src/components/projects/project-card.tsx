import type { Project } from '@vmp/shared';
import { Clapperboard } from 'lucide-react';
import Link from 'next/link';
import { formatProjectDate, projectHref, wasUpdated } from '@/lib/projects/format';
import { ProjectCardMenu } from './project-actions';
import { ProjectName } from './project-name';

/**
 * One project in the list. The whole card opens the project; the ⋯ menu sits
 * above that link. The preview area says plainly that there is no video yet.
 */
export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgb(20_17_31/0.04),0_8px_24px_-12px_rgb(20_17_31/0.08)] transition-[box-shadow,border-color] focus-within:border-primary/40 hover:border-primary/30 hover:shadow-[0_1px_2px_rgb(20_17_31/0.04),0_16px_32px_-16px_rgb(106_61_240/0.25)] motion-reduce:transition-none">
      <div className="pf-app-hero relative flex aspect-[3/1] items-center justify-center text-white/80 sm:aspect-[16/7]">
        <span className="pf-corners relative inline-flex size-14 items-center justify-center">
          <Clapperboard aria-hidden="true" className="size-6" />
        </span>
        <span className="absolute bottom-3 left-4 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white/80 uppercase ring-1 ring-white/15">
          No video yet
        </span>
      </div>
      <div className="flex flex-1 items-start gap-2 p-4 sm:p-5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="font-display text-base leading-snug font-semibold wrap-anywhere">
            <Link
              href={projectHref(project.id)}
              className="rounded-md outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              <ProjectName name={project.name} />
            </Link>
          </h3>
          <p className="flex flex-col text-xs text-muted-foreground">
            <span>
              Created{' '}
              <time dateTime={project.createdAt}>{formatProjectDate(project.createdAt)}</time>
            </span>
            {wasUpdated(project) ? (
              <span>
                Updated{' '}
                <time dateTime={project.updatedAt}>{formatProjectDate(project.updatedAt)}</time>
              </span>
            ) : null}
          </p>
        </div>
        {/* Above the card-wide link, so the menu gets its own clicks. */}
        <div className="relative z-10 -mt-1 -mr-1">
          <ProjectCardMenu project={{ id: project.id, name: project.name }} />
        </div>
      </div>
    </article>
  );
}
