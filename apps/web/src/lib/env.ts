import 'server-only';
import { INTERNAL_API_SECRET_PATTERN } from '@vmp/shared';
import { z } from 'zod';

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
/** Hosts on this computer: the only ones reachable without leaving it. */
const LOOPBACK_HOSTS = [...LOCAL_HOSTS, '[::1]'];

/**
 * Server-side environment for the web app. Only read on the server: none of
 * these values are exposed to the browser (no NEXT_PUBLIC_ prefix).
 */
const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /**
     * Base URL the Next.js server uses to reach the API, e.g. http://127.0.0.1:4000.
     * In production it must be https://, unless the API runs on this computer:
     * session tokens and the internal secret travel in these requests.
     */
    API_INTERNAL_URL: z.url({ protocol: /^https?$/ }).default('http://127.0.0.1:4000'),
    /**
     * Shared secret sent with every request to the API (see the API's
     * INTERNAL_API_SECRET). Required in production unless the API runs on
     * this computer. Secret: server-side only, never NEXT_PUBLIC_.
     */
    INTERNAL_API_SECRET: z
      .string()
      .regex(INTERNAL_API_SECRET_PATTERN, {
        message: 'must be 32-256 visible ASCII characters, e.g. from `openssl rand -hex 32`',
      })
      .optional(),
    /**
     * Address visitors use, e.g. https://app.example.com. Sign-in and sign-out
     * forms are accepted only from this origin. Required in production.
     */
    WEB_APP_URL: z.url({ protocol: /^https?$/ }).optional(),
    /**
     * How many reverse proxies of ours are in front of this server, each adding
     * the address it saw to X-Forwarded-For. 0: the header is ignored.
     */
    TRUSTED_PROXY_COUNT: z.coerce.number().int().min(0).max(5).default(0),
  })
  .transform(({ WEB_APP_URL, ...env }, ctx) => {
    const api = new URL(env.API_INTERNAL_URL);
    const apiOnThisComputer = LOOPBACK_HOSTS.includes(api.hostname);
    if (env.NODE_ENV === 'production' && api.protocol !== 'https:' && !apiOnThisComputer) {
      ctx.addIssue({
        code: 'custom',
        path: ['API_INTERNAL_URL'],
        message: 'must be an https:// address in production, unless the API runs on this computer',
      });
    }
    if (env.NODE_ENV === 'production' && !env.INTERNAL_API_SECRET && !apiOnThisComputer) {
      ctx.addIssue({
        code: 'custom',
        path: ['INTERNAL_API_SECRET'],
        message: 'is required in production, unless the API runs on this computer',
      });
    }

    if (env.NODE_ENV !== 'production') {
      return { ...env, WEB_APP_URL: WEB_APP_URL ?? 'http://localhost:3000' };
    }
    const url = WEB_APP_URL ? new URL(WEB_APP_URL) : undefined;
    if (!url || (url.protocol !== 'https:' && !LOCAL_HOSTS.includes(url.hostname))) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_APP_URL'],
        message: 'must be set to an https:// address in production',
      });
      return z.NEVER;
    }
    return { ...env, WEB_APP_URL: url.origin };
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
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
