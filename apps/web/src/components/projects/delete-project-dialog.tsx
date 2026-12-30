'use client';

import { LoaderCircle, Trash2 } from 'lucide-react';
import { useActionState } from 'react';
import { FormError } from '@/components/auth/form-parts';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { deleteProject, type ProjectFormState } from '@/lib/projects/actions';
import { ProjectName } from './project-name';

/**
 * Asks before deleting a project for good. Cancel has the focus first, and
 * the dialog does not close on an outside click. On success the action
 * shows the project list.
 */
export function DeleteProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex items-start gap-4">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700 ring-1 ring-red-200">
            <Trash2 aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-semibold wrap-anywhere text-foreground">
                “<ProjectName name={project.name} />”
              </span>{' '}
              will be deleted permanently. This cannot be undone.
            </AlertDialogDescription>
          </div>
        </div>
        <DeleteProjectForm projectId={project.id} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteProjectForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState<ProjectFormState, FormData>(
    deleteProject.bind(null, projectId),
    {},
  );
  return (
    <form action={action} className="grid gap-5">
      <FormError>{state.error}</FormError>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <AlertDialogCancel asChild>
          <Button type="button" variant="outline" className="h-11 rounded-xl px-4">
            Keep project
          </Button>
        </AlertDialogCancel>
        <Button
          type="submit"
          disabled={pending}
          className="h-11 rounded-xl bg-red-600 px-5 font-semibold text-white hover:bg-red-700 focus-visible:ring-red-600/30"
        >
          {pending ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
              Deleting…
            </>
          ) : (
            'Delete permanently'
          )}
        </Button>
      </div>
    </form>
  );
}
