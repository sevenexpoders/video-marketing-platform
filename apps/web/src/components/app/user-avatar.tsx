import { cn } from '@/lib/utils';
import { initialsFor } from './user-display';

/** Initials on the brand gradient. Decorative: the name is always shown next to it. */
export function UserAvatar({
  name,
  email,
  className,
}: {
  name: string | null;
  email: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pf-gradient inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ring-2 ring-white/15',
        className,
      )}
    >
      {initialsFor(name, email)}
    </span>
  );
}
