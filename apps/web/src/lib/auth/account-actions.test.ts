import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const LINK_TOKEN = 'ab'.repeat(32);
const SESSION_TOKEN = 'S'.repeat(43);
const OLD_TOKEN = 'O'.repeat(43);
const PASSWORD = 'violet kettle orbit';
const EXPIRES = '2030-01-01T00:00:00.000Z';
const SECRETS = /violet kettle|(ab){32}|S{43}|O{43}/;

const requestHeaders = new Map<string, string>();
const jar = { get: vi.fn(), set: vi.fn() };
const fetchMock = vi.fn();

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (name: string) => requestHeaders.get(name) ?? null }),
  cookies: async () => jar,
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const sent = (call = 0) => {
  const [url, init] = fetchMock.mock.calls[call] as [URL, RequestInit];
  return {
    path: url.pathname,
    body: JSON.parse(String(init.body)) as Record<string, unknown>,
    headers: init.headers as Record<string, string>,
  };
};
const reply = (status: number, body: object | null = null, headers = {}) =>
  body ? Response.json(body, { status, headers }) : new Response(null, { status, headers });
const session = (role = 'CUSTOMER') =>
  Response.json({
    token: SESSION_TOKEN,
    expiresAt: EXPIRES,
    user: { id: crypto.randomUUID(), email: 'ada@example.test', name: null, role },
  });

async function load(env: Record<string, string> = {}) {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return import('./account-actions');
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  requestHeaders.set('origin', 'http://localhost:3000');
});

afterEach(() => {
  expect(JSON.stringify(errorLog.mock.calls)).not.toMatch(SECRETS);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  requestHeaders.clear();
  for (const mock of [jar.get, jar.set, fetchMock]) mock.mockReset();
});

describe.each([undefined, 'null', 'https://evil.example', 'http://localhost:3001'])(
  'with Origin %s',
  (origin) => {
    beforeEach(() => {
      if (origin) requestHeaders.set('origin', origin);
      else requestHeaders.delete('origin');
    });

    it('every account action refuses before doing anything', async () => {
      const actions = await load();
      const states = [
        await actions.registerAccount({}, form({ email: 'a@b.co', password: PASSWORD })),
        await actions.resendVerificationEmail({}, form({ email: 'a@b.co' })),
        await actions.requestPasswordReset({}, form({ email: 'a@b.co' })),
        await actions.verifyEmail({ token: LINK_TOKEN, password: PASSWORD }),
        await actions.resetPassword({ token: LINK_TOKEN, password: PASSWORD }),
      ];
      for (const state of states) expect(state.error).toMatch(/did not come from our website/);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(jar.set).not.toHaveBeenCalled();
    });
  },
);

