# Authentication

Status: registration, email verification, password reset, sign-in, sign-out and session checks.
Public registration always creates a customer. Admin accounts are made only by an operator.

## How it works

```
Browser ──(HttpOnly cookie)──> Next.js server ──(Bearer token)──> API ──> PostgreSQL
                                                                   ├────> Redis (rate limits)
                                                                   └────> Email (console or Resend)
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

## Accounts and email links

| Route                                | Answer | What it does                                              |
| ------------------------------------ | ------ | --------------------------------------------------------- |
| `POST /api/auth/register`            | 202    | Creates a customer and emails a verification link         |
| `POST /api/auth/resend-verification` | 202    | Emails a new verification link to an unverified account   |
| `POST /api/auth/forgot-password`     | 202    | Emails a reset link                                       |
| `POST /api/auth/verify-email`        | 200    | Link token + password: verifies the email and signs in    |
| `POST /api/auth/reset-password`      | 204    | Link token + new password: sets it and ends every session |

- The three request routes give the same answer for a new, an unverified and an existing address,
  and take about the same time. Whether an address has an account is never revealed. The owner of a
  verified address gets a short notice instead of a second account.
- Passwords are 12 to 128 characters. Common passwords and simple variants (`summer2026!!`,
  `P@ssw0rd12345`, `VideoMarketing!`) are refused using a small local list in
  `packages/shared/src/common-passwords.ts`. There are no rules about character types.
- Link tokens are 256 random bits; only their SHA-256 hash is stored. Verification links last 24
  hours, reset links 30 minutes. Asking for another link does not cancel the earlier ones, so
  nobody can break someone else's link by asking again. Using one link cancels the rest.
- Opening a link changes nothing; only submitting the form uses it. A wrong password on the
  verification page leaves the link usable, and counts as a failed sign-in.
- Signing in to an unverified account gives the same answer as a wrong password.
- A reset sets the password, marks the email verified, ends every session and cancels every other
  link of the account. The verification email also points to the reset page, so the real owner of an
  address can take over an account someone else registered with it.
- Each change locks the user's row first (`SELECT … FOR UPDATE`), and a token can be used only once,
  even by parallel requests. A sign-in that started before a reset cannot create a session afterwards:
  the session is created only if the password hash is still the one that was checked.

### Account pages

`/register`, `/check-email`, `/verify-email`, `/forgot-password`, `/reset-password` and `/login`.

- Emails put the token after `#` (`/verify-email#token=…`), so it never reaches a server log or the
  `Referer`. The page reads it, removes it from the address bar at once and keeps it only in memory:
  never in storage, a cookie or a form field. Reloading the page therefore loses the link; open it
  again from the email.
- These pages send `Referrer-Policy: same-origin` (also as a `<meta name="referrer">` tag),
  `Cache-Control: no-store` and a Content Security Policy that allows only this site
  (`apps/web/src/lib/security-headers.ts`). They load no third-party scripts.
- All forms are Server Actions and refuse requests from another origin, as sign-in does.

#### Why `same-origin` and not `no-referrer`

