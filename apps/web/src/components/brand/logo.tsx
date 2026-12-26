import { useId } from 'react';
import { cn } from '@/lib/utils';
import { siteConfig } from '@/lib/site-config';

/**
 * The brand mark: a frame (corner brackets) around a play shape, on the
 * signature gradient. The word next to it comes from siteConfig, so a new
 * brand name needs no change here. app/icon.svg draws the same mark.
 */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-7 shrink-0', className)}>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6a3df0" />
          <stop offset="1" stopColor="#d63a5e" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id}-g)`} />
      <path
        d="M9 13V9.5A.5.5 0 0 1 9.5 9H13M19 9h3.5a.5.5 0 0 1 .5.5V13M23 19v3.5a.5.5 0 0 1-.5.5H19M13 23H9.5a.5.5 0 0 1-.5-.5V19"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14 12.8v6.4a.5.5 0 0 0 .76.43l5.2-3.2a.5.5 0 0 0 0-.86l-5.2-3.2a.5.5 0 0 0-.76.43Z"
        fill="white"
      />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-display font-semibold tracking-tight',
        className,
      )}
    >
      <LogoMark className={markClassName} />
      <span>{siteConfig.name}</span>
    </span>
  );
}
