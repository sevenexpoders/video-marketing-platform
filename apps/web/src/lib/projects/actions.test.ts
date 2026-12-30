import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'S'.repeat(43);
const ID = '6f1c2f8e-3b1a-4c55-9a39-0d2b8a8f4e11';
const PROJECT = {
  id: ID,
  name: 'Spring launch',
  createdAt: '2027-01-12T09:05:00.000Z',
  updatedAt: '2027-01-12T09:05:00.000Z',
};

const requestHeaders = new Map<string, string>();
const jar = { get: vi.fn() };
const fetchMock = vi.fn();
const refresh = vi.fn();

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (name: string) => requestHeaders.get(name) ?? null }),
  cookies: async () => jar,
}));
vi.mock('next/cache', () => ({ refresh: () => refresh() }));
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
    method: init.method,
    body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
    headers: init.headers as Record<string, string>,
  };
};
const reply = (status: number, body: object | null = null) =>
  body ? Response.json(body, { status }) : new Response(null, { status });

async function load() {
  vi.resetModules();
  return import('./actions');
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  requestHeaders.set('origin', 'http://localhost:3000');
  jar.get.mockReturnValue({ value: TOKEN });
});

afterEach(() => {
  expect(JSON.stringify(errorLog.mock.calls)).not.toContain(TOKEN);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  requestHeaders.clear();
  for (const mock of [jar.get, fetchMock, refresh]) mock.mockReset();
});

