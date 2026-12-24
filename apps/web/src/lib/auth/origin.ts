/**
 * CSRF check for form submissions. Browsers always send Origin with a POST, so
 * a missing one is refused too. (Next.js has its own check, but it lets
 * requests without the header through.)
 */
export function isTrustedOrigin(origin: string | null, webAppUrl: string): boolean {
  return origin !== null && origin === new URL(webAppUrl).origin;
}
