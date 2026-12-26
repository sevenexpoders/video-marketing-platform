import { API_ERROR_CODES } from '@vmp/shared';

/** What the account pages tell people. Never includes a password or token. */
export const MESSAGES = {
  unavailable: 'This is temporarily unavailable. Please try again soon.',
  invalidLink:
    'This link is invalid, already used or expired. Ask for a new email and use its link.',
  wrongPassword: 'Incorrect password.',
  badRequest: 'Check what you entered and try again.',
  foreignOrigin: 'This request did not come from our website. Reload the page and try again.',
} as const;

export interface ApiErrorReply {
  status: number;
  code?: unknown;
  /** The API's validation messages, e.g. "password: This password is too common…". */
  message?: unknown;
  retryAfterSeconds: number | null;
}

/** Reads an error reply without trusting its shape. */
export async function readErrorReply(response: Response): Promise<ApiErrorReply> {
  const body = (await response.json().catch(() => null)) as {
    code?: unknown;
    message?: unknown;
  } | null;
  const retryAfter = Number(response.headers.get('retry-after'));
  return {
    status: response.status,
    code: body?.code,
    message: body?.message,
    retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  };
}

export function tooManyAttempts(retryAfterSeconds: number | null): string {
  const minutes = Math.ceil((retryAfterSeconds ?? 0) / 60) || 15;
  return `Too many attempts. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}

/**
 * The API's message about the password, when it rejected one. Its validation
 * messages name the field first ("password: …") and never quote the value.
 */
function passwordProblem(message: unknown): string | null {
  const messages = Array.isArray(message) ? message : [message];
  for (const item of messages) {
    if (typeof item === 'string' && item.startsWith('password: ')) {
      return item.slice('password: '.length);
    }
  }
  return null;
}

/** One sentence for an error reply of the account routes. */
export function describeAccountError(reply: ApiErrorReply): string {
  switch (reply.code) {
    case API_ERROR_CODES.invalidLink:
      return MESSAGES.invalidLink;
    case API_ERROR_CODES.invalidCredentials:
      return MESSAGES.wrongPassword;
    case API_ERROR_CODES.rateLimited:
      return tooManyAttempts(reply.retryAfterSeconds);
    case API_ERROR_CODES.validationFailed:
      return passwordProblem(reply.message) ?? MESSAGES.badRequest;
    default:
      return MESSAGES.unavailable;
  }
}
