'use client';

import { ExternalLink, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { Toast } from '@/components/app/toast';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { projectHref } from '@/lib/projects/format';
import { DeleteProjectDialog } from './delete-project-dialog';
import { ProjectName } from './project-name';
import { RenameProjectDialog } from './rename-project-dialog';

interface ProjectRef {
  id: string;
  name: string;
}

/** The rename and delete dialogs of one project, opened by whoever renders them. */
function useProjectDialogs(project: ProjectRef) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<ReactNode>(null);
  const dialogs = (
    <>
      <RenameProjectDialog
        project={project}
        open={renaming}
        onOpenChange={setRenaming}
        onRenamed={(name) =>
          setNotice(
            <>
              Renamed to “<ProjectName name={name} />
              ”.
            </>,
          )
        }
      />
      <DeleteProjectDialog project={project} open={deleting} onOpenChange={setDeleting} />
      <Toast message={notice} onClose={() => setNotice(null)} />
    </>
  );
  return { rename: () => setRenaming(true), remove: () => setDeleting(true), dialogs };
}

/** The ⋯ menu of a project card: open, rename, delete. */
export function ProjectCardMenu({ project }: { project: ProjectRef }) {
  const { rename, remove, dialogs } = useProjectDialogs(project);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-lg text-muted-foreground hover:text-foreground"
            aria-label={`Actions for ${project.name}`}
          >
            <MoreHorizontal aria-hidden="true" className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem asChild>
            <Link href={projectHref(project.id)}>
              <ExternalLink aria-hidden="true" />
              Open
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={rename}>
            <Pencil aria-hidden="true" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={remove}
            className="text-red-700 focus:bg-red-50 focus:text-red-800 [&_svg]:text-red-600"
          >
            <Trash2 aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {dialogs}
    </>
  );
}

/** Rename and Delete buttons for the project page's header. */
export function ProjectPageActions({ project }: { project: ProjectRef }) {
  const { rename, remove, dialogs } = useProjectDialogs(project);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={rename} className="h-11 rounded-xl px-4">
        <Pencil aria-hidden="true" />
        Rename
      </Button>
      <Button
        variant="outline"
        onClick={remove}
        className="h-11 rounded-xl border-red-200 px-4 text-red-700 hover:bg-red-50 hover:text-red-800"
      >
        <Trash2 aria-hidden="true" />
        Delete
      </Button>
      {dialogs}
    </div>
  );
}
