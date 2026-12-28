import { ArrowRight, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const inputClass =
  'h-11 w-full rounded-xl border border-input bg-white px-3.5 text-sm shadow-xs transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 aria-invalid:border-destructive aria-invalid:ring-destructive/15';

interface FieldProps extends ComponentProps<'input'> {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  /** Shown inside the input's right edge, e.g. a show-password button. */
  trailing?: ReactNode;
}

/** A labelled input with an optional hint and error, linked for screen readers. */
export function Field({ id, label, hint, error, trailing, ...input }: FieldProps) {
  const described = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-900">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          className={cn(inputClass, trailing ? 'pr-11' : null)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
          {...input}
        />
        {trailing}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return children ? (
    <p
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
    >
      {children}
    </p>
  ) : null;
}

export function FormNotice({ children }: { children?: ReactNode }) {
  return children ? (
    <p
      role="status"
      className="rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-3 text-sm text-violet-950"
    >
      {children}
    </p>
  ) : null;
}

/** The gradient submit button of an account form. */
export function SubmitButton({
  pending,
  pendingLabel,
  children,
}: {
  pending: boolean;
  pendingLabel: string;
  children: ReactNode;
}) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={pending}
      className="pf-gradient pf-cta h-11 w-full rounded-xl text-[0.95rem] font-semibold text-white"
    >
      {pending ? (
        <>
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          {pendingLabel}
        </>
      ) : (
        <>
          {children}
          <ArrowRight
            aria-hidden="true"
            data-icon="inline-end"
            className="transition-transform group-hover/button:translate-x-0.5 motion-reduce:transition-none"
          />
        </>
      )}
    </Button>
  );
}

export function AuthLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <nav
      aria-label="Account"
      className="flex flex-col items-center gap-2 border-t border-border pt-5 text-center text-sm"
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-md font-medium text-brand-violet underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

export const PASSWORD_HINT =
  'At least 12 characters. A few unrelated words make a strong password that is easy to remember.';