`same-origin` sends no `Referer` to any other site, which is what protects these pages. Under
`no-referrer`, browsers also send `Origin: null` when a form is submitted as plain HTML (before the
page's JavaScript has loaded, or with JavaScript off). Next.js and our own origin check refuse that
as a possible cross-site request, so registration, sign-in, forgot-password and resend would fail.
Allowing `Origin: null` instead is not an option: sandboxed frames of other sites send it too.

Link tokens stay private with either policy: browsers never put the `#` part of an address in a
`Referer`, and the page removes the token from the address at once. Our own server does receive a
`Referer` from these pages, but their addresses hold nothing secret.

### Manual browser checks

Run with `EMAIL_PROVIDER=console` (links appear in the API's output), open
`http://localhost:3000` (not `127.0.0.1`: forms are accepted only from `WEB_APP_URL`), and use only
`.invalid` addresses. In DevTools, keep the Network tab open with "Preserve log".

1. **Token leaves the address bar.** Open a verification link. The address bar shows `/verify-email`
   without `#token=` at once. Application → Local Storage, Session Storage and Cookies hold no
   token; Elements shows no hidden input. Reloading says the link is missing.
2. **Opening does not use the link.** Open the same link twice: the form still works. A wrong
   password shows an error and the link still works afterwards.
3. **Headers.** Each account page has `Referrer-Policy: same-origin`, `Cache-Control: no-store`, the
   Content Security Policy and `<meta name="referrer" content="same-origin">`.
4. **Forms work without JavaScript.** DevTools → Settings → Disable JavaScript, then submit
   `/register` or `/login`. The POST carries `Origin: http://localhost:3000` and is answered by the
   form (an error message or the next page), never "Invalid Server Actions request".
5. **No Referer to other sites; no external requests.** Every request in the Network tab goes to this
   site. A request from an account page to another origin carries no `Referer`.
6. **Other origins are refused.** A form posted to `/register` from another origin (or a replayed
   request with a changed `Origin`) is rejected.
7. **A reset signs out everywhere.** Sign in on two browsers, reset the password in one: the other is
   signed out, and the reset link does not work a second time.
8. **No difference between addresses.** Registering an existing address and a new one shows the same
   page.

## Rate limits

| Limit                                                | Allowed                |
| ---------------------------------------------------- | ---------------------- |
| Registrations from one address                       | 10 per hour            |
| Resend and forgot-password from one address          | 10 per hour            |
| Emails to one recipient, all kinds together          | 3 per hour             |
| Link submissions (verify and reset) from one address | 10 per 15 minutes      |
| Wrong passwords                                      | The login limits below |

Over any limit the answer is 429 with `Retry-After`. The recipient limit counts every address the
same way, whether it has an account or not, so a 429 reveals nothing. In production, if Redis is down,
the five account routes answer 503 before touching the database or hashing anything. The recipient
limit can be abused to hold back someone's emails for up to an hour; it cannot be used to read or
change their account.

## Email

| `EMAIL_PROVIDER` | Behaviour                                                                        |
| ---------------- | -------------------------------------------------------------------------------- |
| `console`        | Prints emails, links included, to the API's terminal. Development and tests only |
| `resend`         | Sends through Resend. Needs `RESEND_API_KEY` and `MAIL_FROM`                     |
| `brevo`          | Sends through Brevo. Needs `BREVO_API_KEY` and `MAIL_FROM`                       |

- In production the API refuses to start with `console`, or with `resend` or `brevo` but a missing
  key or sender. Outside production a chosen provider needs its settings too. Whether the key works
  and the sender is verified shows only at the first email: the log then says, for example,
  `status 401 (unauthorized)`.
- Sending happens in the background after the answer, so it cannot delay or reveal anything. Network
  errors, 429 and 5xx are tried 3 times in all. Resend gets the same idempotency key each time and
  sends once. Brevo has no idempotency key: when a request times out or its reply is lost after Brevo
  accepted it, the person can receive the same email twice. Both copies carry the same single-use
  link, so the second link only says it was already used.
- Brevo is always reached at `https://api.brevo.com/v3/smtp/email`; the address is not a setting, and
  the key is never sent elsewhere (redirects are refused, and tests can only point it at a loopback
  stand-in). Emails are sent without the recipient's name, tagged with their kind. Every email has a
  plain-text version; verification, "someone tried to register" and "password changed" also come as
  branded HTML (`apps/api/src/email/email-layout.ts`, with no images, fonts or scripts of its own). The
  password reset is plain text only. In the verification HTML the token appears once, in the
  button's link; the address is not printed anywhere else in the HTML (the plain-text version still
  shows it, unchanged).
- **Limitation, HTML and the provider's tracking:** the provider may change an HTML email before it
  arrives, and the code cannot stop it. Brevo adds an open-tracking pixel (confirmed). Its click
  tracking may also rewrite HTML links to pass through a Brevo redirect, which for the verification
  email would carry the token through Brevo and into its click records. Whether it does this for our
  emails has **not** been checked, so the verification token must not be considered protected from
  Brevo's tracking. Brevo sees every email's content anyway, as the sender. To check: look at the
  source of a received verification email for `sendibt` or `/tr/cl/` addresses. To prevent it: have
  tracking turned off for transactional emails on the Brevo account (Brevo support), or send through
  a provider whose click tracking is off. The link still works once, for 24 hours, and only with the
  account's password.
- Logs never contain addresses, links, tokens, passwords, API keys or the provider's error text; for
  Brevo only its fixed error code (such as `unauthorized`) is kept. The console sender in
  development is the one exception, by design.
- **Limitation:** emails waiting in memory are lost if the API stops or crashes, and at most 100 wait
  at a time. The person then asks for a new link. A durable queue would fix this later.
- Tests never send real emails: they use the console sender or a local stand-in server
  (`apps/api/test/support/mail-server.ts`).

## Adding an API route

Every route needs a signed-in user unless it has `@Public()`. With `INTERNAL_API_SECRET` set, every
route also needs the internal secret unless it has `@OpenToHosting()`, which only the liveness
check (`GET /api/health/live`) has; `apps/api/test/internal-request.e2e-spec.ts` lists it and fails
when another one appears. Use `@Roles(['ADMIN'])` for admin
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

`vmp` is `REDIS_KEY_PREFIX`. Keep the default. The integration tests use `vmp-test` and delete only
keys under it, so never set that prefix on a real server.

## Settings

| App | Variable              | Purpose                                                              |
| --- | --------------------- | -------------------------------------------------------------------- |
| API | `NODE_ENV`            | Required. `production` turns on the strict Redis rule                |
| API | `HOST`                | Address to listen on. Default `127.0.0.1`                            |
| API | `TRUST_PROXY`         | Servers whose `X-Forwarded-For` is believed. Empty: none             |
| API | `INTERNAL_API_SECRET` | Secret the web server must send. Required unless HOST is loopback    |
| API | `REDIS_KEY_PREFIX`    | First part of rate-limit keys. Default `vmp`                         |
| API | `WEB_APP_URL`         | Start of the links in emails. Required in production, with https://  |
| API | `EMAIL_PROVIDER`      | `console` (development), `resend` or `brevo`                         |
| API | `RESEND_API_KEY`      | Resend key. Secret: set it on the server, never in a file in git     |
| API | `BREVO_API_KEY`       | Brevo API key (`xkeysib-…`, not an SMTP key). Secret, as above       |
| API | `MAIL_FROM`           | Sender verified with the provider. Brevo: name at most 70 characters |
| Web | `WEB_APP_URL`         | The only origin that may submit the forms. Required in production    |
| Web | `TRUSTED_PROXY_COUNT` | Own reverse proxies in front of the web server. 0: ignore the header |
| Web | `API_INTERNAL_URL`    | How the web server reaches the API. https:// in production           |
| Web | `INTERNAL_API_SECRET` | Same value as the API's. Server-side only, never `NEXT_PUBLIC_`      |

## Production checklist

- HTTPS only: the cookie is `Secure` and named `__Host-vmp_session`.
- Next.js is reachable only through its reverse proxy (on Vercel: Vercel's own network). Next.js
  cannot see who connected to it, so `TRUSTED_PROXY_COUNT` is safe only under this condition.
- The API is either private (`HOST` a loopback address, Next.js on the same machine) or public with
  `INTERNAL_API_SECRET` set in both apps. With the secret, the API refuses every request without it
  (403 `INTERNAL_REQUEST_REQUIRED`) except the liveness check, and believes the visitor's address
  (`x-vmp-client-ip`) only from requests that carry it. See [deployment.md](deployment.md).
- The reverse proxy sets `X-Forwarded-For`, and passes the public host name on in `Host` or
  `X-Forwarded-Host` (Next.js compares it with `Origin`).
- The API learns each visitor's address either from `INTERNAL_API_SECRET` requests or, on a private
  network, from `TRUST_PROXY` listing the Next.js server. Without either, or without
  `TRUSTED_PROXY_COUNT` in the web app, all visitors share one limit of 30 sign-ins per 15 minutes.
- With several web servers, set the same `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` on each.
- `EMAIL_PROVIDER=resend` or `brevo` with a key and a verified sender (for good delivery, a domain
  authenticated with the provider: DKIM and DMARC); `WEB_APP_URL` the same in both apps. With
  Brevo, also check its Authorized IPs setting allows the server's address.
- The reverse proxy must not log or rewrite URL fragments (browsers never send them, so this holds
  unless something unusual is added).
