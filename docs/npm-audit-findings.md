# Known npm audit findings

Status: **unresolved, accepted for now**. Recorded 2026-12-24 with `npm audit`:
4 high-severity entries, caused by 2 advisories in the dependencies of the
Prisma CLI (`prisma` 7.10.1, a dev dependency of `@vmp/api`).

## Advisories

| Advisory                                                                                  | Package  | Installed | Affected    | Patched  | Type                                       |
| ----------------------------------------------------------------------------------------- | -------- | --------- | ----------- | -------- | ------------------------------------------ |
| [GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9), CVE-2026-139877 | `mysql2` | 3.24.4    | `<= 3.24.6` | `3.25.0` | SQL injection (CWE-89), CVSS 7.4           |
| [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), CVE-2026-121707 | `effect` | 3.20.0    | `<= 3.22.0` | `3.22.1` | Denial of service by slow regex (CWE-1333) |

- `mysql2`: escaping is unsafe when a MySQL server uses the
  `NO_BACKSLASH_ESCAPES` SQL mode.
- `effect`: decoding untrusted input with a `Schema.TemplateLiteral` that has
  several string spans can block the event loop.

## Dependency paths

`npm audit` counts each affected package, which gives four entries:

| Entry            | Direct | Path                                                              |
| ---------------- | ------ | ----------------------------------------------------------------- |
| `mysql2`         | No     | `@vmp/api` > `prisma@7.10.1` > `mysql2@3.24.4`                    |
| `effect`         | No     | `@vmp/api` > `prisma@7.10.1` > `@prisma/config` > `effect@3.20.0` |
| `@prisma/config` | No     | `@vmp/api` > `prisma@7.10.1` > `@prisma/config@7.10.1`            |
| `prisma`         | Yes    | `@vmp/api` > `prisma@7.10.1`                                      |

## Assessment

The project uses PostgreSQL, not MySQL, and no reference to either package was
found in the API build or the Prisma runtime it uses. Exposure is therefore
considered low and limited to running the Prisma CLI.

## Decision

- Keep Prisma 7.10.1 and all dependency versions unchanged.
- No npm `overrides`: Prisma pins these versions, so patched ones would be a
  combination it does not ship.
- Do not run `npm audit fix --force`: it installs Prisma 8.0.1, a breaking major
  upgrade.

## When to review

Review when Prisma publishes a compatible 7.x release that includes
`mysql2 >= 3.25.0` and `effect >= 3.22.1`, when a Prisma 8 upgrade is planned, and
before the first production release. Then run `npm audit` again and update or
remove this file.
