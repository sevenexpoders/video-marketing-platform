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

  describe('in production', () => {
    const SECRET = 'web-internal-secret-canary-0123456789abcdef';
    const production = (values: Record<string, string | undefined>) =>
      parseServerEnv({
        NODE_ENV: 'production',
        WEB_APP_URL: 'https://app.example.com',
        INTERNAL_API_SECRET: SECRET,
        ...values,
      });

    it('requires an https API address unless the API runs on this computer', () => {
      expect(() => production({ API_INTERNAL_URL: 'http://api.example.com' })).toThrow(
        /API_INTERNAL_URL/,
      );
      expect(() => production({ API_INTERNAL_URL: 'http://10.0.0.5:4000' })).toThrow(
        /API_INTERNAL_URL/,
      );
      expect(production({ API_INTERNAL_URL: 'https://api.example.com' }).API_INTERNAL_URL).toBe(
        'https://api.example.com',
      );
      for (const local of ['http://127.0.0.1:4000', 'http://localhost:4000', 'http://[::1]:4000']) {
        expect(production({ API_INTERNAL_URL: local }).API_INTERNAL_URL).toBe(local);
      }
      // The default points at this computer, so it stays valid.
      expect(production({}).API_INTERNAL_URL).toBe('http://127.0.0.1:4000');
      expect(() => production({ API_INTERNAL_URL: 'ftp://api.example.com' })).toThrow(
        /API_INTERNAL_URL/,
      );
    });

    it('requires INTERNAL_API_SECRET unless the API runs on this computer', () => {
      const remote = { API_INTERNAL_URL: 'https://api.example.com' };
      expect(() => production({ ...remote, INTERNAL_API_SECRET: undefined })).toThrow(
        /INTERNAL_API_SECRET/,
      );
      expect(production(remote).INTERNAL_API_SECRET).toBe(SECRET);
      expect(
        production({ API_INTERNAL_URL: 'http://127.0.0.1:4000', INTERNAL_API_SECRET: undefined })
          .INTERNAL_API_SECRET,
      ).toBeUndefined();
    });
  });

  it('refuses a malformed secret without showing it', () => {
    for (const bad of ['', 'short', `${'x'.repeat(40)} space`, `${'x'.repeat(40)}\r\nX: 1`]) {
      try {
        parseServerEnv({ INTERNAL_API_SECRET: bad });
        expect.unreachable();
      } catch (error) {
        expect((error as Error).message).toMatch(/INTERNAL_API_SECRET/);
        if (bad) expect((error as Error).message).not.toContain(bad);
      }
    }
  });
});
