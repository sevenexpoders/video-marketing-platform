import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  type CurrentSession,
  type LoginRequest,
  loginRequestSchema,
  type LoginResponse,
} from '@vmp/shared';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../common/auth/authenticated-user.js';
import { bearerToken } from '../common/auth/bearer-token.js';
import { SignedInUser } from '../common/auth/current-user.decorator.js';
import { Public } from '../common/auth/public.decorator.js';
import { AuthService } from './auth.service.js';
import { SessionService } from './session.service.js';

/** Called by the Next.js server, never directly by browsers. */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  /**
   * Signs in. A Bearer token sent along names the browser's previous session,
   * which ends when the sign-in succeeds.
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body({ schema: loginRequestSchema }) body: LoginRequest,
    @Req() request: Request,
  ): Promise<LoginResponse> {
    return this.auth.login(body, {
      ip: request.ip,
      previousToken: bearerToken(request.headers.authorization),
    });
  }

  @Get('me')
  me(@SignedInUser() user: AuthenticatedUser): CurrentSession {
    const { id, email, name, role, sessionExpiresAt } = user;
    return { user: { id, email, name, role }, expiresAt: sessionExpiresAt.toISOString() };
  }

  /** Ends the session the request was made with, and no other. */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@SignedInUser() user: AuthenticatedUser): Promise<void> {
    await this.sessions.end(user.sessionId);
  }
}
