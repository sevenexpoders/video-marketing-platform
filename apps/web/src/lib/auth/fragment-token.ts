/**
 * Emailed links carry their token after `#`, which browsers never send to a
 * server and never put in the Referer header. This takes the token out of the
 * address bar as soon as the page runs, so it does not stay in the history,
 * get copied with the URL or show on screen. It is then kept in memory only:
 * never in storage, a cookie or the page's HTML.
 */

/** Tokens are 32 random bytes written as 64 hex characters. */
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

/** The token in a location hash such as "#token=…", or null. */
export function readFragmentToken(hash: string): string | null {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const token = params.get('token')?.trim().toLowerCase() ?? '';
  return TOKEN_PATTERN.test(token) ? token : null;
}

interface LocationLike {
  hash: string;
  pathname: string;
  search: string;
}

interface HistoryLike {
  state: unknown;
  replaceState(data: unknown, unused: string, url?: string): void;
}

/**
 * Reads the token, then removes the whole fragment from the address bar,
 * keeping the current history entry (no new one is added). The fragment is
 * removed even when it holds no valid token.
 */
export function takeFragmentToken(location: LocationLike, history: HistoryLike): string | null {
  if (!location.hash) return null;
  const token = readFragmentToken(location.hash);
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  return token;
}
