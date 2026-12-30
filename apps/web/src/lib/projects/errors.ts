import { API_ERROR_CODES, PROJECT_LIMIT_PER_USER } from '@vmp/shared';
import { type ApiErrorReply, tooManyAttempts } from '@/lib/auth/api-errors';

/** What the project screens tell people. Never internal details. */
export const PROJECT_MESSAGES = {
  unavailable: 'Projects are temporarily unavailable. Please try again in a moment.',
  notFound: 'This project no longer exists. It may have been deleted.',
  limitReached: `You can have up to ${PROJECT_LIMIT_PER_USER} projects. Delete one to make room for a new one.`,
  badRequest: 'Check the project name and try again.',
  foreignOrigin: 'This request did not come from our website. Reload the page and try again.',
} as const;

/**
 * The API's message about the name, when it rejected one. Its validation
 * messages name the field first ("name: …").
 */
function nameProblem(message: unknown): string | null {
  for (const item of Array.isArray(message) ? message : [message]) {
    if (typeof item === 'string' && item.startsWith('name: ')) return item.slice('name: '.length);
  }
  return null;
}

/** One sentence for an error reply of the project routes. */
export function describeProjectError(reply: ApiErrorReply): string {
  switch (reply.code) {
    case API_ERROR_CODES.notFound:
      return PROJECT_MESSAGES.notFound;
    case API_ERROR_CODES.projectLimitReached:
      return PROJECT_MESSAGES.limitReached;
    case API_ERROR_CODES.rateLimited:
      // Per user, from the API: "Too many attempts. Try again in 5 minutes."
      return tooManyAttempts(reply.retryAfterSeconds);
    case API_ERROR_CODES.validationFailed:
      return nameProblem(reply.message) ?? PROJECT_MESSAGES.badRequest;
    default:
      return PROJECT_MESSAGES.unavailable;
  }
}
