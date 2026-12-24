import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis, type RedisOptions } from 'ioredis';
import type { Env } from '../config/env.schema.js';
import { redisConnectionFromUrl } from '../queue/redis-connection.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LOGIN_LIMITS_REDIS, LoginRateLimiter } from './login-rate-limiter.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    SessionService,
    LoginRateLimiter,
    {
      // Separate from BullMQ's connection, which waits for Redis forever. This
      // one gives up quickly, so a sign-in never hangs during an outage.
      provide: LOGIN_LIMITS_REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        new Redis({
          ...(redisConnectionFromUrl(config.get('REDIS_URL', { infer: true })) as RedisOptions),
          enableOfflineQueue: false,
          maxRetriesPerRequest: 0,
          connectTimeout: 5_000,
          commandTimeout: 1_000,
        }),
    },
  ],
  exports: [SessionService],
})
export class AuthModule {}
