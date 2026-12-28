import type { ReactNode } from 'react';

interface AuthCardProps {
  /** A short label above the title, with its icon. */
  eyebrow: string;
  icon: ReactNode;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}

/**
 * The form card of an account page: viewfinder brackets around it, a
 * clapperboard strip across the top, and the page's h1. Focus rings inside
 * use the brand violet.
 */
export function AuthCard({ eyebrow, icon, title, description, children }: AuthCardProps) {
  return (
    <section aria-labelledby="auth-title" className="pf-viewfinder relative">
      <div className="overflow-hidden rounded-[1.75rem] bg-white text-foreground shadow-[0_40px_80px_-30px_rgb(0_0_0/0.75)] ring-1 ring-white/10 [--ring:#6a3df0]">
        <div aria-hidden="true" className="pf-slate h-2.5" />
        <div className="space-y-6 p-6 sm:p-8">
          <header className="space-y-3">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-brand-violet ring-1 ring-violet-100 [&_svg]:size-3.5">
              {icon}
              {eyebrow}
            </p>
            <h1
              id="auth-title"
              className="font-display text-[1.75rem] leading-tight font-bold tracking-tight text-ink-900"
            >
              {title}
            </h1>
            {description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            ) : null}
          </header>
          {children}
        </div>
      </div>
    </section>
  );
}
