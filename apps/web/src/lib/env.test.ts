import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './env';

describe('parseServerEnv', () => {
  it('applies defaults outside production', () => {
    expect(parseServerEnv({})).toEqual({
      NODE_ENV: 'development',
      API_INTERNAL_URL: 'http://127.0.0.1:4000',
      WEB_APP_URL: 'http://localhost:3000',
      TRUSTED_PROXY_COUNT: 0,
    });
  });

  it('rejects malformed values', () => {
    expect(() => parseServerEnv({ API_INTERNAL_URL: 'not a url' })).toThrow(/API_INTERNAL_URL/);
    expect(() => parseServerEnv({ WEB_APP_URL: 'javascript:alert(1)' })).toThrow(/WEB_APP_URL/);
    expect(() => parseServerEnv({ TRUSTED_PROXY_COUNT: 'true' })).toThrow(/TRUSTED_PROXY_COUNT/);
  });

  it('requires an https address in production', () => {
    const production = (WEB_APP_URL?: string) =>
      parseServerEnv({ NODE_ENV: 'production', WEB_APP_URL });
    expect(() => production()).toThrow(/WEB_APP_URL/);
    expect(() => production('http://app.example.com')).toThrow(/WEB_APP_URL/);
    expect(production('https://app.example.com/').WEB_APP_URL).toBe('https://app.example.com');
    // Production builds can be tried out on this computer.
    expect(production('http://localhost:3000').WEB_APP_URL).toBe('http://localhost:3000');
  });
});
