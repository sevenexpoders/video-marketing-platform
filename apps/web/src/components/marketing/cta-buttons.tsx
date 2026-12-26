import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { siteConfig } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const base =
  'inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-[0.95rem] font-semibold outline-none focus-visible:ring-4';

export function PrimaryCta({ className, label }: { className?: string; label?: string }) {
  const { href, label: defaultLabel } = siteConfig.cta.primary;
  return (
    <Link
      href={href}
      className={cn(
        base,
        'pf-gradient pf-cta text-white focus-visible:ring-brand-violet/40',
        className,
      )}
    >
      {label ?? defaultLabel}
      <ArrowRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

/** `tone` is the background it sits on. */
export function SecondaryCta({
  className,
  tone = 'dark',
  href = siteConfig.cta.secondary.href,
  label = siteConfig.cta.secondary.label,
}: {
  className?: string;
  tone?: 'dark' | 'light';
  href?: string;
  label?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        base,
        'transition-colors',
        tone === 'dark'
          ? 'bg-white/8 text-white ring-1 ring-white/20 hover:bg-white/14 focus-visible:ring-white/40'
          : 'bg-white text-ink-900 ring-1 ring-slate-300 hover:bg-slate-50 focus-visible:ring-brand-violet/30',
        className,
      )}
    >
      {label}
    </Link>
  );
}
