'use client';

import { CheckCircle2, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

const SHOWN_FOR_MS = 6_000;

/**
 * A short confirmation at the bottom of the screen, read out by screen
 * readers, that goes away by itself or when dismissed.
 */
export function Toast({ message, onClose }: { message: ReactNode; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4 lg:bottom-6 lg:pl-64"
    >
      {message ? (
        <div className="pf-app pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-[0_16px_40px_-16px_rgb(20_17_31/0.45)] animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
          <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 font-medium wrap-anywhere">{message}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * A confirmation carried over a redirect in the query string (e.g.
 * `?deleted=1`). Shown once: the parameter is taken out of the address at
 * once, so reloading or sharing the link does not repeat it.
 */
export function FlashToast({ message, param }: { message: string; param: string }) {
  const [shown, setShown] = useState<string | null>(message);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(param)) return;
    url.searchParams.delete(param);
    window.history.replaceState(window.history.state, '', url);
  }, [param]);

  return <Toast message={shown} onClose={() => setShown(null)} />;
}
