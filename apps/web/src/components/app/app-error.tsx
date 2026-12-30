'use client';

import { RotateCcw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';

/**
 * Shown inside the app frame when a page cannot be rendered, usually because
 * the API cannot be reached (an outage is not a sign-out, so the session is
 * kept). Says nothing about the cause: details stay in the server logs.
 * Without `reset` (outside an error boundary), "Try again" reloads the page.
 */
export function AppError({ reset, homeHref }: { reset?: () => void; homeHref: string }) {
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-lg flex-col items-center gap-5 rounded-3xl border border-border bg-card px-6 py-12 text-center shadow-[0_8px_24px_-12px_rgb(20_17_31/0.12)]"
    >
      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
        <TriangleAlert aria-hidden="true" className="size-6" />
      </span>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          This page could not be loaded
        </h1>
        <p className="text-pretty text-muted-foreground">
          Something went wrong on our side. You are still signed in. Please try again in a moment.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset ?? (() => window.location.reload())}
          className="pf-gradient inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white outline-none focus-visible:ring-4 focus-visible:ring-brand-violet/35"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Try again
        </button>
        <Link
          href={homeHref}
          className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-5 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring/30"
        >
          Go to overview
        </Link>
      </div>
    </div>
  );
}
