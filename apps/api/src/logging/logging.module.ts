import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import type { Env } from '../config/env.schema.js';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

/** Reuses a well-formed incoming X-Request-Id, otherwise makes a new one. */
export function requestIdFor(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers['x-request-id'];
  const id =
    typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}

interface LoggedRequest {
  id: unknown;
  method: string;
  url: string;
  remoteAddress?: string;
  headers: Record<string, unknown>;
}

/**
 * What a request log line contains. A list of what to keep, not of what to
 * hide: other headers, query strings and bodies can carry secrets.
 */
const serializers = {
  req: ({ id, method, url, remoteAddress, headers }: LoggedRequest) => ({
    id,
    method,
    url: url.split('?')[0],
    remoteAddress,
    userAgent: headers['user-agent'],
  }),
  res: ({ statusCode }: { statusCode: number }) => ({ statusCode }),
};

/** Second line of defence, for log calls elsewhere in the code. */
const REDACT = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'req.headers["x-vmp-internal-secret"]',
    'res.headers["set-cookie"]',
    ...['password', 'passwordHash', 'token', 'tokenHash'].flatMap((field) => [field, `*.${field}`]),
  ],
  censor: '[redacted]',
};

/** Shared with the tests that check nothing secret is logged. */
export const PINO_HTTP_OPTIONS = {
  genReqId: requestIdFor,
  serializers,
  redact: REDACT,
  autoLogging: {
    ignore: (req: IncomingMessage) => req.url === '/api/health/live',
  },
};

/**
 * Structured JSON logging with pino. Every request gets a request id, which
 * is echoed in the X-Request-Id response header and in error responses.
 * Only chosen request details are logged, and credentials are redacted.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', { infer: true }),
          ...PINO_HTTP_OPTIONS,
          ...(config.get('LOG_PRETTY', { infer: true })
            ? { transport: { target: 'pino-pretty', options: { singleLine: true } } }
            : {}),
        },
      }),
    }),
  ],
})
export class LoggingModule {}
