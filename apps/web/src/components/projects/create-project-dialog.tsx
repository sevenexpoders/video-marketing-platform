'use client';

import { LoaderCircle, Plus } from 'lucide-react';
import { useActionState, useId, useState } from 'react';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { createProject, type ProjectFormState } from '@/lib/projects/actions';
import { cn } from '@/lib/utils';
import { ProjectNameField } from './project-name-field';

/** The brand's primary button look, shared by every "create" trigger. */
export const primaryActionClass =
  'pf-gradient pf-cta inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgb(106_61_240/0.6),inset_0_1px_0_rgb(255_255_255/0.2)] outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/35';

/**
 * "New project": asks for a name, creates the project and opens it. The form
 * lives inside the dialog, so each opening starts clean.
 */
export function CreateProjectDialog({
  label = 'New project',
  className,
}: {
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={cn(primaryActionClass, className)}>
        <Plus aria-hidden="true" className="size-[18px]" />
        {label}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a project</DialogTitle>
          <DialogDescription>
            A project holds one marketing video. Give it a name you will recognise.
          </DialogDescription>
        </DialogHeader>
        <CreateProjectForm />
      </DialogContent>
    </Dialog>
  );
}

function CreateProjectForm() {
  const [state, action, pending] = useActionState<ProjectFormState, FormData>(createProject, {});
  const id = useId();
  return (
    <form action={action} className="grid gap-5" noValidate>
      <ProjectNameField
        id={`${id}-name`}
        defaultValue={state.values?.name}
        error={state.fieldError}
      />
      <FormError>{state.error}</FormError>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" className="h-11 rounded-xl px-4">
            Cancel
          </Button>
        </DialogClose>
        <Button
          type="submit"
          disabled={pending}
          className="pf-gradient h-11 rounded-xl px-5 font-semibold text-white"
        >
          {pending ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
              Creating…
            </>
          ) : (
            'Create project'
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}
