import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * A friendly "nothing here yet" block: an icon in a viewfinder frame, a title,
 * a sentence and optional actions.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
  headingLevel = 3,
}: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  children?: ReactNode;
  className?: string;
  /** 2 when the block sits right under the page's h1, 3 inside a panel. */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-4 rounded-2xl border border-dashed border-primary/25 bg-accent/40 px-6 py-10 text-center sm:py-12',
        className,
      )}
    >
      <span className="pf-corners pf-corners-violet relative inline-flex size-16 items-center justify-center">
        <span className="pf-gradient inline-flex size-11 items-center justify-center rounded-xl text-white shadow-md">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </span>
      <div className="max-w-md space-y-1.5">
        <Heading className="font-display text-lg font-semibold">{title}</Heading>
        <p className="text-sm text-pretty text-muted-foreground">{description}</p>
      </div>
      {children ? <div className="flex flex-wrap justify-center gap-3">{children}</div> : null}
    </div>
  );
}
