import { Clapperboard } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * The primary action, "Create a video", while video creation does not exist:
 * it looks like the brand's main button but is marked "Coming soon" and does
 * nothing. aria-disabled (not disabled) keeps it reachable by keyboard and
 * screen readers, which also read why it is unavailable.
 */
export function CreateVideoButton({ className }: { className?: string }) {
  const hint = useId();
  return (
    <span className={cn('inline-flex flex-col items-start gap-1.5', className)}>
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={hint}
        className="pf-gradient inline-flex min-h-11 cursor-not-allowed items-center gap-2.5 rounded-xl py-2 pr-2 pl-4 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgb(106_61_240/0.6),inset_0_1px_0_rgb(255_255_255/0.2)] outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/35"
      >
        <Clapperboard aria-hidden="true" className="size-[18px]" />
        Create a video
        <span className="rounded-lg bg-white/18 px-2 py-1 text-[11px] font-semibold tracking-wide uppercase ring-1 ring-white/25">
          Coming soon
        </span>
      </button>
      <span id={hint} className="sr-only">
        Video creation is not available yet.
      </span>
    </span>
  );
}
