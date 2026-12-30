/**
 * Display helpers for projects. Times are shown in UTC: the server renders
 * them and does not know the visitor's time zone, and the same text on server
 * and client avoids a hydration mismatch.
 */

const DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const TIME = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

/** "12 January 2027". */
export function formatProjectDate(iso: string): string {
  return DATE.format(new Date(iso));
}

/** "12 January 2027 at 14:30 UTC". */
export function formatProjectDateTime(iso: string): string {
  const date = new Date(iso);
  return `${DATE.format(date)} at ${TIME.format(date)} UTC`;
}

/** Whether a project was changed after it was created (renamed, so far). */
export function wasUpdated({ createdAt, updatedAt }: { createdAt: string; updatedAt: string }) {
  return Date.parse(updatedAt) > Date.parse(createdAt);
}

export const PROJECTS_PATH = '/dashboard/projects';

/** Link to a page of the list. Without a cursor: the first page. */
export function projectsPageHref(cursor?: string | null): string {
  return cursor ? `${PROJECTS_PATH}?cursor=${encodeURIComponent(cursor)}` : PROJECTS_PATH;
}

export function projectHref(id: string): string {
  return `${PROJECTS_PATH}/${encodeURIComponent(id)}`;
}
