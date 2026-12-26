import { Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Env } from '../config/env.schema.js';
import { PrismaClient } from '../generated/prisma/client.js';

/** Left out of every query result unless a query selects them by name. */
const OMITTED = {
  user: { passwordHash: true },
  session: { tokenHash: true },
  authToken: { tokenHash: true },
} as const;

/** Leaves room for a sleeping Neon database to wake up and for its distance. */
const TRANSACTIONS = { maxWait: 5_000, timeout: 10_000 };

interface ClientOptions {
  adapter: PrismaPg;
  omit: typeof OMITTED;
  errorFormat: 'minimal';
  transactionOptions: typeof TRANSACTIONS;
}

/**
 * Database client. Connects lazily on the first query, so the API can start
 * (and report "database down" from /api/health/ready) while PostgreSQL is
 * still coming up.
 */
@Injectable()
export class PrismaService extends PrismaClient<ClientOptions> implements OnApplicationShutdown {
  constructor(config: ConfigService<Env, true>) {
    const adapter = new PrismaPg({
      connectionString: config.get('DATABASE_URL', { infer: true }),
    });
    // Minimal errors: the default ones quote the query's arguments, which would
    // put emails and hashes in the logs.
    super({
      adapter,
      omit: OMITTED,
      errorFormat: 'minimal',
      transactionOptions: TRANSACTIONS,
    });
  }

  /** Last, so that requests and emails still in progress can finish. */
  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
