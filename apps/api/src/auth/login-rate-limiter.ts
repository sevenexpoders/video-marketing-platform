import { Injectable } from '@nestjs/common';
import { addressKey, emailKey, type Limit, RateLimits } from './rate-limits.js';

const MINUTE = 60;

const LOGIN_LIMITS = {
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

export interface LoginAttempt {
  emailAndIp: string;
  email: string;
}

/**
 * Limits password guesses, at sign-in and at email verification alike. Attempts
 * that turn out not to be a failed sign-in are given back afterwards.
 */
@Injectable()
export class LoginRateLimiter {
  private readonly ip: Limit;
  private readonly emailAndIp: Limit;
  private readonly email: Limit;

  constructor(limits: RateLimits) {
    this.ip = limits.create('login:ip', LOGIN_LIMITS.ip);
    this.emailAndIp = limits.create('login:emailAndIp', LOGIN_LIMITS.emailAndIp);
    this.email = limits.create('login:email', LOGIN_LIMITS.email);
  }

  /**
   * Counts an attempt. One stopped by a limit does not count towards the next,
   * so a blocked address cannot use up the email's limit.
   */
  async start(ip: string | undefined, email: string): Promise<LoginAttempt> {
    const address = addressKey(ip);
    const account = emailKey(email);
    const attempt = { emailAndIp: `${account}:${address}`, email: account };
    await this.ip.count(address);
    await this.emailAndIp.count(attempt.emailAndIp);
    await this.email.count(attempt.email);
    return attempt;
  }

  /** Gives an attempt back because it was not a failed sign-in. */
  async giveBack(attempt: LoginAttempt): Promise<void> {
    await Promise.all([
      this.emailAndIp.giveBack(attempt.emailAndIp),
      this.email.giveBack(attempt.email),
    ]);
  }
}
