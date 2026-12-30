'use client';

import { useSyncExternalStore } from 'react';
import { formatTimestamp, systemTimeZone, type TimeFormat } from '@/lib/datetime/format';

// The browser's time zone, read once per render. The server has none: it
// renders UTC, labelled, and React swaps in the local text right after
// hydration (useSyncExternalStore renders the server snapshot while
// hydrating, then the browser's, without a mismatch).
const subscribe = () => () => {};
const browserTimeZone = () => systemTimeZone();
const noTimeZone = () => null;

/**
 * A timestamp from the API (ISO 8601, UTC) shown in the visitor's own time
 * zone: "30 December 2026" or "30 December 2026 at 18:50 GMT+5:30". Until
 * the browser takes over (or without JavaScript) it shows UTC and says so,
 * with data-time-zone="UTC". Keeps the exact moment in <time dateTime>.
 */
export function LocalTime({
  iso,
  format = 'date',
  className,
}: {
  iso: string;
  format?: TimeFormat;
  className?: string;
}) {
  const timeZone = useSyncExternalStore(subscribe, browserTimeZone, noTimeZone);
  const formatted = formatTimestamp(iso, format, timeZone);
  if (!formatted) return <span className={className}>Unknown date</span>;
  return (
    <time
      dateTime={iso}
      title={formatted.title}
      data-time-zone={formatted.isUtcFallback ? 'UTC' : 'local'}
      className={className}
    >
      {formatted.text}
    </time>
  );
}
