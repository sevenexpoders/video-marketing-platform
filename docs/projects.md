# Projects

A project is the container for one marketing video. For now it only has a name; video upload and
processing arrive in a later release.

## Who can see what

- Every project belongs to exactly one user (`projects.user_id`, deleted with the user).
- Customers and admins alike can create and manage **their own** projects. Nobody, admins included,
  can read or change anyone else's through these routes.
- The owner always comes from the session: no request names an owner, and no response contains one.
  Every query has `user_id = <session user>` in its `WHERE`, so ownership is enforced by the query
  itself, not checked afterwards.
- Someone else's project gets exactly the same `404 NOT_FOUND` as one that never existed, so
  project ids cannot be probed.

## API

All routes need a session (Bearer token) and the internal secret, like every non-public route. They
are called by the Next.js server only.

| Route                  | Body / query                     | Success                     | Errors                                              |
| ---------------------- | -------------------------------- | --------------------------- | --------------------------------------------------- |
| `GET /projects`        | `?limit=1..50` (20), `?cursor=…` | `200 { items, nextCursor }` | `400` bad limit or cursor                           |
| `POST /projects`       | `{ "name": "…" }`                | `201` project               | `400` bad name, `409` limit reached, `429`, `503`   |
| `GET /projects/:id`    |                                  | `200` project               | `400` malformed id, `404`                           |
| `PATCH /projects/:id`  | `{ "name": "…" }`                | `200` project               | `400` malformed id or bad name, `404`, `429`, `503` |
| `DELETE /projects/:id` |                                  | `204`                       | `400` malformed id, `404`, `429`, `503`             |

A project is `{ id, name, createdAt, updatedAt }` (ISO 8601 times). Errors have the usual shape
(`statusCode`, `error`, `message`, `code`, …) with `code` one of `VALIDATION_FAILED`,
`UNAUTHENTICATED` (401), `NOT_FOUND`, `PROJECT_LIMIT_REACHED`, `RATE_LIMITED` (429) or
`PROJECTS_UNAVAILABLE` (503). Unknown fields and query parameters are refused (`400`).

- **Names** (`projectNameSchema`): NFC-normalized, trimmed, 1 to 120 characters, and something
  visible in them (a letter, digit, symbol or punctuation mark). Refused: control characters (line
  breaks included), unpaired surrogates, private-use characters, line and paragraph separators,
  invisible formatting characters (category Cf: bidirectional embeddings, overrides, isolates and
  marks, zero-width space, word joiner, byte order mark, soft hyphen, tags) and characters that draw
  nothing (Hangul fillers, blank Braille, combining grapheme joiner). Kept: every script, emoji, the
  zero-width joiner and non-joiner, and the tag sequences of the England, Scotland and Wales flags.
  Duplicates are allowed. The web app shows names in `<bdi dir="auto">` (`ProjectName`).
- **Rate limits**, per user, in Redis (`ProjectRateLimiter`): create 20 per 10 minutes and 200 per
  24 hours, rename 60 per 10 minutes, delete 60 per 10 minutes; listing and opening are not limited.
  Counted after validation (invalid requests cost nothing) and before any database work. Over a
  limit: `429 RATE_LIMITED` with `Retry-After`; the dialogs say "Too many attempts. Try again in N
  minutes." and keep the typed name. Keys: `REDIS_KEY_PREFIX:projects:<limit>:<user id>`. Without
  Redis, changes are refused with `503 PROJECTS_UNAVAILABLE` in every environment: never counted
  in memory (sign-in limits keep their own behaviour).
- **Listing**: newest first (`created_at`, then `id`), one page at a time. `nextCursor` is opaque
  and null on the last page; it only moves within the caller's own projects, so a forged one shows
  nothing extra.
- **Limit**: 100 projects per user (`PROJECT_LIMIT_PER_USER` in `@vmp/shared`). Creating locks the
  owner's row until the project is saved, so parallel requests cannot go over it.
- **Delete** is permanent.

Code: `apps/api/src/projects/`, contracts in `packages/shared/src/projects.ts`, web data layer in
`apps/web/src/lib/projects/` (Server Components read through `api.ts`; changes go through the
Server Actions in `actions.ts`, which check the Origin header first).

## Database

Migration `20261230120000_add_projects` adds the `projects` table, its foreign key to `users`
(`ON DELETE CASCADE`), the index `(user_id, created_at, id)` for listing and counting, and three
check constraints on `name`: not blank (`projects_name_not_blank`), none of a fixed list of
invisible, control and private-use characters (`projects_name_allowed_characters`, a subset of the
API's rules, checked by `apps/api/src/projects/project-name-database.spec.ts`) and NFC-normalized
(`projects_name_nfc`, needs PostgreSQL 13 or later and a UTF8 database). It only adds: no existing table, column or row changes. See
[deployment.md](deployment.md#releases-with-a-database-migration) for applying it.

## Tests

- `packages/shared/src/projects.spec.ts`: names, ids, cursors and page sizes.
- `apps/api/src/projects/project-cursor.spec.ts` and `apps/api/test/projects.e2e-spec.ts` (fake
  database): validation, pagination, the limit, 401/403/404, and that no one reaches anyone else's
  projects.
- `apps/api/test/projects-rate-limits.e2e-spec.ts` (fake database, in-process Redis): every limit
  under parallel requests on two API servers, invalid requests not counted, reads not limited,
  and 503 during a Redis outage (development and production alike).
- `apps/api/src/projects/project-name-database.spec.ts`: every code point the database refuses
  is refused by the shared schema too.
- `apps/api/test/projects.integration-spec.ts` (real PostgreSQL, migration applied): the owner
  filter in SQL, row locks behind the limit, the cascade and the check constraint. Never against
  production: without `DATABASE_URL` and `REDIS_URL` set in the shell they use whatever
  `apps/api/.env` names. Run them with the checked commands in
  [deployment.md](deployment.md#1-development-database-and-integration-tests), which set both
  database URLs and Redis to development first.
- `apps/web/src/lib/projects/*.test.ts`: the API client, the Server Actions (Origin check,
  validation, error messages, no owner taken from the form) and formatting.
