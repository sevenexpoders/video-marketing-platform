# Deployment

How the testing deployment is put together: the web app on Vercel, the API on a separate always-on
Node.js host, PostgreSQL on Neon, Redis, and Brevo for email. Placeholders only: real values go
into each host's secret settings, never into git.

## Shape

```
Browser ──https──▶ Vercel: Next.js (pages, Server Actions, session cookie)
                      │ https, server to server:
                      │   x-vmp-internal-secret: INTERNAL_API_SECRET
                      │   x-vmp-client-ip:       the visitor's address
                      │   Authorization:         Bearer <session token>
                      ▼
                   API host: NestJS ──▶ Neon PostgreSQL
                                   ├──▶ Redis (rate limits, job queue)
                                   └──▶ Brevo (emails)
```

- Browsers only ever talk to Vercel. The session cookie (`__Host-vmp_session`, HttpOnly, Secure,
  SameSite=Lax) belongs to the web app's own address, so no cross-site cookie or CORS is needed.
- The API has a public address, because Vercel's servers have no fixed one. It therefore answers
  only requests that carry `INTERNAL_API_SECRET` (403 `INTERNAL_REQUEST_REQUIRED` otherwise). The
  only exception is `GET /api/health/live`, for the host's health check. `GET /api/health/ready`
  needs the secret too: a failed check carries the database's and Redis's own error text, host
  names included. The web app's `/status` page sends the secret and shows only up or down.
- The API believes `x-vmp-client-ip` only on a request with the right secret, so the rate limits
  count each visitor apart and nobody else can claim an address.
- The Python worker is not needed for accounts: nothing in sign-up, sign-in or password reset uses
  it.

## Web app on Vercel

### Project settings (dashboard)

| Setting                                  | Value                                                                   |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| Framework Preset                         | Next.js                                                                 |
| Root Directory                           | `apps/web`                                                              |
| Include files outside the Root Directory | Enabled                                                                 |
| Install Command (Override on)            | `cd ../.. && npm ci`                                                    |
| Build Command (Override on)              | `cd ../.. && npm run build -w @vmp/shared && npm run build -w @vmp/web` |
| Output Directory                         | Default (leave the override off)                                        |
| Node.js Version                          | 24.x                                                                    |
| Function Region                          | Singapore (`sin1`), next to Neon and the API                            |

Why the build command matters: `@vmp/shared` is used from its `dist/` folder, which is not in git
and has no install-time build. `next build` alone therefore fails; the shared package must be built
first, from the repository root.

**Checking what really ran.** The build log starts with `Running "…"` and the command. If the next
lines show `> video-marketing-platform@0.1.0 build`, the root `npm run build` ran instead: it builds
the shared package, the API and the web app. It works, but builds the API for nothing. Then:

1. Check that both Override switches are on and the commands are saved exactly as above.
2. Settings apply to new deployments only: start a new deployment rather than redeploying an old
   one.

**No `vercel.json`, on purpose.** The dashboard can hold every setting above. A
`apps/web/vercel.json` would put the commands under review in git and override the dashboard, at
the cost of a second place to look and of settings that silently win over what the dashboard shows.
Add one only if the dashboard settings keep drifting.

### Environment variables (Vercel → Settings → Environment Variables, Production)

| Variable                 | Value                                                         | Needed when           | Secret  |
| ------------------------ | ------------------------------------------------------------- | --------------------- | ------- |
| `WEB_APP_URL`            | `https://postframe-eight.vercel.app`                          | Build **and** runtime | No      |
| `API_INTERNAL_URL`       | `https://<api-host>` (https is required)                      | Runtime               | No      |
| `INTERNAL_API_SECRET`    | Same value as on the API host                                 | Runtime               | **Yes** |
| `TRUSTED_PROXY_COUNT`    | `1` (Vercel sets `X-Forwarded-For`)                           | Runtime               | No      |
| `ENABLE_SEARCH_INDEXING` | `false` while Postframe is a preview; `true` at public launch | Build                 | No      |

- Do not set `NODE_ENV`; Next.js and Vercel set it.
- Never give any of these a `NEXT_PUBLIC_` prefix: that would send them to browsers. The web app
  reads them only in server code (`apps/web/src/lib/env.ts` imports `server-only`).
- `WEB_APP_URL` is needed whether or not the site is indexed: sign-in and the account forms are
  accepted only from this origin, and it is the address in canonical URLs and social cards. Set it
  **before** the build, because pages are prerendered with it; change it, then redeploy.
