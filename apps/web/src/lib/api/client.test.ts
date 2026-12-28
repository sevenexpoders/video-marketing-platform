import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, getApiHealth, internalHeaders } from './client';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiFetch', () => {
  it('prefixes /api and targets the configured base URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/health/live', { baseUrl: 'http://api:4000' });

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe('http://api:4000/api/health/live');
    expect(init.cache).toBe('no-store');
  });
});

describe('getApiHealth', () => {
  it('returns details for a healthy API', async () => {
    const body = { status: 'ok', details: { database: { status: 'up' } } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));

    await expect(getApiHealth('http://api:4000')).resolves.toEqual({
      reachable: true,
      httpStatus: 200,
      health: body,
    });
  });

  it('keeps details when the API reports 503', async () => {
    const body = { status: 'error', details: { database: { status: 'down' } } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status: 503 })));

    const result = await getApiHealth('http://api:4000');
    expect(result).toMatchObject({ reachable: true, httpStatus: 503 });
  });

  it('reports an unreachable API without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    const result = await getApiHealth('http://api:4000');
    expect(result).toEqual({
      reachable: false,
      error: 'API unreachable at http://api:4000: fetch failed',
    });
  });
});

describe('getApiHealth and the internal secret', () => {
  const SECRET = 'web-internal-secret-canary-0123456789abcdef';
  let server: Server | undefined;

  afterEach(async () => {
    vi.unstubAllEnvs();
    await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
    server = undefined;
  });

  /**
   * An API on this computer that, like the real one, answers readiness only
   * with the right secret, and records what reached it.
   */
  async function guardedApi() {
    const received: { url?: string; secret?: string | string[] }[] = [];
    server = createServer((req, res) => {
      received.push({ url: req.url, secret: req.headers['x-vmp-internal-secret'] });
      res.setHeader('Content-Type', 'application/json');
      if (req.headers['x-vmp-internal-secret'] !== SECRET) {
        res.statusCode = 403;
        res.end(JSON.stringify({ statusCode: 403, code: 'INTERNAL_REQUEST_REQUIRED' }));
        return;
      }
      res.end(JSON.stringify({ status: 'ok', details: { database: { status: 'up' } } }));
    });
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    return { origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, received };
  }

  /** getApiHealth as the /status page calls it: no arguments, settings from the environment. */
  async function statusPageCheck(env: { API_INTERNAL_URL: string; INTERNAL_API_SECRET?: string }) {
    vi.stubEnv('API_INTERNAL_URL', env.API_INTERNAL_URL);
    if (env.INTERNAL_API_SECRET) vi.stubEnv('INTERNAL_API_SECRET', env.INTERNAL_API_SECRET);
    vi.resetModules();
    const { getApiHealth: fresh } = await import('./client');
    return fresh();
  }

  it('sends the secret with the readiness check, so /status gets the report', async () => {
    const api = await guardedApi();
    const result = await statusPageCheck({
      API_INTERNAL_URL: api.origin,
      INTERNAL_API_SECRET: SECRET,
    });
    expect(result).toEqual({
      reachable: true,
      httpStatus: 200,
      health: { status: 'ok', details: { database: { status: 'up' } } },
    });
    expect(api.received).toEqual([{ url: '/api/health/ready', secret: SECRET }]);
  });

  it('reports the API unavailable, without throwing, when the secret is missing or wrong', async () => {
    for (const INTERNAL_API_SECRET of [undefined, 'a-different-secret-0123456789abcdef-xyz']) {
      const api = await guardedApi();
      const result = await statusPageCheck({ API_INTERNAL_URL: api.origin, INTERNAL_API_SECRET });
      expect(result).toEqual({
        reachable: false,
        error: 'API answered 403 instead of a health report',
      });
      await new Promise((resolve) => server!.close(resolve));
      server = undefined;
      vi.unstubAllEnvs();
    }
  });

  it('reports the API unavailable for a reply that is not a health report', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'ok' })));
    await expect(getApiHealth('http://api:4000')).resolves.toEqual({
      reachable: false,
      error: 'API answered without a health report',
    });
  });
});

describe('internalHeaders', () => {
  const SECRET = 'web-internal-secret-canary-0123456789abcdef';
  const env = { API_INTERNAL_URL: 'https://api.example.com', INTERNAL_API_SECRET: SECRET };

  it('sends the secret to the configured API only', () => {
    expect(internalHeaders(env, new URL('https://api.example.com/api/auth/me'))).toEqual({
      'x-vmp-internal-secret': SECRET,
    });
    for (const other of [
      'https://elsewhere.example.com/api/health/ready',
      'http://api.example.com/api/auth/me',
      'https://api.example.com:8443/api/auth/me',
      'https://api.example.com.evil.test/api/auth/me',
    ]) {
      expect(internalHeaders(env, new URL(other))).toEqual({});
    }
  });

  it('sends no secret when none is configured', () => {
    const target = new URL('https://api.example.com/api/auth/me');
    expect(internalHeaders({ API_INTERNAL_URL: env.API_INTERNAL_URL }, target)).toEqual({});
  });

  it('passes on the visitor address when given one', () => {
    const target = new URL('https://api.example.com/api/auth/login');
    expect(internalHeaders(env, target, '203.0.113.7')).toEqual({
      'X-Forwarded-For': '203.0.113.7',
      'x-vmp-client-ip': '203.0.113.7',
      'x-vmp-internal-secret': SECRET,
    });
  });
});

