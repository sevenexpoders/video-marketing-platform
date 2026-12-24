import { isIP } from 'node:net';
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

/**
 * Every environment variable the API reads. The app refuses to start when
 * a required variable is missing or malformed. Document new variables in
 * apps/api/.env.example.
 */
export const envSchema = z.object({
  /** No default: a server that forgot it must not run with development rules. */
  NODE_ENV: z.enum(['development', 'test', 'production']),
  /** Address to listen on. The default accepts connections from this computer only. */
  HOST: z.union([z.ipv4(), z.ipv6(), z.hostname()]).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOG_PRETTY: booleanString.default(false),
  DATABASE_URL: z.url().refine((value) => /^postgres(ql)?:\/\//.test(value), {
    message: 'must be a postgresql:// connection string',
  }),
  REDIS_URL: z.url().refine((value) => /^rediss?:\/\//.test(value), {
    message: 'must be a redis:// or rediss:// connection string',
  }),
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
});

export type Env = z.infer<typeof envSchema>;