- `ENABLE_SEARCH_INDEXING` alone decides whether search engines may index the public pages. It
  defaults to off: missing, `false` or any value other than exactly `true` keeps every page
  `noindex` (meta tag and `X-Robots-Tag` header) and the sitemap empty. It is read during the
  build, so changing it needs a new deployment. The build log states the result ("Search indexing:
  off" or "ON") and warns, without printing the value, when the value is not `true` or `false`.
- Account pages, `/dashboard`, `/admin` and `/status` are `noindex, nofollow` whatever the
  setting. robots.txt never blocks anything (crawlers must fetch a page to read its `noindex`).
  None of this is access control: private pages are protected by sign-in.
- In production the web app refuses to call an `http://` API (unless the API runs on the same
  computer) and refuses to run without `INTERNAL_API_SECRET` for a remote API. The forms then answer
  "temporarily unavailable" and `/status` shows the API as unavailable. Marketing pages keep working.
- Preview deployments have other addresses, so their forms are refused by the Origin check. Test
  accounts on the production address.

#### Per environment

| Variable                 | Production                           | Preview                                     | Development |
| ------------------------ | ------------------------------------ | ------------------------------------------- | ----------- |
| `WEB_APP_URL`            | `https://postframe-eight.vercel.app` | The same production address, or leave unset | Not used    |
| `ENABLE_SEARCH_INDEXING` | `false` now; `true` at public launch | Do not set                                  | Do not set  |

- A preview can never be indexed: indexing needs `VERCEL_ENV` to be `production` (or unset, off
  Vercel), whatever `ENABLE_SEARCH_INDEXING` says.
- With `WEB_APP_URL` set to the production address, a preview's canonical URLs point at production
  and its forms answer with the normal "refused" message. Left unset, the preview's account forms
  fail with a configuration error; its pages still work.

#### Enabling search indexing at public launch

1. Check that `WEB_APP_URL` is the final public https address (custom domain, if any).
2. Set `ENABLE_SEARCH_INDEXING` to `true` for **Production only**.
3. Start a new production deployment. Its build log must show "Search indexing: ON".
4. Check `/robots.txt` (allows `/`, names the sitemap), `/sitemap.xml` (the five public pages on
   the real address) and the home page (`index, follow`, canonical on the real address, and no
   `X-Robots-Tag` header). Account pages must still send `X-Robots-Tag: noindex, nofollow`.

To close the site again, set it back to `false` and deploy again.

## API host

The API is a long-running server (`app.listen`, emails sent in the background after the reply,
persistent Redis and database connections). It does not run as a Vercel or other serverless
function. Use an always-on Node.js service; sleeping free tiers are too slow to wake for the web
app's 5-15 second timeouts.

| Step         | Command                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------- |
| Build        | `npm ci && npm run build -w @vmp/shared && npm run build -w @vmp/api`                              |
| Start        | `npm run start:prod -w @vmp/api`                                                                   |
| Health check | `GET /api/health/live` (no dependencies, no secret; `/ready` checks DB and Redis, secret required) |
| Migrations   | `npm run prisma:migrate:deploy -w @vmp/api`, with `DIRECT_URL` set; run by hand, once per release  |

### Environment variables (the host's secret settings)

| Variable              | Value                                                        | Secret  |
| --------------------- | ------------------------------------------------------------ | ------- |
| `NODE_ENV`            | `production`                                                 | No      |
| `HOST`                | `0.0.0.0`                                                    | No      |
| `PORT`                | The host's port, if it does not set `PORT` itself            | No      |
| `LOG_LEVEL`           | `info`                                                       | No      |
| `DATABASE_URL`        | Neon **pooled** string (host contains `-pooler`)             | **Yes** |
| `REDIS_URL`           | `rediss://default:PASSWORD@HOST:PORT`                        | **Yes** |
| `WEB_APP_URL`         | `https://postframe-eight.vercel.app`                         | No      |
| `INTERNAL_API_SECRET` | Same value as on Vercel                                      | **Yes** |
| `EMAIL_PROVIDER`      | `brevo`                                                      | No      |
| `BREVO_API_KEY`       | A Brevo **API** key, `xkeysib-…` (an SMTP key does not work) | **Yes** |
| `MAIL_FROM`           | `Postframe <sender-verified-in-brevo@your-domain>`           | No      |

Leave unset: `CORS_ORIGINS` (browsers never call the API), `TRUST_PROXY` (the client address comes
from the secret-carrying requests), `REDIS_KEY_PREFIX` (default `vmp`; never `vmp-test`),
`LOG_PRETTY`. `DIRECT_URL` (the direct, non-pooled Neon string) is only for running migrations and
need not be on the host.

The API refuses to start without `INTERNAL_API_SECRET` whenever `HOST` is not a loopback address
(`127.0.0.1`, `::1`, `localhost`), whatever `NODE_ENV` says. In production it also refuses to
start without a real email provider and an https `WEB_APP_URL`.

The web app never follows a redirect from the API (`redirect: 'error'` in
`apps/web/src/lib/api/client.ts`): a redirect would carry the internal secret, the visitor's address
and any request body to wherever it points. A request that meets one fails like an unreachable API
("temporarily unavailable"), so make sure nothing in front of the API redirects, e.g. from a
platform address to a custom domain: set `API_INTERNAL_URL` to the final address.

## The internal secret

- Generate it on your own computer: `openssl rand -hex 32` (64 hex characters; 32-256 visible
  characters are accepted). Paste it straight into Vercel's and the API host's secret settings.
  Never into git, a chat or a ticket.
- The API compares it in constant time (SHA-256 digests and `timingSafeEqual`) and never logs it;
  the web app sends it only to `API_INTERNAL_URL`.
- Changing it: set the new value on the API host and on Vercel, then redeploy both. Between the two
  redeploys the forms answer "temporarily unavailable"; signed-in visitors are not signed out.
- If it leaks: change it at once as above. A leaked secret lets someone call the API like the web
  server and choose their rate-limit address; it does not reveal sessions or passwords.

## Supporting services

- **Neon**: a database or branch of its own for this deployment, not the development database (the
  integration tests write to and clean up the database they are given; see
  [Releases with a database migration](#releases-with-a-database-migration)). Apply migrations with
  `prisma migrate deploy`.
- **Redis**: TLS (`rediss://`), eviction policy `noeviction` (BullMQ needs it), ideally in the same
  region. In production the API refuses sign-ins while Redis is down.
- **Brevo**: an API key, a verified sender for `MAIL_FROM`, and its Authorized IPs setting must not
  block the API host (hosting platforms have changing addresses). Emails wait in the API's memory;
  a crash loses unsent ones and people ask again.

## Releases with a database migration

Apply the migration **before** the new API goes live: new API code expects the new tables, while
the running API ignores tables it does not know. Order:

1. Apply the migration to a development database and run the integration tests there (below).
2. Apply the migration to the production database (below).
3. Deploy the API (Render), then check `GET /api/health/live`.
4. Deploy the web app (Vercel).

### Where the commands connect

Variables set in the shell **override** `apps/api/.env` everywhere: in the Prisma CLI
(`prisma.config.ts`), in the API the tests start (NestJS config), in the test files (dotenv never
overwrites a variable that is already set) and in the Redis guard of the integration tests. A
variable you do **not** set falls back to `.env`, which may name production. So set every
connection in the same PowerShell window, check where each points before running anything, and
remove them afterwards. Opening a new window (or restarting the VS Code terminal) loses them.

Paste connection strings only at the hidden prompts below, never in git, a chat or a ticket. The
checks print host and database name only, never a password. On Neon, a branch has its own endpoint
(the host, `ep-…`, with `-pooler` in the pooled one) but usually the same database name as
production, so the **host** is what tells them apart.

### 1. Development database and integration tests

**Never run the integration tests against production.** They create, change and delete temporary
users, sessions, projects and Redis keys. Use a Neon branch made from production (or another
development database) and a Redis instance that is not production's.

```powershell
# Production's identifiers (not secrets, from the Neon console and your Redis provider), so the
# check below can refuse them. The check stops until both are filled in.
$productionEndpoint = '<production endpoint id, such as ep-name-123456>'
$productionRedisHost = '<production Redis host>'

function Read-Secret($prompt) {
  $secure = Read-Host $prompt -AsSecureString
  [System.Net.NetworkCredential]::new('', $secure).Password
}
$env:DATABASE_URL = Read-Secret 'DEVELOPMENT DATABASE_URL (pooled)'
$env:DIRECT_URL = Read-Secret 'DEVELOPMENT DIRECT_URL (direct)'
$env:REDIS_URL = Read-Secret 'NON-PRODUCTION REDIS_URL'

# One block: shows where each setting points, refuses production, asks you to confirm, then
# migrates and tests. Any stop skips everything after it.
& {
  if ($productionEndpoint -notmatch '^ep-[a-z0-9-]+$' -or $productionRedisHost -notmatch '^[A-Za-z0-9.-]+$') {
    throw 'Fill in $productionEndpoint and $productionRedisHost first.'
  }
  foreach ($name in 'DATABASE_URL', 'DIRECT_URL', 'REDIS_URL') {
    $value = [Environment]::GetEnvironmentVariable($name)
    if (-not $value) { throw "$name is not set in this session." }
    $uri = [System.Uri]$value
    '{0,-13} host={1}  database={2}' -f $name, $uri.Host, $uri.AbsolutePath.TrimStart('/')
    if ($uri.Host.StartsWith($productionEndpoint) -or $uri.Host -eq $productionRedisHost) {
      throw "$name points at production. Stopped."
    }
  }
  if ((Read-Host 'Are these the DEVELOPMENT database and Redis? Type yes') -ne 'yes') { throw 'Stopped.' }
  # Expect exactly one pending migration: 20261230120000_add_projects.
  npm exec -w @vmp/api -- prisma migrate status
  # Applies pending migrations, nothing else (never resets, never prompts).
  npm run prisma:migrate:deploy -w @vmp/api
  npm exec -w @vmp/api -- prisma migrate status
  # The test configuration turns the integration tests on by itself.
  npm run test:integration -w @vmp/api
}

Remove-Item Env:DATABASE_URL, Env:DIRECT_URL, Env:REDIS_URL
```

All integration tests should pass. They use the Redis key prefix `vmp-test` and fail if any other
key changed; their temporary users sit under the reserved `vmp-integration-test.invalid` domain and
are deleted afterwards, together with their sessions and projects.

### 2. Production database

Use a **new** PowerShell window, so no development setting is left over, and run only the
migration there: no tests. `prisma.config.ts` takes `DIRECT_URL` from the shell before anything in
`apps/api/.env`.

```powershell
$productionEndpoint = '<production endpoint id, such as ep-name-123456>'
$secure = Read-Host 'PRODUCTION DIRECT_URL (direct)' -AsSecureString
$env:DIRECT_URL = [System.Net.NetworkCredential]::new('', $secure).Password
Remove-Variable secure

& {
  if ($productionEndpoint -notmatch '^ep-[a-z0-9-]+$') { throw 'Fill in $productionEndpoint first.' }
  if (-not $env:DIRECT_URL) { throw 'DIRECT_URL is not set in this session.' }
  $uri = [System.Uri]$env:DIRECT_URL
  'DIRECT_URL    host={0}  database={1}' -f $uri.Host, $uri.AbsolutePath.TrimStart('/')
  if (-not $uri.Host.StartsWith($productionEndpoint) -or $uri.Host -like '*-pooler.*') {
    throw 'DIRECT_URL is not the direct connection of production. Stopped.'
  }
  if ((Read-Host 'Migrate PRODUCTION? Type yes') -ne 'yes') { throw 'Stopped.' }
  # Expect exactly one pending migration: 20261230120000_add_projects.
  npm exec -w @vmp/api -- prisma migrate status
  npm run prisma:migrate:deploy -w @vmp/api
  npm exec -w @vmp/api -- prisma migrate status
}

Remove-Item Env:DIRECT_URL
```

Never use `prisma migrate dev` or `prisma migrate reset` against production. If the API is already
live and the migration has not
been applied yet, project pages answer "This page could not be loaded" (a `500` from the API)
until it is; nothing else is affected.

## After deploying

Safe checks that create nothing and send nothing:

```sh
curl -s https://<api-host>/api/health/live          # 200 {"status":"ok",...}
curl -s https://<api-host>/api/health/ready         # 403 INTERNAL_REQUEST_REQUIRED (secret required)
curl -s https://<api-host>/api/auth/me              # 403 INTERNAL_REQUEST_REQUIRED
curl -s https://postframe-eight.vercel.app/robots.txt  # allows crawling; names the sitemap only when indexing is on
curl -sI https://postframe-eight.vercel.app/ | grep -i x-robots-tag  # "noindex" while indexing is off
```

Then `/status` on the web app should show the API, the database and the job queue as operational:
it is the readiness check, made with the secret. Do not put the secret on a command line to test
`/ready` by hand; it would stay in the shell history. Account flows with real emails
are tested by hand; see [authentication.md](authentication.md).