describe('registerAccount', () => {
  it('registers and opens the check-email page', async () => {
    const { registerAccount } = await load();
    fetchMock.mockResolvedValue(reply(202, { message: 'accepted' }));
    await expect(
      registerAccount({}, form({ name: ' Ada ', email: ' Ada@Example.test ', password: PASSWORD })),
    ).rejects.toThrow(/^REDIRECT \/check-email$/);
    expect(sent()).toMatchObject({
      path: '/api/auth/register',
      body: { name: 'Ada', email: 'ada@example.test', password: PASSWORD },
    });
  });

  it('leaves out an empty name and never sends a role', async () => {
    const { registerAccount } = await load();
    fetchMock.mockResolvedValue(reply(202, {}));
    await expect(
      registerAccount({}, form({ name: '', email: 'a@b.co', password: PASSWORD, role: 'ADMIN' })),
    ).rejects.toThrow('REDIRECT');
    expect(sent().body).toEqual({ email: 'a@b.co', password: PASSWORD });
  });

  it.each([
    ['short', /at least 12/],
    ['Summer2026!!', /too common/],
    ['Password1234', /too common/],
  ])('refuses the password %s without calling the API', async (password, message) => {
    const { registerAccount } = await load();
    const state = await registerAccount({}, form({ email: 'a@b.co', password }));
    expect(state.fieldErrors?.password).toMatch(message);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.stringify(state)).not.toContain(password);
  });

  it('keeps the typed name and email, never the password', async () => {
    const { registerAccount } = await load();
    const state = await registerAccount(
      {},
      form({ name: 'Ada', email: 'nope', password: PASSWORD }),
    );
    expect(state.fieldErrors?.email).toMatch(/valid email/);
    expect(state.values).toEqual({ name: 'Ada', email: 'nope' });
    expect(JSON.stringify(state)).not.toContain(PASSWORD);
  });

  it.each([
    [reply(429, { code: 'RATE_LIMITED' }, { 'Retry-After': '3600' }), /in 60 minutes/],
    [reply(503, { code: 'AUTH_UNAVAILABLE' }), /temporarily unavailable/],
    [reply(500), /temporarily unavailable/],
  ])('explains a failed registration', async (response, message) => {
    const { registerAccount } = await load();
    fetchMock.mockResolvedValue(response);
    const state = await registerAccount({}, form({ email: 'a@b.co', password: PASSWORD }));
    expect(state.error).toMatch(message);
    expect(JSON.stringify(state)).not.toContain(PASSWORD);
  });

  it('passes the visitor address on only behind a trusted proxy', async () => {
    requestHeaders.set('x-forwarded-for', '1.1.1.1, 203.0.113.7');
    fetchMock.mockImplementation(async () => reply(202, {}));
    const direct = await load();
    await expect(
      direct.registerAccount({}, form({ email: 'a@b.co', password: PASSWORD })),
    ).rejects.toThrow('REDIRECT');
    expect(sent().headers).not.toHaveProperty('X-Forwarded-For');

    fetchMock.mockClear();
    const proxied = await load({ TRUSTED_PROXY_COUNT: '1' });
    await expect(
      proxied.registerAccount({}, form({ email: 'a@b.co', password: PASSWORD })),
    ).rejects.toThrow('REDIRECT');
    expect(sent().headers['X-Forwarded-For']).toBe('203.0.113.7');
    expect(sent().headers['x-vmp-client-ip']).toBe('203.0.113.7');
    expect(sent().headers).not.toHaveProperty('x-vmp-internal-secret');
  });
});

