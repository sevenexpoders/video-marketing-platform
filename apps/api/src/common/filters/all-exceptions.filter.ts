import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  /** Machine-readable reason, one of API_ERROR_CODES in @vmp/shared. */
  code?: string;
  path: string;
  requestId?: string;
  timestamp: string;
}

interface RequestLike {
  url?: string;
  originalUrl?: string;
  id?: string | number;
}

/**
 * Turns every thrown error into one consistent JSON shape. Expected HTTP
 * errors keep their status and message. Anything else becomes a generic
 * 500 so internal details never reach the client; the full error is logged.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<RequestLike>();
    const response: unknown = ctx.getResponse();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (exception instanceof HttpException && isHealthCheckResult(exception.getResponse())) {
      // Terminus reports failed checks as a 503 carrying the health result.
      // Keep that body as-is so callers see which dependency is down.
      httpAdapter.reply(response, exception.getResponse(), status);
      return;
    }

    const { error, message, code, retryAfterSeconds } = describe(exception, status);

    if (status >= 500) {
      this.logger.error(
        // Without the query string, which can carry secrets.
        { err: exception, path: (request.originalUrl ?? request.url)?.split('?')[0] },
        'Unhandled exception',
      );
    }

    const body: ErrorResponseBody = {
      statusCode: status,
      error,
      message,
      ...(code === undefined ? {} : { code }),
      path: request.originalUrl ?? request.url ?? '',
      timestamp: new Date().toISOString(),
    };
    if (request.id !== undefined) {
      body.requestId = String(request.id);
    }

    if (retryAfterSeconds !== undefined) {
      httpAdapter.setHeader(response, 'Retry-After', String(retryAfterSeconds));
    }
    httpAdapter.reply(response, body, status);
  }
}

function isHealthCheckResult(payload: unknown): boolean {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'status' in payload &&
    'details' in payload &&
    typeof (payload as { details: unknown }).details === 'object'
  );
}

interface ErrorDetails {
  error: string;
  message: string | string[];
  code?: string;
  retryAfterSeconds?: number;
}

function describe(exception: unknown, status: number): ErrorDetails {
  const fallbackError = statusText(status);

  if (!(exception instanceof HttpException)) {
    return { error: fallbackError, message: 'Internal server error' };
  }

  const payload = exception.getResponse();
  if (typeof payload === 'string') {
    return { error: fallbackError, message: payload };
  }

  const record = payload as Record<string, unknown>;
  const message =
    typeof record.message === 'string' || Array.isArray(record.message)
      ? (record.message as string | string[])
      : exception.message;
  const error = typeof record.error === 'string' ? record.error : fallbackError;
  return {
    error,
    message,
    ...(typeof record.code === 'string' ? { code: record.code } : {}),
    ...(typeof record.retryAfterSeconds === 'number'
      ? { retryAfterSeconds: record.retryAfterSeconds }
      : {}),
  };
}

function statusText(status: number): string {
  const name = HttpStatus[status] as string | undefined;
  if (!name) return 'Error';
  return name
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
