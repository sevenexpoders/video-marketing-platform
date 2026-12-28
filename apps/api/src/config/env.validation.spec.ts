import { validateEnv } from './env.validation.js';

const valid = {
  NODE_ENV: 'development',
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
    expect(env.HOST).toBe('127.0.0.1');
    expect(env.TRUST_PROXY).toEqual([]);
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

  it('requires NODE_ENV, so production rules cannot be skipped by accident', () => {
    expect(() => validateEnv({ ...valid, NODE_ENV: undefined })).toThrow(/NODE_ENV/);
  });

  it('accepts only explicit proxy addresses', () => {
    expect(validateEnv({ ...valid, TRUST_PROXY: 'loopback, 10.0.0.0/8,::1' }).TRUST_PROXY).toEqual([
      'loopback',
      '10.0.0.0/8',
      '::1',
    ]);
    for (const value of ['true', '*', '1', '0.0.0.0/0', '::/0', '10.0.0.0/33', '10.0.0.0/8/1']) {
      expect(() => validateEnv({ ...valid, TRUST_PROXY: value })).toThrow(/TRUST_PROXY/);
    }
  });

  it('rejects malformed values', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: 'mysql://x@y/z' })).toThrow(
      /DATABASE_URL: must be a postgresql/,
    );
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...valid, CORS_ORIGINS: 'not a url' })).toThrow(/CORS_ORIGINS/);
  });

  it('prefixes rate-limit keys with vmp unless told otherwise', () => {
    expect(validateEnv(valid).REDIS_KEY_PREFIX).toBe('vmp');
    expect(validateEnv({ ...valid, REDIS_KEY_PREFIX: 'vmp-test' }).REDIS_KEY_PREFIX).toBe(
      'vmp-test',
    );
    for (const bad of ['', 'VMP', 'vmp:x', '-vmp', 'x'.repeat(33)]) {
      expect(() => validateEnv({ ...valid, REDIS_KEY_PREFIX: bad })).toThrow(/REDIS_KEY_PREFIX/);
    }
  });

  describe('email settings', () => {
    const production = {
      ...valid,
      NODE_ENV: 'production',
      WEB_APP_URL: 'https://app.example.com/',
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 'key',
      MAIL_FROM: 'App <accounts@example.com>',
    };

    it('prints emails to the terminal by default, outside production', () => {
      const env = validateEnv(valid);
      expect(env.EMAIL_PROVIDER).toBe('console');
      expect(env.WEB_APP_URL).toBe('http://localhost:3000');
    });

    it('needs a real provider and an https address in production', () => {
      expect(validateEnv(production).WEB_APP_URL).toBe('https://app.example.com');
      for (const [name, value] of [
        ['EMAIL_PROVIDER', undefined],
        ['EMAIL_PROVIDER', 'console'],
        ['RESEND_API_KEY', undefined],
        ['MAIL_FROM', undefined],
        ['MAIL_FROM', 'App <a@b.co>\r\nBcc: x@y.co'],
        ['WEB_APP_URL', undefined],
        ['WEB_APP_URL', 'http://app.example.com'],
      ] as const) {
        expect(() => validateEnv({ ...production, [name]: value })).toThrow(new RegExp(name));
      }
    });

    it('needs a Brevo key and sender for EMAIL_PROVIDER=brevo, in production and elsewhere', () => {
      const brevo = {
        ...production,
        EMAIL_PROVIDER: 'brevo',
        RESEND_API_KEY: undefined,
        BREVO_API_KEY: 'xkeysib-secret-canary',
      };
      expect(validateEnv(brevo).EMAIL_PROVIDER).toBe('brevo');
      for (const env of [brevo, { ...brevo, NODE_ENV: 'development' }]) {
        for (const [name, value] of [
          ['BREVO_API_KEY', undefined],
          ['BREVO_API_KEY', '   '],
          ['MAIL_FROM', undefined],
          ['MAIL_FROM', `${'n'.repeat(71)} <accounts@example.com>`],
        ] as const) {
          expect(() => validateEnv({ ...env, [name]: value })).toThrow(new RegExp(name));
        }
      }
      expect(
        validateEnv({ ...brevo, MAIL_FROM: `${'n'.repeat(70)} <a@example.com>` }),
      ).toBeTruthy();
      // A Resend key does not stand in for a Brevo one, and errors never show the key.
      try {
        validateEnv({
          ...brevo,
          BREVO_API_KEY: undefined,
          RESEND_API_KEY: 'xkeysib-secret-canary',
        });
        expect.unreachable();
      } catch (error) {
        expect((error as Error).message).toMatch(/BREVO_API_KEY/);
        expect((error as Error).message).not.toContain('canary');
      }
    });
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

describe('INTERNAL_API_SECRET', () => {
  const SECRET = 'a'.repeat(31) + 'secret-canary-0123456789';
  const production = {
    ...valid,
    NODE_ENV: 'production',
    WEB_APP_URL: 'https://app.example.com',
    EMAIL_PROVIDER: 'resend',
    RESEND_API_KEY: 'key',
    MAIL_FROM: 'App <accounts@example.com>',
  };

  const PUBLIC_HOSTS = [
    '0.0.0.0',
    '::',
    '10.0.0.5',
    '127.0.0.2',
    '::ffff:127.0.0.1',
    'api.internal',
    'LOCALHOST',
  ];
  const LOOPBACK = ['127.0.0.1', '::1', 'localhost'];
  const everyEnvironment = [
    ['development', valid],
    ['test', { ...valid, NODE_ENV: 'test' }],
    ['production', production],
  ] as const;

  it('is optional on the default loopback HOST, as in local development', () => {
    expect(validateEnv(valid).HOST).toBe('127.0.0.1');
    expect(validateEnv(valid).INTERNAL_API_SECRET).toBeUndefined();
  });

  it.each(everyEnvironment)(
    'is required in %s when the API listens beyond this computer',
    (_name, base) => {
      for (const HOST of PUBLIC_HOSTS) {
        expect(() => validateEnv({ ...base, HOST })).toThrow(/INTERNAL_API_SECRET/);
        expect(validateEnv({ ...base, HOST, INTERNAL_API_SECRET: SECRET })).toMatchObject({
          HOST,
          INTERNAL_API_SECRET: SECRET,
        });
      }
    },
  );

  it.each(everyEnvironment)(
    'is not required in %s on a loopback HOST, which nobody else can reach',
    (_name, base) => {
      for (const HOST of LOOPBACK) {
        expect(validateEnv({ ...base, HOST }).INTERNAL_API_SECRET).toBeUndefined();
      }
    },
  );

  it('keeps the other production rules on a public HOST with the secret', () => {
    const publicApi = { ...production, HOST: '0.0.0.0', INTERNAL_API_SECRET: SECRET };
    expect(validateEnv(publicApi).HOST).toBe('0.0.0.0');
    expect(() => validateEnv({ ...publicApi, EMAIL_PROVIDER: 'console' })).toThrow(
      /EMAIL_PROVIDER/,
    );
    expect(() => validateEnv({ ...publicApi, WEB_APP_URL: 'http://app.example.com' })).toThrow(
      /WEB_APP_URL/,
    );
  });

  it('refuses short, empty or header-unsafe secrets, without showing them', () => {
    for (const bad of [
      '',
      'x'.repeat(31),
      `${SECRET} space`,
      `${SECRET}\r\nX-Evil: 1`,
      'é'.repeat(40),
    ]) {
      try {
        validateEnv({ ...valid, INTERNAL_API_SECRET: bad });
        expect.unreachable();
      } catch (error) {
        const message = (error as Error).message;
        expect(message).toMatch(/INTERNAL_API_SECRET/);
        if (bad) expect(message).not.toContain(bad);
      }
    }
    expect(validateEnv({ ...valid, INTERNAL_API_SECRET: 'x'.repeat(256) })).toBeTruthy();
    expect(() => validateEnv({ ...valid, INTERNAL_API_SECRET: 'x'.repeat(257) })).toThrow(
      /INTERNAL_API_SECRET/,
    );
  });
});
