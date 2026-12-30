import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'T'.repeat(43);
const ID = '6f1c2f8e-3b1a-4c55-9a39-0d2b8a8f4e11';
const PROJECT = {
  id: ID,
  name: 'Spring launch',
  createdAt: '2027-01-12T09:05:00.000Z',
  updatedAt: '2027-01-12T09:05:00.000Z',
};

const jar = { get: vi.fn() };
const fetchMock = vi.fn();

vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('next/server', () => ({ connection: async () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`);
  },
}));

async function load() {
  vi.resetModules();
  return import('./api');
}

const called = (call = 0) => {
  const [url, init] = fetchMock.mock.calls[call] as [URL, RequestInit];
  return { url, headers: init.headers as Record<string, string>, method: init.method ?? 'GET' };
};

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  jar.get.mockReturnValue({ value: TOKEN });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('listProjects', () => {
  it('asks for the signed-in user’s projects with the session token, naming no owner', async () => {
    fetchMock.mockResolvedValue(Response.json({ items: [PROJECT], nextCursor: 'next_1' }));
    const { listProjects } = await load();
    await expect(listProjects({ cursor: 'abc_DEF-1', limit: 3 })).resolves.toEqual({
      items: [PROJECT],
      nextCursor: 'next_1',
    });
    const { url, headers, method } = called();
    expect(method).toBe('GET');
    expect(url.pathname).toBe('/api/projects');
    expect([...url.searchParams.keys()].sort()).toEqual(['cursor', 'limit']);
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('returns null for an edited cursor, without calling the API when it is malformed', async () => {
    const { listProjects } = await load();
    await expect(listProjects({ cursor: 'has space' })).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue(Response.json({ code: 'VALIDATION_FAILED' }, { status: 400 }));
    await expect(listProjects({ cursor: 'wellFormedButForged' })).resolves.toBeNull();
  });

  it('sends people whose session ended to sign-in, back to where they were', async () => {
    const { listProjects } = await load();
    jar.get.mockReturnValue(undefined);
    await expect(listProjects()).rejects.toThrow('REDIRECT /login?next=%2Fdashboard%2Fprojects');
    expect(fetchMock).not.toHaveBeenCalled();

    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(listProjects({ returnTo: '/dashboard' })).rejects.toThrow(
      'REDIRECT /login?next=%2Fdashboard',
    );
  });

  it('throws when the API is down or answers nonsense, so the page shows its error', async () => {
    const { listProjects } = await load();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(listProjects()).rejects.toThrow('Could not list projects');
    fetchMock.mockResolvedValueOnce(Response.json({ items: [{ id: 'x' }], nextCursor: null }));
    await expect(listProjects()).rejects.toThrow();
  });
});

describe('getProject', () => {
  it('returns the project, or null when there is none for this user', async () => {
    const { getProject } = await load();
    fetchMock.mockResolvedValueOnce(Response.json(PROJECT));
    await expect(getProject(ID)).resolves.toEqual(PROJECT);
    expect(called().url.pathname).toBe(`/api/projects/${ID}`);

    fetchMock.mockResolvedValueOnce(Response.json({ code: 'NOT_FOUND' }, { status: 404 }));
    await expect(getProject(ID)).resolves.toBeNull();
  });

  it('treats a malformed id as not found, without calling the API', async () => {
    const { getProject } = await load();
    for (const id of ['', 'nope', `${ID}x`, '../auth/me', `${ID}/../../auth/me`]) {
      await expect(getProject(id)).resolves.toBeNull();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws when the API cannot answer, and signs out ended sessions', async () => {
    const { getProject } = await load();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await expect(getProject(ID)).rejects.toThrow('Could not load the project');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(getProject(ID)).rejects.toThrow(
      `REDIRECT /login?next=${encodeURIComponent(`/dashboard/projects/${ID}`)}`,
    );
  });
});
