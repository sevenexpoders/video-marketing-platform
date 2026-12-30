import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The app's card: white, rounded, a hairline border and a soft shadow, with
 * an optional heading row (title, description, and something on the right).
 */
export function Panel({
  title,
  description,
  aside,
  children,
  className,
  headingLevel = 2,
}: {
  title?: string;
  description?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section
      className={cn(
        'rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-[0_1px_2px_rgb(20_17_31/0.04),0_8px_24px_-12px_rgb(20_17_31/0.08)] sm:p-6',
        className,
      )}
    >
      {title ? (
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <Heading className="font-display text-base font-semibold sm:text-lg">{title}</Heading>
            {description ? (
              <p className="text-sm text-pretty text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}
