import { Injectable } from '@nestjs/common';
import { API_ERROR_CODES } from '@vmp/shared';
import { type Limit, type LimitOptions, RateLimits } from '../auth/rate-limits.js';

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

/** Never counted in memory: without Redis, project changes are refused with 503. */
const REDIS_ONLY: LimitOptions = {
  memoryFallback: false,
  unavailable: {
    message: 'Projects are temporarily unavailable',
    code: API_ERROR_CODES.projectsUnavailable,
  },
};

/**
 * Per-user limits on changing projects, shared by all API servers through
 * Redis. Keyed by the session's user id (never by anything the request names),
 * counted after validation and before any database work, so invalid requests
 * cost nothing and parallel ones cannot slip past. Reading is not limited.
 */
@Injectable()
export class ProjectRateLimiter {
  private readonly createShort: Limit;
  private readonly createDaily: Limit;
  private readonly rename: Limit;
  private readonly delete: Limit;

  constructor(limits: RateLimits) {
    this.createShort = limits.create(
      'projects:create:10m',
      { points: 20, duration: 10 * MINUTE },
      REDIS_ONLY,
    );
    this.createDaily = limits.create(
      'projects:create:24h',
      { points: 200, duration: DAY },
      REDIS_ONLY,
    );
    this.rename = limits.create(
      'projects:rename',
      { points: 60, duration: 10 * MINUTE },
      REDIS_ONLY,
    );
    this.delete = limits.create(
      'projects:delete',
      { points: 60, duration: 10 * MINUTE },
      REDIS_ONLY,
    );
  }

  /** Both windows. A refusal by the daily one hands back the short window's count. */
  async countCreate(userId: string): Promise<void> {
    await this.createShort.count(userId);
    try {
      await this.createDaily.count(userId);
    } catch (error) {
      await this.createShort.giveBack(userId);
      throw error;
    }
  }

  countRename(userId: string): Promise<void> {
    return this.rename.count(userId);
  }

  countDelete(userId: string): Promise<void> {
    return this.delete.count(userId);
  }
}