describe('apiFetch headers', () => {
  it('cannot have the internal headers replaced by a caller', async () => {
    vi.stubEnv('INTERNAL_API_SECRET', 'web-internal-secret-canary-0123456789abcdef');
    vi.resetModules();
    const { apiFetch: freshFetch } = await import('./client');
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    await freshFetch('/auth/me', {
      headers: { 'x-vmp-internal-secret': 'forged', 'x-vmp-client-ip': '1.2.3.4' },
      clientIp: '203.0.113.7',
    });
    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.headers).toMatchObject({
      'x-vmp-internal-secret': 'web-internal-secret-canary-0123456789abcdef',
      'x-vmp-client-ip': '203.0.113.7',
    });
    vi.unstubAllEnvs();
  });
});

describe('redirects', () => {
  const SECRET = 'web-internal-secret-canary-0123456789abcdef';
  let servers: Server[] = [];

  /** A server on this computer that records what reaches it. */
  async function listen(handler: (req: IncomingMessage, res: ServerResponse) => void) {
    const received: { method?: string; url?: string; headers: object; body: string }[] = [];
    const server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        received.push({ method: req.method, url: req.url, headers: req.headers, body });
        handler(req, res);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    servers.push(server);
    return { origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, received };
  }

  /** An "API" that redirects everything to another origin, and that origin. */
  async function redirectingApi(status: number) {
    const elsewhere = await listen((_req, res) => res.end('{}'));
    // localhost, not 127.0.0.1: another origin, as an attacker's would be.
    const target = elsewhere.origin.replace('127.0.0.1', 'localhost');
    const api = await listen((_req, res) => {
      res.writeHead(status, { Location: `${target}/collect` });
      res.end();
    });
    return { api, elsewhere };
  }

  afterEach(async () => {
    await Promise.all(servers.map((server) => new Promise((done) => server.close(done))));
    servers = [];
    vi.unstubAllEnvs();
  });

  it.each([301, 302, 303, 307, 308])(
    'refuses a %i on a GET and sends nothing on',
    async (status) => {
      const { api, elsewhere } = await redirectingApi(status);
      const error = await apiFetch('/health/ready', { baseUrl: api.origin }).catch((e) => e);
      expect(error).toBeInstanceOf(ApiError);
      expect(error.status).toBeNull();
      expect(api.received).toHaveLength(1);
      expect(elsewhere.received).toHaveLength(0);
    },
  );

  it('refuses a redirect of a POST with the secret, the address and a password', async () => {
    const { api, elsewhere } = await redirectingApi(307);
    vi.stubEnv('API_INTERNAL_URL', api.origin);
    vi.stubEnv('INTERNAL_API_SECRET', SECRET);
    vi.resetModules();
    const client = await import('./client');

    const error = await client
      .apiFetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@example.test', password: 'password-canary' }),
        clientIp: '203.0.113.7',
      })
      .catch((e) => e);

    expect(error).toBeInstanceOf(client.ApiError);
    // The API itself got the request, with the secret...
    expect(api.received).toHaveLength(1);
    expect(api.received[0]?.headers).toMatchObject({ 'x-vmp-internal-secret': SECRET });
    // ...and nothing went to the address it pointed at.
    expect(elsewhere.received).toHaveLength(0);
    expect(error.message).not.toContain(SECRET);
    expect(error.message).not.toContain('password-canary');
  });

  it('cannot be told to follow redirects by a caller', async () => {
    const { api, elsewhere } = await redirectingApi(302);
    const error = await apiFetch('/auth/me', { baseUrl: api.origin, redirect: 'follow' }).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(elsewhere.received).toHaveLength(0);
  });

  it('refuses a redirect within the API origin too', async () => {
    const api = await listen((req, res) => {
      if (req.url === '/api/auth/me') {
        res.writeHead(302, { Location: '/api/elsewhere' });
        res.end();
      } else res.end('{}');
    });
    await expect(apiFetch('/auth/me', { baseUrl: api.origin })).rejects.toBeInstanceOf(ApiError);
    expect(api.received.map(({ url }) => url)).toEqual(['/api/auth/me']);
  });
});
