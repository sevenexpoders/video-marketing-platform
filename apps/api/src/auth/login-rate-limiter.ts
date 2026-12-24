import { createHash } from 'node:crypto';
import { isIPv6 } from 'node:net';
import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { API_ERROR_CODES } from '@vmp/shared';
import type { Redis } from 'ioredis';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import type { Env } from '../config/env.schema.js';

export const LOGIN_LIMITS_REDIS = Symbol('LOGIN_LIMITS_REDIS');
export const LOGIN_LIMIT_PREFIX = 'vmp:login';

const MINUTE = 60;

/** Fixed windows, in seconds. They start at the first attempt. */
export const LOGIN_LIMITS = {
  /** Every attempt from one address, whatever the outcome. */
  ip: { points: 30, duration: 15 * MINUTE },
  /** Failed attempts for one email from one address. */
  emailAndIp: { points: 5, duration: 15 * MINUTE },
  /**
   * Failed attempts for one email from anywhere. Stops guessing spread over
   * many addresses. The price: someone with enough addresses (at least 10) can
   * use it up on purpose and block new sign-ins to that account for up to an
   * hour. People already signed in are not affected. See docs/authentication.md.
   */
  email: { points: 50, duration: 60 * MINUTE },
} as const;

type LimitName = keyof typeof LOGIN_LIMITS;

export interface LoginAttempt {
  emailAndIp: string;
  email: string;
}

/**
 * Limits sign-in attempts. Each attempt is counted before the password is
 * checked, with an atomic Redis increment, so parallel requests cannot slip
 * past a limit. Attempts that turn out not to be a wrong password are given
 * back afterwards.
 *
 * Without Redis, development and tests count in memory. Production refuses to
 * sign anyone in rather than run without shared limits.
 */
@Injectable()
export class LoginRateLimiter implements OnModuleDestroy {
  private readonly logger = new Logger(LoginRateLimiter.name);
  private readonly limiters: Record<LimitName, RateLimiterRedis>;
  private lastError: string | undefined;

  constructor(
    @Inject(LOGIN_LIMITS_REDIS) private readonly redis: Redis,
    config: ConfigService<Env, true>,
  ) {
    const production = config.get('NODE_ENV', { infer: true }) === 'production';
    const limiter = (name: LimitName) => {
      const options = { ...LOGIN_LIMITS[name], keyPrefix: `${LOGIN_LIMIT_PREFIX}:${name}` };
      return new RateLimiterRedis({
        ...options,
        storeClient: redis,
        rejectIfRedisNotReady: true,
        ...(production ? {} : { insuranceLimiter: new RateLimiterMemory(options) }),
      });
    };
    this.limiters = {
      ip: limiter('ip'),
      emailAndIp: limiter('emailAndIp'),
      email: limiter('email'),
    };

    const withoutRedis = production ? 'sign-in is refused' : 'counting in memory';
    redis.on('error', (error: Error) => {
      if (error.message === this.lastError) return;
      this.lastError = error.message;
      this.logger.error(`Login limits lost Redis, ${withoutRedis}: ${error.message}`);
    });
    redis.on('ready', () => {
      this.lastError = undefined;
    });
  }

  /**
   * Counts an attempt. Throws 429 when a limit is reached and 503 when the
   * limits cannot be checked. An attempt stopped by one limit does not count
   * towards the next, so one blocked address cannot use up the email's limit.
   */
  async start(ip: string | undefined, email: string): Promise<LoginAttempt> {
    const address = addressKey(ip);
    // Hashed so that Redis holds no email addresses.
    const account = createHash('sha256').update(email).digest('hex');
    const attempt = { emailAndIp: `${account}:${address}`, email: account };

    await this.count('ip', address);
    await this.count('emailAndIp', attempt.emailAndIp);
    await this.count('email', attempt.email);
    return attempt;
  }

  /** Gives an attempt back because the password was not wrong. */
  async giveBack(attempt: LoginAttempt): Promise<void> {
    try {
      await Promise.all([
        this.limiters.emailAndIp.reward(attempt.emailAndIp),
        this.limiters.email.reward(attempt.email),
      ]);
    } catch (error) {
      // Not worth failing a good sign-in: the count expires by itself.
      this.logger.warn(`Could not give a login attempt back: ${reason(error)}`);
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }

  private async count(name: LimitName, key: string): Promise<void> {
    try {
      await this.limiters[name].consume(key);
    } catch (error) {
      if (error instanceof RateLimiterRes) {
        throw new HttpException(
          {
            message: 'Too many sign-in attempts. Try again later.',
            code: API_ERROR_CODES.rateLimited,
            retryAfterSeconds: Math.max(1, Math.ceil(error.msBeforeNext / 1000)),
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      this.logger.error(`Login limits unavailable: ${reason(error)}`);
      throw new ServiceUnavailableException({
        message: 'Sign-in is temporarily unavailable',
        code: API_ERROR_CODES.authUnavailable,
      });
    }
  }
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
