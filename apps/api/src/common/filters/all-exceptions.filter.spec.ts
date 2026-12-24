import {
  type ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  ServiceUnavailableException,
  Logger,
} from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { AllExceptionsFilter, type ErrorResponseBody } from './all-exceptions.filter.js';

function setup() {
  const reply = vi.fn();
  const setHeader = vi.fn();
  const adapterHost = { httpAdapter: { reply, setHeader } } as unknown as HttpAdapterHost;
  const filter = new AllExceptionsFilter(adapterHost);
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: '/api/things', id: 'req-1' }),
      getResponse: () => ({}),
    }),
  } as unknown as ArgumentsHost;
  const body = (): ErrorResponseBody => reply.mock.calls[0]?.[1] as ErrorResponseBody;
  return { filter, host, reply, setHeader, body };
}

describe('AllExceptionsFilter', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps status and message of HTTP exceptions', () => {
    const { filter, host, reply, body } = setup();
    filter.catch(new ForbiddenException('Not allowed'), host);

    expect(reply.mock.calls[0]?.[2]).toBe(403);
    expect(body()).toMatchObject({
      statusCode: 403,
      error: 'Forbidden',
      message: 'Not allowed',
      path: '/api/things',
      requestId: 'req-1',
    });
  });

  it('passes the error code and retry delay on', () => {
    const { filter, host, setHeader, body } = setup();
    const payload = { message: 'Slow down', code: 'RATE_LIMITED', retryAfterSeconds: 90 };
    filter.catch(new HttpException(payload, 429), host);

    expect(body()).toMatchObject({ statusCode: 429, message: 'Slow down', code: 'RATE_LIMITED' });
    expect(setHeader).toHaveBeenCalledWith(expect.anything(), 'Retry-After', '90');
  });

  it('keeps validation message lists', () => {
    const { filter, host, body } = setup();
    filter.catch(new BadRequestException(['email: Invalid email address']), host);

    expect(body().statusCode).toBe(400);
    expect(body().message).toEqual(['email: Invalid email address']);
  });

  it('hides internal error details and logs them', () => {
    const { filter, host, reply, body } = setup();
    filter.catch(new Error('connection string postgres://secret leaked'), host);

    expect(reply.mock.calls[0]?.[2]).toBe(500);
    expect(body().message).toBe('Internal server error');
    expect(body().error).toBe('Internal Server Error');
    expect(JSON.stringify(body())).not.toContain('secret');
    expect(errorSpy).toHaveBeenCalledOnce();
  });

  it('passes health-check results through unchanged', () => {
    const { filter, host, reply } = setup();
    const result = {
      status: 'error',
      info: {},
      error: { database: { status: 'down' } },
      details: { database: { status: 'down' } },
    };
    filter.catch(new ServiceUnavailableException(result), host);

    expect(reply).toHaveBeenCalledWith(expect.anything(), result, 503);
  });
});
