import { describe, expect, it, vi } from 'vitest';
import { readFragmentToken, takeFragmentToken } from './fragment-token';

const TOKEN = 'ab'.repeat(32);

describe('readFragmentToken', () => {
  it('reads a 64-character hex token', () => {
    expect(readFragmentToken(`#token=${TOKEN}`)).toBe(TOKEN);
    expect(readFragmentToken(`token=${TOKEN}`)).toBe(TOKEN);
    expect(readFragmentToken(`#token=${TOKEN.toUpperCase()}`)).toBe(TOKEN);
  });

  it('ignores anything else', () => {
    for (const hash of ['', '#', '#token=', `#token=${TOKEN}x`, '#token=xyz', `#other=${TOKEN}`]) {
      expect(readFragmentToken(hash)).toBeNull();
    }
  });
});

describe('takeFragmentToken', () => {
  const setup = (hash: string) => {
    const state = { __NA: true, tree: 'kept' };
    const history = { state, replaceState: vi.fn() };
    const location = { hash, pathname: '/verify-email', search: '?from=email' };
    return { history, location, state };
  };

  it('returns the token and removes the fragment from the address bar', () => {
    const { history, location, state } = setup(`#token=${TOKEN}`);
    expect(takeFragmentToken(location, history)).toBe(TOKEN);
    // Replaces the current entry (no new history entry), keeping the router's state.
    expect(history.replaceState).toHaveBeenCalledExactlyOnceWith(
      state,
      '',
      '/verify-email?from=email',
    );
    expect(JSON.stringify(history.replaceState.mock.calls)).not.toContain(TOKEN);
  });

  it('removes a malformed fragment too', () => {
    const { history, location } = setup('#token=not-a-token');
    expect(takeFragmentToken(location, history)).toBeNull();
    expect(history.replaceState).toHaveBeenCalledOnce();
  });

  it('leaves the address alone when there is no fragment', () => {
    const { history, location } = setup('');
    expect(takeFragmentToken(location, history)).toBeNull();
    expect(history.replaceState).not.toHaveBeenCalled();
  });
});
