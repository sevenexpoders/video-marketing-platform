'use server';

import {
  createProjectRequestSchema,
  projectIdSchema,
  projectSchema,
  renameProjectRequestSchema,
} from '@vmp/shared';
import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ApiError, apiFetch, bearer } from '@/lib/api/client';
import { readErrorReply } from '@/lib/auth/api-errors';
import { readSessionToken } from '@/lib/auth/cookie';
import { isTrustedOrigin } from '@/lib/auth/origin';
import { serverEnv } from '@/lib/env';
import { describeProjectError, PROJECT_MESSAGES } from './errors';
import { PROJECTS_PATH, projectHref } from './format';

/**
 * Server Actions of the project screens: create, rename and delete.
 *
 * Every action checks the Origin header first, then validates its input,
 * then calls the API with the session token from the HttpOnly cookie. The
 * owner is never taken from the browser: the API works it out from the
 * session, so a project id sent here can only reach one's own project.
 */

/** Sent to the browser. Holds no token and no internal detail. */
export interface ProjectFormState {
  error?: string;
  /** The problem with the name, shown next to the field. */
  fieldError?: string;
  /** The typed name, kept after an error. */
  values?: { name?: string };
  /** The new name after a rename, for the confirmation. */
  renamedTo?: string;
}

const MAX_FIELD = 500;

const nameFrom = (formData: FormData): string => {
  const value = formData.get('name');
  return typeof value === 'string' ? value.slice(0, MAX_FIELD) : '';
};

async function fromOurSite(): Promise<boolean> {
  return isTrustedOrigin((await headers()).get('origin'), serverEnv().WEB_APP_URL);
}

/** The session token, or off to sign-in when the session has gone. */
async function sessionTokenOrSignIn(returnTo: string): Promise<string> {
  const token = await readSessionToken();
  if (!token) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return token;
}

/** Calls the API as the signed-in user. Null when it cannot be reached. */
async function callApi(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  token: string,
  body?: unknown,
): Promise<Response | null> {
  try {
    return await apiFetch(path, {
      method,
      headers: {
        ...bearer(token),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error('Projects: the API could not be reached.', error.message);
    return null;
  }
}

async function failure(response: Response | null, values?: ProjectFormState['values']) {
  const error = response
    ? describeProjectError(await readErrorReply(response))
    : PROJECT_MESSAGES.unavailable;
  if (response && response.status >= 500) {
    console.error(`Projects: the API answered ${response.status}.`);
  }
  return { error, ...(values ? { values } : {}) } satisfies ProjectFormState;
}

/** Creates a project and opens it. */
export async function createProject(
  _previous: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  if (!(await fromOurSite())) return { error: PROJECT_MESSAGES.foreignOrigin };
  const typed = nameFrom(formData);
  const parsed = createProjectRequestSchema.safeParse({ name: typed });
  if (!parsed.success) {
    return { fieldError: parsed.error.issues[0]?.message, values: { name: typed } };
  }

  const token = await sessionTokenOrSignIn(PROJECTS_PATH);
  const response = await callApi('POST', '/projects', token, parsed.data);
  if (response?.status === 401) redirect(`/login?next=${encodeURIComponent(PROJECTS_PATH)}`);
  if (!response || response.status !== 201) return failure(response, { name: typed });

  const project = projectSchema.parse(await response.json());
  redirect(`${projectHref(project.id)}?created=1`);
}

/** Renames a project. The id comes bound from the page, and is checked by the API like any input. */
export async function renameProject(
  projectId: string,
  _previous: ProjectFormState,
  formData: FormData,
): Promise<ProjectFormState> {
  if (!(await fromOurSite())) return { error: PROJECT_MESSAGES.foreignOrigin };
  if (!projectIdSchema.safeParse(projectId).success) return { error: PROJECT_MESSAGES.notFound };
  const typed = nameFrom(formData);
  const parsed = renameProjectRequestSchema.safeParse({ name: typed });
  if (!parsed.success) {
    return { fieldError: parsed.error.issues[0]?.message, values: { name: typed } };
  }

  const returnTo = projectHref(projectId);
  const token = await sessionTokenOrSignIn(returnTo);
  const response = await callApi('PATCH', `/projects/${projectId}`, token, parsed.data);
  if (response?.status === 401) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  if (!response || !response.ok) return failure(response, { name: typed });

  const project = projectSchema.parse(await response.json());
  refresh();
  return { renamedTo: project.name, values: { name: project.name } };
}

/**
 * Deletes a project for good, then shows the list. Used with useActionState
 * like the others; it needs nothing from the previous state or the form.
 */
export async function deleteProject(projectId: string): Promise<ProjectFormState> {
  if (!(await fromOurSite())) return { error: PROJECT_MESSAGES.foreignOrigin };
  if (!projectIdSchema.safeParse(projectId).success) return { error: PROJECT_MESSAGES.notFound };

  const token = await sessionTokenOrSignIn(projectHref(projectId));
  const response = await callApi('DELETE', `/projects/${projectId}`, token);
  if (response?.status === 401) redirect(`/login?next=${encodeURIComponent(PROJECTS_PATH)}`);
  if (!response || response.status !== 204) return failure(response);

  redirect(`${PROJECTS_PATH}?deleted=1`);
}
