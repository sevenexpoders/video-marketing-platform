import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'T'.repeat(43);
const OLD_TOKEN = 'O'.repeat(43);
const PASSWORD = 'hunter2-hunter2';
const EXPIRES = '2030-01-01T00:00:00.000Z';

const requestHeaders = new Map<string, string>();
const jar = { get: vi.fn(), set: vi.fn() };
const fetchMock = vi.fn();

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (name: string) => requestHeaders.get(name) ?? null }),
  cookies: async () => jar,
}));
vi.mock('next/server', () => ({ connection: async () => {} }));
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
const credentials = { email: ' Ada@Example.test ', password: PASSWORD };
const success = (role = 'CUSTOMER') =>
  Response.json({
    token: TOKEN,
    expiresAt: EXPIRES,
    user: { id: crypto.randomUUID(), email: 'ada@example.test', name: null, role },
  });
const sentRequest = () => {
  const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
  return { path: url.pathname, body: init.body, headers: init.headers as Record<string, string> };
};

/** Loads the code as it runs with the given settings. */
async function load(env: Record<string, string> = {}) {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return {
    ...(await import('./actions')),
    ...(await import('./session')),
  };
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  requestHeaders.set('origin', 'http://localhost:3000');
});

afterEach(() => {
  expect(JSON.stringify(errorLog.mock.calls)).not.toMatch(/hunter2|T{43}|O{43}/);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  requestHeaders.clear();
  for (const mock of [jar.get, jar.set, fetchMock]) mock.mockReset();
});

describe('signIn', () => {
  it('stores the token in an HttpOnly cookie and redirects', async () => {
    const { signIn } = await load();
    fetchMock.mockResolvedValue(success());
    await expect(signIn({}, form(credentials))).rejects.toThrow('REDIRECT /dashboard');

    expect(sentRequest().path).toBe('/api/auth/login');
    expect(sentRequest().body).toBe(
      JSON.stringify({ email: 'ada@example.test', password: PASSWORD }),
    );
    expect(sentRequest().headers).not.toHaveProperty('Authorization');
    expect(jar.set).toHaveBeenCalledExactlyOnceWith('vmp_session', TOKEN, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
      expires: new Date(EXPIRES),
    });
  });

  it('uses a Secure __Host- cookie in production', async () => {
    const { signIn } = await load({
      NODE_ENV: 'production',
      WEB_APP_URL: 'https://app.example.com',
    });
    requestHeaders.set('origin', 'https://app.example.com');
    fetchMock.mockResolvedValue(success());
    await expect(signIn({}, form(credentials))).rejects.toThrow('REDIRECT');
    expect(jar.set).toHaveBeenCalledExactlyOnceWith(
      '__Host-vmp_session',
      TOKEN,
      expect.objectContaining({ httpOnly: true, secure: true, path: '/' }),
    );
  });

  it('opens the requested page, but never another site', async () => {
    const { signIn } = await load();
    fetchMock.mockImplementation(async () => success('ADMIN'));
    await expect(signIn({}, form(credentials))).rejects.toThrow(/^REDIRECT \/admin$/);
    await expect(signIn({}, form({ ...credentials, next: '/dashboard?tab=1' }))).rejects.toThrow(
      /^REDIRECT \/dashboard\?tab=1$/,
    );
    await expect(
      signIn({}, form({ ...credentials, next: 'https://evil.example' })),
    ).rejects.toThrow(/^REDIRECT \/admin$/);
  });

  it('names the session it replaces', async () => {
    const { signIn } = await load();
    jar.get.mockReturnValue({ value: OLD_TOKEN });
    fetchMock.mockResolvedValue(success());
    await expect(signIn({}, form(credentials))).rejects.toThrow('REDIRECT');
    expect(sentRequest().headers.Authorization).toBe(`Bearer ${OLD_TOKEN}`);
  });

  it.each([undefined, 'null', 'https://evil.example', 'http://localhost:3001'])(
    'refuses Origin %s before doing anything',
    async (origin) => {
      const { signIn } = await load();
      if (origin) requestHeaders.set('origin', origin);
      else requestHeaders.delete('origin');
      const state = await signIn({}, form(credentials));
      expect(state.error).toMatch(/did not come from our website/);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(jar.set).not.toHaveBeenCalled();
    },
  );

  it('passes the visitor address on only behind a trusted proxy', async () => {
    requestHeaders.set('x-forwarded-for', '1.1.1.1, 203.0.113.7');
    fetchMock.mockImplementation(async () => success());
    const direct = await load();
    await expect(direct.signIn({}, form(credentials))).rejects.toThrow('REDIRECT');
    expect(sentRequest().headers).not.toHaveProperty('X-Forwarded-For');

    fetchMock.mockClear();
    const proxied = await load({ TRUSTED_PROXY_COUNT: '1' });
    await expect(proxied.signIn({}, form(credentials))).rejects.toThrow('REDIRECT');
    expect(sentRequest().headers['X-Forwarded-For']).toBe('203.0.113.7');
    expect(sentRequest().headers['x-vmp-client-ip']).toBe('203.0.113.7');
  });

  it('sends the internal secret to the API and never back to the browser', async () => {
    const secret = 'web-internal-secret-canary-0123456789abcdef';
    fetchMock.mockResolvedValue(Response.json({ code: 'INVALID_CREDENTIALS' }, { status: 401 }));
    const { signIn } = await load({ INTERNAL_API_SECRET: secret });
    const state = await signIn({}, form({ ...credentials, password: 'wrong-password' }));
    expect(sentRequest().headers['x-vmp-internal-secret']).toBe(secret);
    expect(JSON.stringify(state)).not.toContain(secret);
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(secret);
  });

  it('treats a redirecting API as unavailable and sends the password nowhere else', async () => {
    const servers: Server[] = [];
    const listen = async (handler: Parameters<typeof createServer>[1]) => {
      const server = createServer(handler);
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      servers.push(server);
      return (server.address() as AddressInfo).port;
    };
    try {
      const reachedElsewhere: string[] = [];
      const elsewhere = await listen((req, res) => {
        reachedElsewhere.push(req.url ?? '');
        res.end('{}');
      });
      const api = await listen((_req, res) => {
        res.writeHead(307, { Location: `http://localhost:${elsewhere}/collect` });
        res.end();
      });
      vi.unstubAllGlobals(); // the real fetch, against the servers above
      const { signIn } = await load({ API_INTERNAL_URL: `http://127.0.0.1:${api}` });

      const state = await signIn({}, form(credentials));

      expect(state).toEqual({
        error: 'Sign-in is temporarily unavailable. Please try again soon.',
        email: credentials.email,
      });
      expect(reachedElsewhere).toEqual([]);
      expect(jar.set).not.toHaveBeenCalled();
    } finally {
      await Promise.all(servers.map((server) => new Promise((done) => server.close(done))));
    }
  });

  it('reports an API that refuses this server as unavailable, not as wrong credentials', async () => {
    const { signIn } = await load();
    fetchMock.mockResolvedValue(
      Response.json({ code: 'INTERNAL_REQUEST_REQUIRED' }, { status: 403 }),
    );
    const state = await signIn({}, form(credentials));
    expect(state.error).toMatch(/temporarily unavailable/);
    expect(jar.set).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'INVALID_CREDENTIALS', {}, /Incorrect email or password/],
    // An unknown or retired code (EMAIL_NOT_VERIFIED is no longer sent) says nothing specific.
    [403, 'EMAIL_NOT_VERIFIED', {}, /temporarily unavailable/],
    [403, 'FORBIDDEN', {}, /temporarily unavailable/],
    [429, 'RATE_LIMITED', { 'Retry-After': '61' }, /in 2 minutes/],
    [503, 'AUTH_UNAVAILABLE', {}, /temporarily unavailable/],
    [500, undefined, {}, /temporarily unavailable/],
  ])('explains a %i %s reply', async (status, code, headers, message) => {
    const { signIn } = await load();
    fetchMock.mockResolvedValue(Response.json({ code }, { status, headers }));
    const state = await signIn({}, form(credentials));
    expect(state.error).toMatch(message);
    expect(JSON.stringify(state)).not.toContain(PASSWORD);
    expect(jar.set).not.toHaveBeenCalled();
  });

  it('explains an unreachable API and incomplete input', async () => {
    const { signIn } = await load();
    expect((await signIn({}, form({ email: 'x' }))).error).toMatch(/Enter your email/);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    expect((await signIn({}, form(credentials))).error).toMatch(/temporarily unavailable/);
  });
});

