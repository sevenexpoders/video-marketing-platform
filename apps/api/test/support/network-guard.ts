/**
 * Loaded before every E2E and integration test file (vitest setupFiles). Both
 * email providers are reached with fetch; here fetch may only reach this
 * machine. Any other request, such as one to Brevo or Resend, is refused and
 * recorded, and the file fails when it ends.
 *
 * PostgreSQL and Redis connect over TCP, not fetch, so the integration tests
 * still reach the database and Redis named in apps/api/.env.
 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

interface Guard {
  blocked: string[];
}

// Kept on globalThis: vi.resetModules() can load this file again, and every
// copy must share one record and patch fetch only once.
const scope = globalThis as typeof globalThis & { vmpNetworkGuard?: Guard };

if (!scope.vmpNetworkGuard) {
  const guard: Guard = { blocked: [] };
  scope.vmpNetworkGuard = guard;
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const href =
      input instanceof Request ? input.url : input instanceof URL ? input.href : String(input);
    const host = URL.canParse(href) ? new URL(href).hostname : '';
    if (!LOOPBACK_HOSTS.has(host)) {
      guard.blocked.push(host || 'unparseable address');
      return Promise.reject(new TypeError('Blocked by the test network guard'));
    }
    return realFetch(input, init);
  };
}

const guard = scope.vmpNetworkGuard;

/** Hosts refused so far; empties the record. For tests of the guard itself. */
export function takeBlockedHosts(): string[] {
  return guard.blocked.splice(0);
}

afterAll(() => {
  expect(takeBlockedHosts(), 'requests that tried to leave this machine').toEqual([]);
});
