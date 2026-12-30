/**
 * Dates and times for people, in fixed British English: "30 December 2026"
 * and "30 December 2026 at 18:50 GMT+5:30". Pure functions: the time zone is
 * an argument, so the same code serves the server (no visitor time zone: UTC,
 * labelled as such) and the browser (the visitor's own zone).
 *
 * Timestamps arrive from the API as ISO 8601 in UTC and are never changed:
 * only how they are written out depends on the zone.
 */

export type TimeFormat = 'date' | 'dateTime';

export interface FormattedTime {
  /** What the page shows. */
  text: string;
  /** Date, time and zone in full, e.g. for a tooltip. */
  title: string;
  /** The IANA zone used, or "UTC" when falling back to it. */
  timeZone: string;
  /** True when shown in UTC because no usable local zone was given. */
  isUtcFallback: boolean;
}

const LOCALE = 'en-GB';
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const timeFormats = new Map<string, Intl.DateTimeFormat>();

/** The zone if this runtime knows it, else null. Never throws. */
export function usableTimeZone(timeZone: string | null | undefined): string | null {
  if (!timeZone || typeof timeZone !== 'string') return null;
  try {
    new Intl.DateTimeFormat(LOCALE, { timeZone });
    return timeZone;
  } catch {
    return null;
  }
}

/** The browser's (or server's) own IANA zone, or null when it cannot be read. */
export function systemTimeZone(): string | null {
  try {
    return usableTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}

function dateFormat(timeZone: string): Intl.DateTimeFormat {
  let format = dateFormats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat(LOCALE, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone,
    });
    dateFormats.set(timeZone, format);
  }
  return format;
}

/** "18:50 GMT+5:30"; older engines without offset names get the short zone name. */
function timeFormat(timeZone: string): Intl.DateTimeFormat {
  let format = timeFormats.get(timeZone);
  if (!format) {
    const options = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone } as const;
    try {
      format = new Intl.DateTimeFormat(LOCALE, { ...options, timeZoneName: 'shortOffset' });
    } catch {
      format = new Intl.DateTimeFormat(LOCALE, { ...options, timeZoneName: 'short' });
    }
    timeFormats.set(timeZone, format);
  }
  return format;
}

const UTC_TIME = new Intl.DateTimeFormat(LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

/** A timestamp from the API, or null when it is not a valid date. */
export function parseTimestamp(iso: string | null | undefined): Date | null {
  if (typeof iso !== 'string' || iso.trim() === '') return null;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : new Date(time);
}

/**
 * Formats a timestamp in `timeZone`. Without a usable zone it is written in
 * UTC and says so: "30 December 2026 (UTC)", "30 December 2026 at 13:20 UTC".
 * Returns null for an invalid timestamp.
 */
export function formatTimestamp(
  iso: string | null | undefined,
  format: TimeFormat,
  timeZone?: string | null,
): FormattedTime | null {
  const date = parseTimestamp(iso);
  if (!date) return null;
  const zone = usableTimeZone(timeZone);

  if (!zone) {
    const day = dateFormat('UTC').format(date);
    const title = `${day} at ${UTC_TIME.format(date)} UTC`;
    return {
      text: format === 'date' ? `${day} (UTC)` : title,
      title,
      timeZone: 'UTC',
      isUtcFallback: true,
    };
  }

  const day = dateFormat(zone).format(date);
  const title = `${day} at ${timeFormat(zone).format(date)}`;
  return { text: format === 'date' ? day : title, title, timeZone: zone, isUtcFallback: false };
}
