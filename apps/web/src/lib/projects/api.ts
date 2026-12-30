import 'server-only';
import {
  type Project,
  type ProjectList,
  projectCursorSchema,
  projectIdSchema,
  projectListSchema,
  projectSchema,
} from '@vmp/shared';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { ApiError, apiFetch, bearer } from '@/lib/api/client';
import { readSessionToken } from '@/lib/auth/cookie';

/**
 * Reads the signed-in user's projects for Server Components. The API decides
 * whose projects they are from the session token alone: nothing here names
 * an owner. Pages run their guard (requireCustomerArea) first.
 */

/** Calls the API as the signed-in user. A session that ended meanwhile goes to sign-in. */
async function asSignedInUser(path: string, returnTo: string): Promise<Response> {
  await connection();
  const token = await readSessionToken();
  if (!token) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  const response = await apiFetch(path, { headers: bearer(token) });
  if (response.status === 401) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return response;
}

/**
 * One page of projects, newest first. Returns null when the cursor is not
 * one the API handed out (an edited link): show the first page instead.
 * Throws when the API cannot answer.
 */
export async function listProjects({
  cursor,
  limit,
  returnTo = '/dashboard/projects',
}: {
  cursor?: string;
  limit?: number;
  returnTo?: string;
} = {}): Promise<ProjectList | null> {
  if (cursor !== undefined && !projectCursorSchema.safeParse(cursor).success) return null;
  const query = new URLSearchParams();
  if (cursor) query.set('cursor', cursor);
  if (limit) query.set('limit', String(limit));
  const search = query.size > 0 ? `?${query}` : '';

  const response = await asSignedInUser(`/projects${search}`, returnTo);
  if (response.status === 400 && cursor) return null;
  if (!response.ok) throw new ApiError('Could not list projects', response.status);
  return projectListSchema.parse(await response.json());
}

/**
 * One of the signed-in user's projects, or null when there is no such
 * project for them (missing, deleted, someone else's or a malformed id).
 * Throws when the API cannot answer.
 */
export async function getProject(id: string): Promise<Project | null> {
  if (!projectIdSchema.safeParse(id).success) return null;
  const response = await asSignedInUser(
    `/projects/${encodeURIComponent(id)}`,
    `/dashboard/projects/${id}`,
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new ApiError('Could not load the project', response.status);
  return projectSchema.parse(await response.json());
}
