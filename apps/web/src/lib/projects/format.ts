/**
 * Helpers for project pages. Dates are shown with <LocalTime>
 * (components/app/local-time.tsx), in the visitor's own time zone.
 */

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
