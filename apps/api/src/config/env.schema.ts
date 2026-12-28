import { isIP } from 'node:net';
import { INTERNAL_API_SECRET_PATTERN } from '@vmp/shared';
import { z } from 'zod';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

/** Names Express accepts for well-known private ranges. */
const PROXY_RANGES = ['loopback', 'linklocal', 'uniquelocal'];

/** An address, a CIDR range or a named range. Never "every address". */
function isProxyAddress(value: string): boolean {
  if (PROXY_RANGES.includes(value)) return true;
  const [address = '', prefix, ...rest] = value.split('/');
  const version = isIP(address);
  if (version === 0 || rest.length > 0) return false;
  if (prefix === undefined) return true;
  return (
    /^\d{1,3}$/.test(prefix) && Number(prefix) >= 1 && Number(prefix) <= (version === 4 ? 32 : 128)
  );
}

const commaSeparated = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  );

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
/** HOST values that only this computer can connect to. */
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '::1'];

/**
 * Every environment variable the API reads. The app refuses to start when
 * a required variable is missing or malformed. Document new variables in
 * apps/api/.env.example.
 */
export const envSchema = z
  .object({
    /** No default: a server that forgot it must not run with development rules. */
    NODE_ENV: z.enum(['development', 'test', 'production']),
    /** Address to listen on. The default accepts connections from this computer only. */
    HOST: z.union([z.ipv4(), z.ipv6(), z.hostname()]).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_PRETTY: booleanString.default(false),
    DATABASE_URL: z.url().refine((value) => /^postgres(ql)?:\/\//.test(value), {
      message: 'must be a postgresql:// connection string',
    }),
    REDIS_URL: z.url().refine((value) => /^rediss?:\/\//.test(value), {
      message: 'must be a redis:// or rediss:// connection string',
    }),
    /**
     * First part of every rate-limit key in Redis. Integration tests use
     * `vmp-test`, so they can delete their own keys and never touch others.
     */
    REDIS_KEY_PREFIX: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{0,31}$/, {
        message: 'must be 1-32 lower-case letters, digits or dashes',
      })
      .default('vmp'),
    /** Comma-separated list of browser origins allowed to call the API. */
    CORS_ORIGINS: commaSeparated.pipe(z.array(z.url())),
    /**
     * Comma-separated addresses of the servers whose X-Forwarded-For header is
     * believed (the Next.js server). Empty: the header is always ignored.
     */
    TRUST_PROXY: commaSeparated.pipe(
      z.array(
        z.string().refine(isProxyAddress, {
          message: 'must list IP addresses, CIDR ranges, loopback, linklocal or uniquelocal',
        }),
      ),
    ),
    /**
     * Address visitors use, e.g. https://app.example.com. Links in emails start
     * with it. Required in production.
     */
    WEB_APP_URL: z.url({ protocol: /^https?$/ }).optional(),
    /** `console` prints emails to the terminal instead of sending them. Not for production. */
    EMAIL_PROVIDER: z.enum(['console', 'resend', 'brevo']).optional(),
    RESEND_API_KEY: z.string().trim().min(1).optional(),
    /** Brevo API key (starts with xkeysib-; an SMTP key does not work). Secret. */
    BREVO_API_KEY: z.string().trim().min(1).optional(),
    /**
     * Shared secret the Next.js server sends with every request. When set,
     * every route but the liveness check refuses requests without it, and only
     * requests with it may name the visitor's address. Required whenever HOST
     * is not a loopback address, in every NODE_ENV. Secret.
     */
    INTERNAL_API_SECRET: z
      .string()
      .regex(INTERNAL_API_SECRET_PATTERN, {
        message: 'must be 32-256 visible ASCII characters, e.g. from `openssl rand -hex 32`',
      })
      .optional(),
    /** Sender, e.g. `Video Marketing <accounts@example.com>`. With Brevo, a verified sender. */
    MAIL_FROM: z
      .string()
      .regex(/^(?:[^<>\p{Cc}]+ <[^\s<>@]+@[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+)$/u, {
        message: 'must be an address, or Name <address>',
      })
      .optional(),
  })
  .transform((env, ctx) => {
    const problem = (name: keyof typeof env, message: string) =>
      ctx.addIssue({ code: 'custom', path: [name], message });

    const production = env.NODE_ENV === 'production';
    const url = new URL(env.WEB_APP_URL ?? 'http://localhost:3000');
    if (
      production &&
      (!env.WEB_APP_URL || (url.protocol !== 'https:' && !LOCAL_HOSTS.includes(url.hostname)))
    ) {
      problem('WEB_APP_URL', 'must be set to an https:// address in production');
    }

    // An API others can reach needs the secret: without it anyone could call
    // it directly. Only a loopback HOST keeps out everyone but this computer.
    // Not tied to NODE_ENV, so a public server started with the wrong
    // NODE_ENV still cannot run open.
    if (!env.INTERNAL_API_SECRET && !LOOPBACK_HOSTS.includes(env.HOST)) {
      problem('INTERNAL_API_SECRET', 'is required unless HOST is a loopback address');
    }

    const EMAIL_PROVIDER = env.EMAIL_PROVIDER ?? 'console';
    if (production && EMAIL_PROVIDER === 'console') {
      problem('EMAIL_PROVIDER', 'must be set to a real provider in production');
    }
    if (EMAIL_PROVIDER === 'resend') {
      if (!env.RESEND_API_KEY) problem('RESEND_API_KEY', 'is required for EMAIL_PROVIDER=resend');
      if (!env.MAIL_FROM) problem('MAIL_FROM', 'is required for EMAIL_PROVIDER=resend');
    }
    if (EMAIL_PROVIDER === 'brevo') {
      if (!env.BREVO_API_KEY) problem('BREVO_API_KEY', 'is required for EMAIL_PROVIDER=brevo');
      if (!env.MAIL_FROM) problem('MAIL_FROM', 'is required for EMAIL_PROVIDER=brevo');
      // Brevo refuses longer sender names.
      const name = /^(.+) </.exec(env.MAIL_FROM ?? '')?.[1]?.trim() ?? '';
      if (name.length > 70) problem('MAIL_FROM', 'name must be at most 70 characters for Brevo');
    }
    return { ...env, EMAIL_PROVIDER, WEB_APP_URL: url.origin };
  });

export type Env = z.infer<typeof envSchema>;
