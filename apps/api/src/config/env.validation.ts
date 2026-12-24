import { envSchema, type Env } from './env.schema.js';

/**
 * Validates raw environment variables. Used by ConfigModule at startup.
 * The error lists variable names and problems but never their values,
 * so secrets do not leak into logs.
 */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}

export type { Env };
