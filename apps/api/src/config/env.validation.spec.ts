import { validateEnv } from './env.validation.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5433/vmp',
  REDIS_URL: 'redis://localhost:6379',
};

describe('validateEnv', () => {
  it('applies defaults for optional variables', () => {
    const env = validateEnv(valid);
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.LOG_PRETTY).toBe(false);
    expect(env.CORS_ORIGINS).toEqual([]);
  });

  it('coerces and parses typed values', () => {
    const env = validateEnv({
      ...valid,
      PORT: '8080',
      LOG_PRETTY: 'true',
      CORS_ORIGINS: 'http://localhost:3000, https://app.example.com',
    });
    expect(env.PORT).toBe(8080);
    expect(env.LOG_PRETTY).toBe(true);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000', 'https://app.example.com']);
  });

  it('fails when required variables are missing', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL[\s\S]*REDIS_URL/);
  });

  it('rejects malformed values', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: 'mysql://x@y/z' })).toThrow(
      /DATABASE_URL: must be a postgresql/,
    );
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...valid, CORS_ORIGINS: 'not a url' })).toThrow(/CORS_ORIGINS/);
  });

  it('never echoes secret values in the error message', () => {
    const secret = 'postgresql-but-wrong-scheme-s3cr3t';
    expect(() => validateEnv({ ...valid, DATABASE_URL: secret })).toThrow();
    try {
      validateEnv({ ...valid, DATABASE_URL: secret });
    } catch (error) {
      expect((error as Error).message).not.toContain('s3cr3t');
    }
  });
});
