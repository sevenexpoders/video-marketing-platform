import { Injectable } from '@nestjs/common';
import { addressKey, emailKey, type Limit, RateLimits } from './rate-limits.js';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/**
 * Limits for registration and emailed links. Counted before any lookup and
 * never given back, so they reveal nothing about an address and hold under
 * parallel requests.
 */
@Injectable()
export class AccountRateLimiter {
  private readonly registerIp: Limit;
  private readonly emailRequestIp: Limit;
  private readonly recipient: Limit;
  private readonly linkIp: Limit;

  constructor(limits: RateLimits) {
    this.registerIp = limits.create('auth:register:ip', { points: 10, duration: HOUR });
    this.emailRequestIp = limits.create('auth:email-request:ip', {
      points: 10,
      duration: HOUR,
    });
    /** All kinds of email together, whoever asks for them. */
    this.recipient = limits.create('auth:recipient', { points: 3, duration: HOUR });
    this.linkIp = limits.create('auth:link:ip', { points: 10, duration: 15 * MINUTE });
  }

  async countRegistration(ip: string | undefined, email: string): Promise<void> {
    await this.registerIp.count(addressKey(ip));
    await this.recipient.count(emailKey(email));
  }

  async countEmailRequest(ip: string | undefined, email: string): Promise<void> {
    await this.emailRequestIp.count(addressKey(ip));
    await this.recipient.count(emailKey(email));
  }

  async countLinkUse(ip: string | undefined): Promise<void> {
    await this.linkIp.count(addressKey(ip));
  }
}
