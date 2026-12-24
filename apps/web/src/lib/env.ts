import { z } from 'zod';
import { USER_ROLES } from '@vmp/shared';

/**
 * Server-side environment for the web app. Only read on the server: none of
 * these values are exposed to the browser (no NEXT_PUBLIC_ prefix).
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Base URL the Next.js server uses to reach the API, e.g. http://localhost:4000. */
  API_INTERNAL_URL: z.url().default('http://localhost:4000'),
  /**
   * Development only: pretend to be signed in with this role so the
   * dashboard and admin shells can be previewed before authentication
   * exists. Ignored unless NODE_ENV is "development".
   */
  DEV_AUTH_ROLE: z.enum(USER_ROLES).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse({
    ...source,
    DEV_AUTH_ROLE: source.DEV_AUTH_ROLE === '' ? undefined : source.DEV_AUTH_ROLE,
  });
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid web environment configuration:\n${problems}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