describe('signOut', () => {
  it.each([204, 401])('clears the cookie after a %i reply', async (status) => {
    const { signOut } = await load();
    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockResolvedValue(new Response(null, { status }));
    await expect(signOut()).rejects.toThrow('REDIRECT /login');
    expect(sentRequest().path).toBe('/api/auth/logout');
    expect(sentRequest().headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(jar.set).toHaveBeenCalledExactlyOnceWith(
      'vmp_session',
      '',
      expect.objectContaining({ maxAge: 0, httpOnly: true, path: '/' }),
    );
  });

  it('keeps the cookie when the API could not end the session', async () => {
    const { signOut } = await load();
    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(signOut()).rejects.toThrow('Sign-out failed');
    expect(jar.set).not.toHaveBeenCalled();
  });

  it.each([undefined, 'https://evil.example'])('refuses Origin %s', async (origin) => {
    const { signOut } = await load();
    if (origin) requestHeaders.set('origin', origin);
    else requestHeaders.delete('origin');
    await expect(signOut()).rejects.toThrow(/refused/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(jar.set).not.toHaveBeenCalled();
  });
});

describe('getSession', () => {
  it('is null without a cookie or with an ended session', async () => {
    const { getSession } = await load();
    await expect(getSession()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(getSession()).resolves.toBeNull();
  });

  it('returns only the user id and role', async () => {
    const { getSession } = await load();
    jar.get.mockReturnValue({ value: TOKEN });
    const id = crypto.randomUUID();
    const user = { id, email: 'a@b.co', name: null, role: 'ADMIN' };
    fetchMock.mockResolvedValue(Response.json({ user, expiresAt: EXPIRES }));
    await expect(getSession()).resolves.toEqual({ userId: id, role: 'ADMIN' });
  });

  it('does not mistake an outage for a sign-out', async () => {
    const { getSession } = await load();
    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    await expect(getSession()).rejects.toThrow('Could not check the session');
  });

  it('does not mistake an API that refuses this server for a sign-out', async () => {
    const { getSession } = await load();
    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockResolvedValue(
      Response.json({ code: 'INTERNAL_REQUEST_REQUIRED' }, { status: 403 }),
    );
    await expect(getSession()).rejects.toThrow('Could not check the session');
  });
});
