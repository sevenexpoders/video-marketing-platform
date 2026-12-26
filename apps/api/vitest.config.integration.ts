import { defineConfig } from 'vitest/config';

// Set before apps/api/.env is read, and settings already in the environment
// win: no test can create a real email sender from the keys in that file, or
// even see them. test/support/network-guard.ts refuses requests to any other
// machine.
const emailIsolation = {
  EMAIL_PROVIDER: 'console',
  RESEND_API_KEY: 'test-resend-key-canary',
  BREVO_API_KEY: 'test-brevo-key-canary',
};

// Integration tests against real PostgreSQL and Redis. Connection settings
// come from apps/api/.env (or the environment). Apply migrations first.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/integration.e2e-spec.ts', 'test/*.integration-spec.ts'],
    env: { NODE_ENV: 'test', LOG_LEVEL: 'silent', INTEGRATION_TESTS: 'true', ...emailIsolation },
    setupFiles: ['./test/support/network-guard.ts'],
    // Fails the run if any Redis key outside vmp-test was added or changed.
    globalSetup: ['./test/support/integration-redis-guard.ts'],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    fileParallelism: false,
  },
});
