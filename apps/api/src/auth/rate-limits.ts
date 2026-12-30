import { createHash } from 'node:crypto';
import { isIPv6 } from 'node:net';
import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { API_ERROR_CODES } from '@vmp/shared';
import type { Redis } from 'ioredis';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import type { Env } from '../config/env.schema.js';

export const AUTH_REDIS = Symbol('AUTH_REDIS');

export interface LimitRule {
  /** Attempts allowed per window. */
  points: number;
  /** Window length in seconds. Windows start at the first attempt. */
  duration: number;
}

export interface Limit {
  /** Counts an attempt. Throws 429 over the limit, 503 when it cannot be checked. */
  count(key: string): Promise<void>;
  /** Takes one counted attempt back. */
  giveBack(key: string): Promise<void>;
}

export interface LimitOptions {
  /**
   * Outside production, count in memory while Redis is down (the default, for
   * sign-in). False: refuse with 503 whenever Redis cannot count, everywhere.
   */
  memoryFallback?: boolean;
  /** The 503 answer when the limit cannot be checked. */
  unavailable?: { message: string; code: string };
}

const AUTH_UNAVAILABLE = {
  message: 'This is temporarily unavailable',
  code: API_ERROR_CODES.authUnavailable,
};

/**
 * Makes rate limits that all API servers share through Redis. An attempt is
 * counted with one atomic increment before any work is done, so parallel
 * requests cannot slip past.
 *
 * Without Redis, development and tests count in memory unless a limit is made
 * without that fallback. Production refuses the request rather than run
 * without shared limits.
 */
@Injectable()
export class RateLimits implements OnApplicationShutdown {
  private readonly logger = new Logger(RateLimits.name);
  private readonly production: boolean;
  private readonly keyPrefix: string;
  private lastError: string | undefined;

  constructor(
    @Inject(AUTH_REDIS) private readonly redis: Redis,
    config: ConfigService<Env, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
    this.keyPrefix = config.get('REDIS_KEY_PREFIX', { infer: true });
    const withoutRedis = this.production
      ? 'requests are refused'
      : 'counting in memory where allowed, refusing elsewhere';
    redis.on('error', (error: Error) => {
      if (error.message === this.lastError) return;
      this.lastError = error.message;
      this.logger.error(`Rate limits lost Redis, ${withoutRedis}: ${error.message}`);
    });
    redis.on('ready', () => {
      this.lastError = undefined;
    });
  }

  /** `name` is put after REDIS_KEY_PREFIX, e.g. "login:ip" becomes "vmp:login:ip". */
  create(
    name: string,
    rule: LimitRule,
    { memoryFallback = true, unavailable = AUTH_UNAVAILABLE }: LimitOptions = {},
  ): Limit {
    const options = { ...rule, keyPrefix: `${this.keyPrefix}:${name}` };
    const inMemory = memoryFallback && !this.production;
    const limiter = new RateLimiterRedis({
      ...options,
      storeClient: this.redis,
      rejectIfRedisNotReady: true,
      ...(inMemory ? { insuranceLimiter: new RateLimiterMemory(options) } : {}),
    });
    return {
      count: async (key) => {
        try {
          await limiter.consume(key);
        } catch (error) {
          throw this.refusal(name, error, unavailable);
        }
      },
      giveBack: async (key) => {
        try {
          await limiter.reward(key);
        } catch (error) {
          // Not worth failing the request: the count expires by itself.
          this.logger.warn(`Could not give an attempt back: ${reason(error)}`);
        }
      },
    };
  }

  onApplicationShutdown(): void {
    this.redis.disconnect();
  }

  private refusal(
    name: string,
    error: unknown,
    unavailable: NonNullable<LimitOptions['unavailable']>,
  ): HttpException {
    if (error instanceof RateLimiterRes) {
      return new HttpException(
        {
          message: 'Too many attempts. Try again later.',
          code: API_ERROR_CODES.rateLimited,
          retryAfterSeconds: Math.max(1, Math.ceil(error.msBeforeNext / 1000)),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    this.logger.error(`Rate limit ${name} unavailable: ${reason(error)}`);
    return new ServiceUnavailableException({
      message: unavailable.message,
      code: unavailable.code,
    });
  }
}

/** Hashed so that Redis holds no email addresses. */
export function emailKey(email: string): string {
  return createHash('sha256').update(email).digest('hex');
}

/**
 * The address to count under. An IPv6 customer controls a whole /64, so all of
 * it counts as one address.
 */
export function addressKey(ip: string | undefined): string {
  const ipv4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip ?? '')?.[1];
  if (ipv4) return ipv4;
  if (!ip || !isIPv6(ip)) return 'unknown';

  const [head = '', tail] = ip.split('::');
  const before = head ? head.split(':') : [];
  const after = tail ? tail.split(':') : [];
  const zeros = Array<string>(Math.max(0, 8 - before.length - after.length)).fill('0');
  const network = [...before, ...zeros, ...after].slice(0, 4);
  return `${network.map((group) => parseInt(group, 16).toString(16)).join(':')}::/64`;
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
