import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Prisma CLI configuration (migrate, generate, studio). Migrations need a
// direct connection: Neon's pooled DATABASE_URL goes through PgBouncer, which
// does not support session-level operations, so DIRECT_URL is preferred.
// Databases without a pooler only need DATABASE_URL.
//
// URLs set in the process environment win over apps/api/.env as a pair, so
// overriding just DATABASE_URL never migrates the database named in .env.
// `prisma generate` does not need a database, so the URL may be absent there
// (e.g. Docker builds, CI); migrate and studio fail with a clear error.
const databaseUrl = () => process.env['DIRECT_URL'] || process.env['DATABASE_URL'];
const urlFromEnvironment = databaseUrl();
config({ quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: urlFromEnvironment || databaseUrl() || '',
  },
});
