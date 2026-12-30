import { cn } from '@/lib/utils';

/** Marks something that does not exist yet. On light backgrounds; `tone="dark"` on navy. */
export function SoonBadge({
  children = 'Coming soon',
  tone = 'light',
  className,
}: {
  children?: string;
  tone?: 'light' | 'dark';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold tracking-wide whitespace-nowrap uppercase',
        tone === 'light'
          ? 'bg-accent text-accent-foreground ring-1 ring-primary/15'
          : 'bg-white/12 text-white ring-1 ring-white/20',
        className,
      )}
    >
      {children}
    </span>
  );
}
