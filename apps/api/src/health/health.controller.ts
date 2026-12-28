import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { OpenToHosting } from '../common/auth/open-to-hosting.decorator.js';
import { Public } from '../common/auth/public.decorator.js';
import { DatabaseHealthIndicator } from './database.health.js';
import { RedisHealthIndicator } from './redis.health.js';

/**
 * Health checks. Neither needs a signed-in user (@Public).
 *
 * Only liveness is open to the hosting platform without the internal secret:
 * it reveals nothing. Readiness needs the secret like every other route,
 * because a failed check carries the database's and Redis's own error text
 * (host names, ports). The web app's /status page sends the secret and shows
 * only up or down.
 */
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
    private readonly redis: RedisHealthIndicator,
  ) {}

  /** Liveness: the process is up. No dependency checks. The hosting platform's health check. */
  @OpenToHosting()
  @Public()
  @Get('live')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  /**
   * Readiness: PostgreSQL and Redis are reachable. 503 when either is down.
   * Internal secret required (see the class comment).
   */
  @Public()
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.database.isHealthy('database'),
      () => this.redis.isHealthy('redis'),
    ]);
  }
}
