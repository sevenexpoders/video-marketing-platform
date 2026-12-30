import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Redis } from 'ioredis';
import type { Env } from '../config/env.schema.js';
import { addressKey, RateLimits } from './rate-limits.js';

describe('addressKey', () => {
  it('keeps IPv4 addresses, also when written as IPv6', () => {
    expect(addressKey('203.0.113.7')).toBe('203.0.113.7');
    expect(addressKey('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('counts a whole IPv6 /64 as one address', () => {
    expect(addressKey('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2::/64');
    expect(addressKey('2001:db8:1:2::ffff')).toBe('2001:db8:1:2::/64');
    expect(addressKey('2001:0db8:0001:0002::1')).toBe('2001:db8:1:2::/64');
    expect(addressKey('2001:db8::1')).toBe('2001:db8:0:0::/64');
    expect(addressKey('::1')).toBe('0:0:0:0::/64');
  });

  it('puts everything else in one bucket', () => {
    expect(addressKey(undefined)).toBe('unknown');
    expect(addressKey('not an ip')).toBe('unknown');
  });
});

describe('RateLimits without Redis', () => {
  /** A client that never connects, as during an outage. */
  const downRedis = () =>
    ({
      status: 'reconnecting',
      on: () => undefined,
      defineCommand: () => undefined,
      disconnect: () => undefined,
    }) as unknown as Redis;
  const limits = (nodeEnv: string) =>
    new RateLimits(downRedis(), {
      get: (name: string) => ({ NODE_ENV: nodeEnv, REDIS_KEY_PREFIX: 'vmp' })[name],
    } as unknown as ConfigService<Env, true>);
  const rule = { points: 2, duration: 60 };
  const projects = {
    memoryFallback: false,
    unavailable: { message: 'Projects are temporarily unavailable', code: 'PROJECTS_UNAVAILABLE' },
  };

  it('keeps counting sign-in limits in memory outside production, as before', async () => {
    const limit = limits('development').create('auth:test', rule);
    await limit.count('k');
    await limit.count('k');
    await expect(limit.count('k')).rejects.toMatchObject({ status: 429 });
  });

  it.each(['development', 'test', 'production'])(
    'refuses with 503 and the given code, never in memory, when the fallback is off (%s)',
    async (nodeEnv) => {
      const limit = limits(nodeEnv).create('projects:test', rule, projects);
      for (let i = 0; i < 3; i++) {
        const refusal = await limit.count('k').catch((error: unknown) => error);
        expect(refusal).toBeInstanceOf(ServiceUnavailableException);
        expect((refusal as ServiceUnavailableException).getResponse()).toEqual({
          message: 'Projects are temporarily unavailable',
          code: 'PROJECTS_UNAVAILABLE',
        });
      }
    },
  );

  it('refuses sign-in limits in production with the sign-in code, as before', async () => {
    const refusal = await limits('production')
      .create('auth:test', rule)
      .count('k')
      .catch((error: unknown) => error);
    expect((refusal as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'AUTH_UNAVAILABLE',
    });
  });
});
