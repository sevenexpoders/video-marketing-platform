import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Runs `SELECT 1` against PostgreSQL. Terminus's PrismaHealthIndicator is not
 * used because it probes with the MongoDB-only `$runCommandRaw` first.
 * The timeout leaves room for a new TLS connection to a remote database that
 * is waking up (Neon suspends idle computes), but stays below the web app's 5s
 * API timeout.
 */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly prisma: PrismaService,
  ) {}

  isHealthy(key: string) {
    return this.healthIndicatorService
      .check(key)
      .attempt(async () => {
        await this.prisma.$queryRaw`SELECT 1`;
      })
      .withTimeout('4s');
  }
}
