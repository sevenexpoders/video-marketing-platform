# Authentication

Status: sign-in, sign-out and session checks. Registration, email verification and password reset
are not built yet, so accounts exist only where a test or an operator created them.

## How it works

```
Browser ──(HttpOnly cookie)──> Next.js server ──(Bearer token)──> API ──> PostgreSQL
                                                                   └────> Redis (login limits)
```

- The session token is 256 random bits. PostgreSQL stores only its SHA-256 hash.
- Only the Next.js server reads or writes the cookie. The API ignores cookies.
- Every request looks the session and the user up again, so a sign-out or a role change counts from
  the next request on.
- Each browser has its own session. Signing in again replaces that browser's session only.
- Passwords are hashed with Argon2id (19 MiB, 2 passes). Outdated hashes are renewed at sign-in.

| Role     | Longest session | Longest without use |
| -------- | --------------- | ------------------- |
| Customer | 30 days         | 7 days              |
| Admin    | 12 hours        | 1 hour              |

The limits follow the user's current role. A role change can shorten a session, never extend it past
the end set at sign-in.

## Adding an API route

Every route needs a signed-in user unless it has `@Public()`. Use `@Roles(['ADMIN'])` for admin
routes. `apps/api/test/route-access.e2e-spec.ts` lists the approved public routes and fails when
another one appears.

## Login limits

| Limit                                 | Allowed           | Counts          |
| ------------------------------------- | ----------------- | --------------- |
| One email from one address            | 5 per 15 minutes  | Failed attempts |
| One address                           | 30 per 15 minutes | All attempts    |
| One email from all addresses together | 50 per hour       | Failed attempts |

- An attempt is counted before the password is checked and given back if the password was right.
  Parallel requests therefore cannot get past a limit. The side effect: more than 5 sign-ins to one
  account from one address at the same moment can be refused even when all are correct.
- An IPv6 /64 network counts as one address.
- Redis down: development and tests count in memory. Production answers 503 to sign-ins. People who
  are already signed in are not affected.

### Trade-off: blocking someone else's sign-in

Limits per email can be abused. Anyone who knows an address can fail on purpose:

- From **one** address: 5 failures block only that address. The owner can still sign in from
  elsewhere, but not if they share the attacker's public address (same office or mobile carrier).
- From **10 or more** addresses: 50 failures block every new sign-in to the account for up to an
  hour, and the attacker can repeat it.

We accept this because without the 50-per-hour limit a botnet could guess one account's password
without any bound. What softens it: existing sessions keep working, the block ends by itself, and
nothing is changed on the account. If it happens in practice, options are a CAPTCHA after the first
failures, an emailed sign-in link, or skipping the limit for browsers that signed in before.

To lift a block by hand, delete the account's `vmp:login:email:*` and `vmp:login:emailAndIp:*` keys
in Redis. The email appears there as its SHA-256 hash.

## Settings

| App | Variable              | Purpose                                                              |
| --- | --------------------- | -------------------------------------------------------------------- |
| API | `NODE_ENV`            | Required. `production` turns on the strict Redis rule                |
| API | `HOST`                | Address to listen on. Default `127.0.0.1`                            |
| API | `TRUST_PROXY`         | Servers whose `X-Forwarded-For` is believed. Empty: none             |
| Web | `WEB_APP_URL`         | The only origin that may submit the forms. Required in production    |
| Web | `TRUSTED_PROXY_COUNT` | Own reverse proxies in front of the web server. 0: ignore the header |

## Production checklist

- HTTPS only: the cookie is `Secure` and named `__Host-vmp_session`.
- The API and the Next.js server are reachable only from the reverse proxy or from each other, never
  from the internet. Next.js cannot see who connected to it, so `TRUSTED_PROXY_COUNT` is safe only
  under this condition.
- The reverse proxy sets `X-Forwarded-For`, and passes the public host name on in `Host` or
  `X-Forwarded-Host` (Next.js compares it with `Origin`).
- `TRUST_PROXY` lists the Next.js server. If it or `TRUSTED_PROXY_COUNT` is missing, all visitors
  share one limit of 30 sign-ins per 15 minutes.
- With several web servers, set the same `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` on each.
