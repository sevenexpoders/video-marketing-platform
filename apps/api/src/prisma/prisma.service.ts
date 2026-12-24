import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Env } from '../config/env.schema.js';
import { PrismaClient } from '../generated/prisma/client.js';

/** Left out of every query result unless a query selects them by name. */
const OMITTED = { user: { passwordHash: true }, session: { tokenHash: true } } as const;

interface ClientOptions {
  adapter: PrismaPg;
  omit: typeof OMITTED;
  errorFormat: 'minimal';
}

/**
 * Database client. Connects lazily on the first query, so the API can start
 * (and report "database down" from /api/health/ready) while PostgreSQL is
 * still coming up.
 */
@Injectable()
export class PrismaService extends PrismaClient<ClientOptions> implements OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    const adapter = new PrismaPg({
      connectionString: config.get('DATABASE_URL', { infer: true }),
    });
    // Minimal errors: the default ones quote the query's arguments, which would
    // put emails and hashes in the logs.
    super({ adapter, omit: OMITTED, errorFormat: 'minimal' });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
