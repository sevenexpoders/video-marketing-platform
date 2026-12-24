import 'server-only';
import type { HealthResponse } from '@vmp/shared';
import { serverEnv } from '@/lib/env';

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
}

/**
 * Server-side fetch to the NestJS API. Paths are relative to /api,
 * e.g. apiFetch('/health/ready').
 */
export async function apiFetch(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const { timeoutMs = 5_000, baseUrl = serverEnv().API_INTERNAL_URL, ...init } = options;
  const url = new URL(`/api${path.startsWith('/') ? path : `/${path}`}`, baseUrl);
  try {
    return await fetch(url, {
      cache: 'no-store',
      ...init,
      headers: { Accept: 'application/json', ...init.headers },
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new ApiError(`API unreachable at ${url.origin}: ${reason}`, null);
  }
}

export type ApiHealth =
  | { reachable: true; httpStatus: number; health: HealthResponse }
  | { reachable: false; error: string };

/** Reads /api/health/ready. A 503 still carries per-dependency details. */
export async function getApiHealth(baseUrl?: string): Promise<ApiHealth> {
  try {
    const res = await apiFetch('/health/ready', baseUrl ? { baseUrl } : {});
    const health = (await res.json()) as HealthResponse;
    return { reachable: true, httpStatus: res.status, health };
  } catch (error) {
    return { reachable: false, error: error instanceof Error ? error.message : String(error) };
  }
}
