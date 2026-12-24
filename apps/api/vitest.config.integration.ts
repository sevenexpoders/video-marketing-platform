import { defineConfig } from 'vitest/config';

// Integration tests against real PostgreSQL and Redis. Connection settings
// come from apps/api/.env (or the environment). Apply migrations first.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/integration.e2e-spec.ts', 'test/redis.integration-spec.ts'],
    env: { NODE_ENV: 'test', LOG_LEVEL: 'silent', INTEGRATION_TESTS: 'true' },
    testTimeout: 20_000,
    hookTimeout: 20_000,
    fileParallelism: false,
  },
});
