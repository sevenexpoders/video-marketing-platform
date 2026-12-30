import { ArrowLeft, FolderX } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/app/empty-state';
import { PROJECTS_PATH } from '@/lib/projects/format';

/**
 * A project that does not exist for this user. Deliberately the same for a
 * deleted project, a mistyped link and someone else's project.
 */
export default function ProjectNotFound() {
  return (
    <div className="mx-auto max-w-2xl pt-4 sm:pt-10">
      <EmptyState
        headingLevel={2}
        icon={FolderX}
        title="Project not found"
        description="This project does not exist or has been deleted. Check the link, or find the project in your list."
        className="bg-card"
      >
        <Link
          href={PROJECTS_PATH}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          All projects
        </Link>
      </EmptyState>
    </div>
  );
}
