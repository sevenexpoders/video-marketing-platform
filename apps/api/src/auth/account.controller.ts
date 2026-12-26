import { Body, Controller, HttpCode, HttpStatus, Ip, Post, Req } from '@nestjs/common';
import {
  EMAIL_REQUEST_ACCEPTED,
  type EmailRequest,
  emailRequestSchema,
  type LoginResponse,
  type RegisterRequest,
  registerRequestSchema,
  type ResetPasswordRequest,
  resetPasswordRequestSchema,
  type VerifyEmailRequest,
  verifyEmailRequestSchema,
} from '@vmp/shared';
import type { Request } from 'express';
import { bearerToken } from '../common/auth/bearer-token.js';
import { Public } from '../common/auth/public.decorator.js';
import { AccountService } from './account.service.js';

const accepted = { message: EMAIL_REQUEST_ACCEPTED };

/** Called by the Next.js server, never directly by browsers. */
@Controller('auth')
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(@Body({ schema: registerRequestSchema }) body: RegisterRequest, @Ip() ip: string) {
    await this.accounts.register(body, ip);
    return accepted;
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  async resendVerification(
    @Body({ schema: emailRequestSchema }) body: EmailRequest,
    @Ip() ip: string,
  ) {
    await this.accounts.resendVerification(body, ip);
    return accepted;
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(@Body({ schema: emailRequestSchema }) body: EmailRequest, @Ip() ip: string) {
    await this.accounts.forgotPassword(body, ip);
    return accepted;
  }

  /** Verifies the address and signs in, like POST /auth/login. */
  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  verifyEmail(
    @Body({ schema: verifyEmailRequestSchema }) body: VerifyEmailRequest,
    @Req() request: Request,
  ): Promise<LoginResponse> {
    return this.accounts.verifyEmail(body, {
      ip: request.ip,
      previousToken: bearerToken(request.headers.authorization),
    });
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @Body({ schema: resetPasswordRequestSchema }) body: ResetPasswordRequest,
    @Ip() ip: string,
  ): Promise<void> {
    await this.accounts.resetPassword(body, ip);
  }
}
