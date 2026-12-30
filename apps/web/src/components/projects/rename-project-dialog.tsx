'use client';

import { LoaderCircle } from 'lucide-react';
import { useActionState, useEffect, useEffectEvent, useId } from 'react';
import { FormError } from '@/components/auth/form-parts';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { type ProjectFormState, renameProject } from '@/lib/projects/actions';
import { ProjectNameField } from './project-name-field';

/**
 * Renames a project. Controlled by its opener (a button or a menu item), which
 * also shows the confirmation: `onRenamed` gets it once the change is saved.
 */
export function RenameProjectDialog({
  project,
  open,
  onOpenChange,
  onRenamed,
}: {
  project: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the new name. */
  onRenamed: (name: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename project</DialogTitle>
          <DialogDescription>The new name shows everywhere the project appears.</DialogDescription>
        </DialogHeader>
        <RenameProjectForm
          project={project}
          onRenamed={(name) => {
            onOpenChange(false);
            onRenamed(name);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function RenameProjectForm({
  project,
  onRenamed,
}: {
  project: { id: string; name: string };
  onRenamed: (name: string) => void;
}) {
  const [state, action, pending] = useActionState<ProjectFormState, FormData>(
    renameProject.bind(null, project.id),
    {},
  );
  const id = useId();

  // Once per answer from the action, not when the parent re-renders.
  const announce = useEffectEvent((name: string) => onRenamed(name));
  useEffect(() => {
    if (state.renamedTo !== undefined) announce(state.renamedTo);
  }, [state]);

  return (
    <form action={action} className="grid gap-5" noValidate>
      <ProjectNameField
        id={`${id}-name`}
        defaultValue={state.values?.name ?? project.name}
        error={state.fieldError}
      />
      <FormError>{state.error}</FormError>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" className="h-11 rounded-xl px-4">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending} className="h-11 rounded-xl px-5 font-semibold">
          {pending ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
              Saving…
            </>
          ) : (
            'Save name'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
