import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './env';

describe('parseServerEnv', () => {
  it('applies defaults', () => {
    const env = parseServerEnv({});
    expect(env.API_INTERNAL_URL).toBe('http://localhost:4000');
    expect(env.DEV_AUTH_ROLE).toBeUndefined();
  });

  it('treats an empty DEV_AUTH_ROLE as unset', () => {
    expect(parseServerEnv({ DEV_AUTH_ROLE: '' }).DEV_AUTH_ROLE).toBeUndefined();
  });

  it('rejects malformed values', () => {
    expect(() => parseServerEnv({ API_INTERNAL_URL: 'not a url' })).toThrow(/API_INTERNAL_URL/);
    expect(() => parseServerEnv({ DEV_AUTH_ROLE: 'ROOT' })).toThrow(/DEV_AUTH_ROLE/);
  });
});
