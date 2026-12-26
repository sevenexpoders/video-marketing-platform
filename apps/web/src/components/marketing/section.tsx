import type { ReactNode } from 'react';
import type { FeatureStatus } from '@/lib/marketing/content';
import { cn } from '@/lib/utils';

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8', className)}>{children}</div>
  );
}

export function Section({
  id,
  className,
  children,
  labelledBy,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
  labelledBy?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn('pf-defer scroll-mt-20 py-20 sm:py-28', className)}
    >
      <Container>{children}</Container>
    </section>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-sm font-semibold tracking-wide text-brand-violet uppercase', className)}>
      {children}
    </p>
  );
}

/** A section's eyebrow, h2 and intro. `id` labels the section for screen readers. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  intro,
  align = 'left',
  className,
}: {
  id: string;
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: 'left' | 'center';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'pf-reveal mb-12 max-w-2xl space-y-4',
        align === 'center' && 'mx-auto text-center',
        className,
      )}
    >
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      <h2
        id={id}
        className="font-display text-3xl font-semibold tracking-tight text-balance text-ink-900 sm:text-4xl"
      >
        {title}
      </h2>
      {intro ? <p className="text-lg text-pretty text-slate-600">{intro}</p> : null}
    </div>
  );
}

const STATUS_LABEL: Record<FeatureStatus, string> = {
  available: 'Available now',
  planned: 'Planned',
};

/** Says plainly whether something exists today. Never omit it on a capability. */
export function StatusBadge({ status, className }: { status: FeatureStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
        status === 'available'
          ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
          : 'bg-amber-50 text-amber-900 ring-amber-200',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 rounded-full',
          status === 'available' ? 'bg-emerald-600' : 'bg-amber-600',
        )}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}
