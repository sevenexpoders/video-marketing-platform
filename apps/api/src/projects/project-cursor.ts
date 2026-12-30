import { projectCursorSchema, projectIdSchema } from '@vmp/shared';

/**
 * A position in one user's project list (newest first): the creation time
 * and id of the last project on the previous page. Opaque to callers, as
 * base64url. A cursor only narrows a query that is already limited to the
 * signed-in user's projects, so a forged one can reveal nothing.
 */
export interface ProjectCursor {
  createdAt: Date;
  id: string;
}

export function encodeProjectCursor({ createdAt, id }: ProjectCursor): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url');
}

/** Returns null for anything this API did not hand out. */
export function decodeProjectCursor(cursor: string): ProjectCursor | null {
  if (!projectCursorSchema.safeParse(cursor).success) return null;
  const [time, id, ...rest] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  if (rest.length > 0 || !time || !id) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(time)) return null;
  const createdAt = new Date(time);
  if (Number.isNaN(createdAt.getTime()) || createdAt.toISOString() !== time) return null;
  if (!projectIdSchema.safeParse(id).success) return null;
  return { createdAt, id };
}
