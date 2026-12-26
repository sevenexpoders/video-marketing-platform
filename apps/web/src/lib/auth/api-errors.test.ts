import { describe, expect, it } from 'vitest';
import { describeAccountError, MESSAGES, readErrorReply, tooManyAttempts } from './api-errors';

const reply = (code: unknown, extra: object = {}) => ({
  status: 400,
  code,
  retryAfterSeconds: null,
  ...extra,
});

describe('describeAccountError', () => {
  it.each([
    ['INVALID_OR_EXPIRED_LINK', MESSAGES.invalidLink],
    ['INVALID_CREDENTIALS', MESSAGES.wrongPassword],
    ['AUTH_UNAVAILABLE', MESSAGES.unavailable],
    ['SOMETHING_NEW', MESSAGES.unavailable],
    [undefined, MESSAGES.unavailable],
  ])('explains %s', (code, message) => {
    expect(describeAccountError(reply(code))).toBe(message);
  });

  it('passes on what was wrong with a new password, and nothing else', () => {
    const tooCommon = 'This password is too common. Choose one that is harder to guess.';
    expect(
      describeAccountError(reply('VALIDATION_FAILED', { message: [`password: ${tooCommon}`] })),
    ).toBe(tooCommon);
    expect(
      describeAccountError(reply('VALIDATION_FAILED', { message: ['email: Invalid email'] })),
    ).toBe(MESSAGES.badRequest);
    expect(describeAccountError(reply('VALIDATION_FAILED', { message: 42 }))).toBe(
      MESSAGES.badRequest,
    );
  });

  it('says when to try again after a limit', () => {
    expect(describeAccountError(reply('RATE_LIMITED', { retryAfterSeconds: 61 }))).toBe(
      'Too many attempts. Try again in 2 minutes.',
    );
    expect(tooManyAttempts(30)).toBe('Too many attempts. Try again in 1 minute.');
    expect(tooManyAttempts(null)).toBe('Too many attempts. Try again in 15 minutes.');
  });
});

describe('readErrorReply', () => {
  it('reads code, message and Retry-After', async () => {
    const response = Response.json(
      { code: 'RATE_LIMITED', message: 'Too many' },
      { status: 429, headers: { 'Retry-After': '90' } },
    );
    await expect(readErrorReply(response)).resolves.toEqual({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many',
      retryAfterSeconds: 90,
    });
  });

  it('copes with a reply that is not JSON', async () => {
    const reply = await readErrorReply(new Response('<html>', { status: 502 }));
    expect(reply).toEqual({
      status: 502,
      code: undefined,
      message: undefined,
      retryAfterSeconds: null,
    });
  });
});
