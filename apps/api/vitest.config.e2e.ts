import { defineConfig } from 'vitest/config';

// HTTP pipeline tests with faked PostgreSQL and Redis. The URLs below point
// to an unused port and are never contacted; they only satisfy env
// validation, which runs when AppModule is imported.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    exclude: ['test/integration.e2e-spec.ts', '**/node_modules/**'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test',
      REDIS_URL: 'redis://127.0.0.1:1',
    },
    testTimeout: 20_000,
    hookTimeout: 20_000,
    fileParallelism: false,
  },
});