describe.each([
  ['resendVerificationEmail', '/api/auth/resend-verification'],
  ['requestPasswordReset', '/api/auth/forgot-password'],
] as const)('%s', (name, path) => {
  it('answers the same for every address', async () => {
    const actions = await load();
    fetchMock.mockImplementation(async () => reply(202, {}));
    const first = await actions[name]({}, form({ email: ' Ada@Example.test ' }));
    const second = await actions[name]({}, form({ email: 'nobody@example.test' }));
    expect(sent()).toMatchObject({ path, body: { email: 'ada@example.test' } });
    expect(first).toEqual(second);
    expect(first.notice).toMatch(/If this address can receive email/);
  });

  it('refuses an invalid address without calling the API', async () => {
    const actions = await load();
    const state = await actions[name]({}, form({ email: 'nope' }));
    expect(state.fieldErrors?.email).toMatch(/valid email/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains a limit', async () => {
    const actions = await load();
    fetchMock.mockResolvedValue(reply(429, { code: 'RATE_LIMITED' }, { 'Retry-After': '120' }));
    const state = await actions[name]({}, form({ email: 'a@b.co' }));
    expect(state.error).toMatch(/in 2 minutes/);
    expect(state.notice).toBeUndefined();
  });
});

describe('verifyEmail', () => {
  it('verifies, stores the session in an HttpOnly cookie and opens the dashboard', async () => {
    const { verifyEmail } = await load();
    fetchMock.mockResolvedValue(session());
    await expect(verifyEmail({ token: LINK_TOKEN, password: PASSWORD })).rejects.toThrow(
      /^REDIRECT \/dashboard$/,
    );
    expect(sent()).toMatchObject({
      path: '/api/auth/verify-email',
      body: { token: LINK_TOKEN, password: PASSWORD },
    });
    expect(sent().headers).not.toHaveProperty('Authorization');
    expect(jar.set).toHaveBeenCalledExactlyOnceWith(
      'vmp_session',
      SESSION_TOKEN,
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/' }),
    );
  });

  it('opens the admin area for admins and names the session it replaces', async () => {
    const { verifyEmail } = await load();
    jar.get.mockReturnValue({ value: OLD_TOKEN });
    fetchMock.mockResolvedValue(session('ADMIN'));
    await expect(verifyEmail({ token: LINK_TOKEN, password: PASSWORD })).rejects.toThrow(
      /^REDIRECT \/admin$/,
    );
    expect(sent().headers.Authorization).toBe(`Bearer ${OLD_TOKEN}`);
  });

  it.each([
    [reply(401, { code: 'INVALID_CREDENTIALS' }), /Incorrect password/],
    [reply(400, { code: 'INVALID_OR_EXPIRED_LINK' }), /invalid, already used or expired/],
    [reply(429, { code: 'RATE_LIMITED' }, { 'Retry-After': '900' }), /in 15 minutes/],
    [reply(503, { code: 'AUTH_UNAVAILABLE' }), /temporarily unavailable/],
  ])('explains a failed verification without signing in', async (response, message) => {
    const { verifyEmail } = await load();
    fetchMock.mockResolvedValue(response);
    const state = await verifyEmail({ token: LINK_TOKEN, password: PASSWORD });
    expect(state.error).toMatch(message);
    expect(jar.set).not.toHaveBeenCalled();
    expect(JSON.stringify(state)).not.toMatch(SECRETS);
  });

  it('refuses a malformed token or a missing password without calling the API', async () => {
    const { verifyEmail } = await load();
    expect((await verifyEmail({ token: 'x', password: PASSWORD })).error).toMatch(/invalid/);
    expect((await verifyEmail({ token: LINK_TOKEN, password: '' })).fieldErrors?.password).toMatch(
      /Enter your password/,
    );
    expect(
      (await verifyEmail(null as unknown as { token: string; password: string })).error,
    ).toMatch(/invalid/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains an unreachable API or a bad reply', async () => {
    const { verifyEmail } = await load();
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect((await verifyEmail({ token: LINK_TOKEN, password: PASSWORD })).error).toMatch(
      /temporarily unavailable/,
    );
    fetchMock.mockResolvedValueOnce(Response.json({ token: 1 }));
    expect((await verifyEmail({ token: LINK_TOKEN, password: PASSWORD })).error).toMatch(
      /temporarily unavailable/,
    );
    expect(jar.set).not.toHaveBeenCalled();
  });
});

describe('resetPassword', () => {
  it('sets the password, clears this browser’s ended session and opens sign-in', async () => {
    const { resetPassword } = await load();
    fetchMock.mockResolvedValue(reply(204));
    await expect(resetPassword({ token: LINK_TOKEN, password: PASSWORD })).rejects.toThrow(
      /^REDIRECT \/login\?reset=done$/,
    );
    expect(sent()).toMatchObject({
      path: '/api/auth/reset-password',
      body: { token: LINK_TOKEN, password: PASSWORD },
    });
    expect(jar.set).toHaveBeenCalledExactlyOnceWith(
      'vmp_session',
      '',
      expect.objectContaining({ maxAge: 0, httpOnly: true }),
    );
  });

  it.each(['short', 'summer2026!!', 'P@ssw0rd12345'])(
    'refuses the new password %s without calling the API',
    async (password) => {
      const { resetPassword } = await load();
      const state = await resetPassword({ token: LINK_TOKEN, password });
      expect(state.fieldErrors?.password).toBeTruthy();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    [reply(400, { code: 'INVALID_OR_EXPIRED_LINK' }), /invalid, already used or expired/],
    [
      reply(400, {
        code: 'VALIDATION_FAILED',
        message: ['password: This password is too common. Choose one that is harder to guess.'],
      }),
      /too common/,
    ],
    [reply(503, { code: 'AUTH_UNAVAILABLE' }), /temporarily unavailable/],
  ])('explains a failed reset and keeps the cookie', async (response, message) => {
    const { resetPassword } = await load();
    fetchMock.mockResolvedValue(response);
    const state = await resetPassword({ token: LINK_TOKEN, password: PASSWORD });
    expect(state.error).toMatch(message);
    expect(jar.set).not.toHaveBeenCalled();
  });
});
