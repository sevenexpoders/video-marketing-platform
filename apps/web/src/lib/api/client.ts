import 'server-only';
import { type HealthResponse, INTERNAL_REQUEST_HEADERS } from '@vmp/shared';
import { type ServerEnv, serverEnv } from '@/lib/env';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Signs a request in. The API accepts the session token in no other way. */
export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

interface ApiFetchOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
  /** Abort after this many milliseconds. Default 5000. */
  timeoutMs?: number;
  baseUrl?: string;
  /** The visitor's address, already checked (see client-ip.ts). Passed on to the API. */
  clientIp?: string;
}

/**
 * Headers that tell the API the request comes from this server. The secret
 * goes only to API_INTERNAL_URL, never to another address a caller names.
 */
export function internalHeaders(
  env: Pick<ServerEnv, 'API_INTERNAL_URL' | 'INTERNAL_API_SECRET'>,
  target: URL,
  clientIp?: string,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (clientIp) {
    // X-Forwarded-For for an API that trusts this server through TRUST_PROXY;
    // the dedicated header for one that checks INTERNAL_API_SECRET instead.
    headers['X-Forwarded-For'] = clientIp;
    headers[INTERNAL_REQUEST_HEADERS.clientIp] = clientIp;
  }
  if (env.INTERNAL_API_SECRET && target.origin === new URL(env.API_INTERNAL_URL).origin) {
    headers[INTERNAL_REQUEST_HEADERS.secret] = env.INTERNAL_API_SECRET;
  }
  return headers;
}

/**
 * Server-side fetch to the NestJS API. Paths are relative to /api,
 * e.g. apiFetch('/health/ready').
 */
export async function apiFetch(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const env = serverEnv();
  const { timeoutMs = 5_000, baseUrl = env.API_INTERNAL_URL, clientIp, ...init } = options;
  const url = new URL(`/api${path.startsWith('/') ? path : `/${path}`}`, baseUrl);
  try {
    return await fetch(url, {
      cache: 'no-store',
      ...init,
      // Last, so that no caller can replace them.
      headers: {
        Accept: 'application/json',
        ...init.headers,
        ...internalHeaders(env, url, clientIp),
      },
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
      // The API never redirects. Following one would send the internal secret,
      // the visitor's address and a request body (a password) to wherever it
      // points: fetch drops only Authorization on a redirect. After `...init`,
      // so that no caller can turn this off.
      redirect: 'error',
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ApiError(`API unreachable at ${url.origin}: ${reason}`, null);
  }
}

export type ApiHealth =
  | { reachable: true; httpStatus: number; health: HealthResponse }
  | { reachable: false; error: string };

/**
 * Reads /api/health/ready, which needs the internal secret (apiFetch sends it).
 * A 503 still carries per-dependency details. Any other reply, e.g. 403 when
 * the secret is missing or wrong, is not a health report: the API counts as
 * unavailable.
 */
export async function getApiHealth(baseUrl?: string): Promise<ApiHealth> {
  try {
    const res = await apiFetch('/health/ready', baseUrl ? { baseUrl } : {});
    if (res.status !== 200 && res.status !== 503) {
      return { reachable: false, error: `API answered ${res.status} instead of a health report` };
    }
    const health = (await res.json()) as Partial<HealthResponse> | null;
    if (typeof health?.details !== 'object' || health.details === null) {
      return { reachable: false, error: 'API answered without a health report' };
    }
    return { reachable: true, httpStatus: res.status, health: health as HealthResponse };
  } catch (error) {
    return { reachable: false, error: error instanceof Error ? error.message : String(error) };
  }
}
