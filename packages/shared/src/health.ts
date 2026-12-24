export type HealthState = 'ok' | 'error' | 'shutting_down';

/** Shape of the API's /api/health/* responses (Terminus format). */
export interface HealthResponse {
  status: HealthState;
  info?: Record<string, { status: string; [key: string]: unknown }>;
  error?: Record<string, { status: string; [key: string]: unknown }>;
  details: Record<string, { status: string; [key: string]: unknown }>;
}
