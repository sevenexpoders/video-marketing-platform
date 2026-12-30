import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis, type RedisOptions } from 'ioredis';
import type { Env } from '../config/env.schema.js';
import { redisConnectionFromUrl } from '../queue/redis-connection.js';
import { EmailModule } from '../email/email.module.js';
import { AccountController } from './account.controller.js';
import { AccountRateLimiter } from './account-rate-limiter.js';
import { AccountService } from './account.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LinkTokenService } from './link-token.service.js';
import { LoginRateLimiter } from './login-rate-limiter.js';
import { PasswordService } from './password.service.js';
import { AUTH_REDIS, RateLimits } from './rate-limits.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [EmailModule],
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    AccountService,
    LinkTokenService,
    AccountRateLimiter,
    RateLimits,
    PasswordService,
    SessionService,
    LoginRateLimiter,
    {
      // Separate from BullMQ's connection, which waits for Redis forever. This
      // one gives up quickly, so a request never hangs during an outage.
      provide: AUTH_REDIS,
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
  // RateLimits: also counts project changes (ProjectsModule), on the same Redis.
  exports: [SessionService, RateLimits],
})
export class AuthModule {}
