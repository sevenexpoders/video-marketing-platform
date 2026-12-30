import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'T'.repeat(43);
const EXPIRES = '2030-01-01T00:00:00.000Z';
const USER = {
  id: '6f1c2f8e-3b1a-4c55-9a39-0d2b8a8f4e11',
  email: 'ada@example.test',
  name: 'Ada',
  role: 'CUSTOMER',
};

const jar = { get: vi.fn() };
const fetchMock = vi.fn();

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('next/server', () => ({ connection: async () => {} }));

async function load() {
  vi.resetModules();
  return import('./session');
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  jar.get.mockReturnValue({ value: TOKEN });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('getCurrentUser and getSession', () => {
  it('describe the signed-in user from GET /api/auth/me, sending the token as Bearer', async () => {
    // A fresh reply per call: outside a server render, React's cache() does not memoise.
    fetchMock.mockImplementation(async () => Response.json({ user: USER, expiresAt: EXPIRES }));
    const { getCurrentUser, getSession } = await load();

    await expect(getCurrentUser()).resolves.toEqual({ ...USER, sessionExpiresAt: EXPIRES });
    await expect(getSession()).resolves.toEqual({ userId: USER.id, role: 'CUSTOMER' });

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.pathname).toBe('/api/auth/me');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('return null without a session cookie, without asking the API', async () => {
    jar.get.mockReturnValue(undefined);
    const { getCurrentUser, getSession } = await load();
    await expect(getCurrentUser()).resolves.toBeNull();
    await expect(getSession()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('return null when the API says the session has ended', async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 401 }));
    const { getCurrentUser, getSession } = await load();
    await expect(getCurrentUser()).resolves.toBeNull();
    await expect(getSession()).resolves.toBeNull();
  });

  it('throw when the API cannot answer or answers nonsense: an outage is not a sign-out', async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 503 }));
    let session = await load();
    await expect(session.getCurrentUser()).rejects.toThrow('Could not check the session');
    await expect(session.getSession()).rejects.toThrow('Could not check the session');

    fetchMock.mockImplementation(async () => Response.json({ user: { id: 'x' } }));
    session = await load();
    await expect(session.getCurrentUser()).rejects.toThrow();
  });
});