describe.each([undefined, 'null', 'https://evil.example', 'http://localhost:3001'])(
  'with Origin %s',
  (origin) => {
    it('refuses every action before calling the API', async () => {
      if (origin === undefined) requestHeaders.delete('origin');
      else requestHeaders.set('origin', origin);
      const { createProject, renameProject, deleteProject } = await load();
      const results = [
        await createProject({}, form({ name: 'X' })),
        await renameProject(ID, {}, form({ name: 'X' })),
        await deleteProject(ID),
      ];
      for (const result of results) expect(result.error).toMatch(/did not come from our website/);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  },
);

describe('createProject', () => {
  it('creates the project as the signed-in user and opens it', async () => {
    fetchMock.mockResolvedValue(reply(201, PROJECT));
    const { createProject } = await load();
    await expect(createProject({}, form({ name: '  Spring launch ' }))).rejects.toThrow(
      `REDIRECT /dashboard/projects/${ID}?created=1`,
    );
    const { path, method, body, headers } = sent();
    expect([path, method]).toEqual(['/api/projects', 'POST']);
    expect(body).toEqual({ name: 'Spring launch' });
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('never passes on an owner or anything else from the form', async () => {
    fetchMock.mockResolvedValue(reply(201, PROJECT));
    const { createProject } = await load();
    const data = form({ name: 'Mine', userId: crypto.randomUUID(), id: crypto.randomUUID() });
    await expect(createProject({}, data)).rejects.toThrow('REDIRECT');
    expect(sent().body).toEqual({ name: 'Mine' });
  });

  it('checks the name first and keeps what was typed', async () => {
    const { createProject } = await load();
    for (const [name, message] of [
      ['   ', 'Enter a project name.'],
      ['x'.repeat(121), 'Use at most 120 characters.'],
      ['Two\nlines', 'Contains characters that are not allowed.'],
      ['Evil\u202Ename', 'Remove invisible or formatting characters.'],
      ['\u3164', 'Remove invisible or formatting characters.'],
      ['\u200D', 'Use at least one letter, number or symbol.'],
    ] as const) {
      await expect(createProject({}, form({ name }))).resolves.toEqual({
        fieldError: message,
        values: { name },
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains the API’s answers in plain words', async () => {
    const { createProject } = await load();
    const cases = [
      [reply(409, { code: 'PROJECT_LIMIT_REACHED' }), /up to 100 projects/],
      [reply(400, { code: 'VALIDATION_FAILED', message: ['name: Too long'] }), /^Too long$/],
      [
        reply(400, { code: 'VALIDATION_FAILED', message: ['something: else'] }),
        /Check the project name/,
      ],
      [reply(503, { code: 'X', message: 'internal detail' }), /temporarily unavailable/],
      [reply(503, { code: 'PROJECTS_UNAVAILABLE' }), /temporarily unavailable/],
      [reply(500), /temporarily unavailable/],
    ] as const;
    for (const [response, message] of cases) {
      fetchMock.mockResolvedValueOnce(response);
      const result = await createProject({}, form({ name: 'Demo' }));
      expect(result.error).toMatch(message);
      expect(result.values).toEqual({ name: 'Demo' });
      expect(JSON.stringify(result)).not.toContain('internal detail');
    }
  });

  it('says when to try again after too many changes, keeping the name', async () => {
    const { createProject } = await load();
    const limited = (retryAfter: string | null) =>
      new Response(JSON.stringify({ statusCode: 429, code: 'RATE_LIMITED' }), {
        status: 429,
        headers: retryAfter ? { 'Retry-After': retryAfter } : {},
      });
    for (const [retryAfter, message] of [
      ['540', 'Too many attempts. Try again in 9 minutes.'],
      ['30', 'Too many attempts. Try again in 1 minute.'],
      [null, 'Too many attempts. Try again in 15 minutes.'],
    ] as const) {
      fetchMock.mockResolvedValueOnce(limited(retryAfter));
      await expect(createProject({}, form({ name: ' Spring sale ' }))).resolves.toEqual({
        error: message,
        values: { name: ' Spring sale ' },
      });
    }
  });

  it('copes with an unreachable API', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const { createProject } = await load();
    const result = await createProject({}, form({ name: 'Demo' }));
    expect(result.error).toMatch(/temporarily unavailable/);
  });

  it('sends people without a session to sign-in', async () => {
    const { createProject } = await load();
    jar.get.mockReturnValue(undefined);
    await expect(createProject({}, form({ name: 'Demo' }))).rejects.toThrow(
      'REDIRECT /login?next=%2Fdashboard%2Fprojects',
    );
    expect(fetchMock).not.toHaveBeenCalled();
    jar.get.mockReturnValue({ value: TOKEN });
    fetchMock.mockResolvedValue(reply(401, { code: 'UNAUTHENTICATED' }));
    await expect(createProject({}, form({ name: 'Demo' }))).rejects.toThrow('REDIRECT /login');
  });
});

describe('renameProject', () => {
  it('renames, refreshes the page and confirms', async () => {
    fetchMock.mockResolvedValue(reply(200, { ...PROJECT, name: 'Final cut' }));
    const { renameProject } = await load();
    await expect(renameProject(ID, {}, form({ name: ' Final cut ' }))).resolves.toEqual({
      renamedTo: 'Final cut',
      values: { name: 'Final cut' },
    });
    expect(sent()).toMatchObject({
      path: `/api/projects/${ID}`,
      method: 'PATCH',
      body: { name: 'Final cut' },
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('says so when the project is gone or not theirs, and refreshes nothing', async () => {
    fetchMock.mockResolvedValue(reply(404, { code: 'NOT_FOUND' }));
    const { renameProject } = await load();
    const result = await renameProject(ID, {}, form({ name: 'X' }));
    expect(result.error).toMatch(/no longer exists/);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('keeps the new name when renames are rate limited', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: 'RATE_LIMITED' }), {
        status: 429,
        headers: { 'Retry-After': '120' },
      }),
    );
    const { renameProject } = await load();
    await expect(renameProject(ID, {}, form({ name: 'New name' }))).resolves.toEqual({
      error: 'Too many attempts. Try again in 2 minutes.',
      values: { name: 'New name' },
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refuses malformed ids and names without calling the API', async () => {
    const { renameProject } = await load();
    for (const id of ['', 'nope', '../auth/me', `${ID}/../../auth/logout`]) {
      expect((await renameProject(id, {}, form({ name: 'X' }))).error).toMatch(/no longer exists/);
    }
    expect((await renameProject(ID, {}, form({ name: '' }))).fieldError).toBe(
      'Enter a project name.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('deleteProject', () => {
  it('deletes and shows the list with a notice', async () => {
    fetchMock.mockResolvedValue(reply(204));
    const { deleteProject } = await load();
    await expect(deleteProject(ID)).rejects.toThrow('REDIRECT /dashboard/projects?deleted=1');
    expect(sent()).toMatchObject({
      path: `/api/projects/${ID}`,
      method: 'DELETE',
      body: undefined,
    });
  });

  it('does not claim to have deleted a project that is not there', async () => {
    fetchMock.mockResolvedValue(reply(404, { code: 'NOT_FOUND' }));
    const { deleteProject } = await load();
    expect((await deleteProject(ID)).error).toMatch(/no longer exists/);
  });

  it('says when to try again after too many deletes', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: 'RATE_LIMITED' }), {
        status: 429,
        headers: { 'Retry-After': '600' },
      }),
    );
    const { deleteProject } = await load();
    expect(await deleteProject(ID)).toEqual({
      error: 'Too many attempts. Try again in 10 minutes.',
    });
  });

  it('refuses malformed ids without calling the API', async () => {
    const { deleteProject } = await load();
    expect((await deleteProject('../../auth/logout')).error).toMatch(/no longer exists/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
