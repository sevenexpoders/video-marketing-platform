import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, getApiHealth } from './client';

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
