import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { API_ERROR_CODES, INTERNAL_REQUEST_HEADERS } from '@vmp/shared';
import type { Request } from 'express';
import type { Env } from '../../config/env.schema.js';
import { OPEN_TO_HOSTING } from './open-to-hosting.decorator.js';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/**
 * Lets only the Next.js server use the API. Runs before AuthGuard.
 *
 * With INTERNAL_API_SECRET set, a request must carry it in the
 * x-vmp-internal-secret header, except on routes marked @OpenToHosting()
 * (only the liveness check). Only such a request may name the visitor's address in
 * x-vmp-client-ip, which then becomes `request.ip` for the rate limits.
 * Without a valid secret that header is never believed.
 *
 * Without INTERNAL_API_SECRET (development, tests, or production with a
 * loopback HOST, see env.schema.ts) nothing is refused, and the client
 * address comes from TRUST_PROXY and X-Forwarded-For as before.
 *
 * The secret is compared as SHA-256 digests with timingSafeEqual: equal
 * lengths, and the time taken says nothing about how much of it matched.
 */
@Injectable()
export class InternalRequestGuard implements CanActivate {
  private readonly secretDigest: Buffer | null;

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService<Env, true>,
  ) {
    const secret = config.get('INTERNAL_API_SECRET', { infer: true });
    this.secretDigest = secret ? digest(secret) : null;
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http' || this.secretDigest === null) return true;

    const request = context.switchToHttp().getRequest<Request>();
    if (this.hasValidSecret(request)) {
      useClientIp(request);
      return true;
    }

    const openToHosting = this.reflector.getAllAndOverride<boolean | undefined>(OPEN_TO_HOSTING, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (openToHosting === true) return true;

    throw new ForbiddenException({
      message: 'This API only answers its own web server',
      code: API_ERROR_CODES.internalRequestRequired,
    });
  }

  private hasValidSecret(request: Request): boolean {
    // A repeated header arrives joined with ", " and never matches.
    const presented = request.headers[INTERNAL_REQUEST_HEADERS.secret];
    return (
      typeof presented === 'string' &&
      this.secretDigest !== null &&
      timingSafeEqual(digest(presented), this.secretDigest)
    );
  }
}

/** Takes the visitor's address from an authenticated request, if it is a valid one. */
function useClientIp(request: Request): void {
  const named = request.headers[INTERNAL_REQUEST_HEADERS.clientIp];
  const address = typeof named === 'string' ? named.trim() : '';
  if (isIP(address) === 0) return;
  // Express defines `ip` as a getter on the prototype; this request gets its own value.
  Object.defineProperty(request, 'ip', { value: address, configurable: true, enumerable: true });
}
