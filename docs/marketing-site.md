# Marketing website

The public pages of the web app: `/`, `/features`, `/how-it-works`, `/pricing`, `/about`,
`/contact`, `/privacy` and `/terms`. They live in `apps/web/src/app/(marketing)/` and are static:
no request to the API, almost no client JavaScript (only the mobile menu and current-page marking).

## Brand

**Postframe** is a provisional name. Trademark and domain checks are still open.

| To change             | Edit                                                        |
| --------------------- | ----------------------------------------------------------- |
| Name, tagline, CTAs   | `apps/web/src/lib/site-config.ts`                           |
| Logo mark             | `apps/web/src/components/brand/logo.tsx` and `app/icon.svg` |
| Page titles and texts | `apps/web/src/lib/seo/pages.ts`                             |
| Social sharing image  | `apps/web/src/app/og-image/route.tsx`                       |

Internal identifiers do not follow the brand and must not be renamed with it: the `vmp_session`
cookie, the `vmp` Redis prefix, the `@vmp/*` packages, database fields and API identifiers.

## Honest copy

Video processing is in development, so the site must not claim otherwise.

- Every capability in `apps/web/src/lib/marketing/content.ts` has a status: `available` or
  `planned`. Pages show the badge from it. Change a status only when the feature really works.
- `SOCIAL_PROOF` is empty. Customer logos, numbers and testimonials appear automatically once real
  ones are added there; until then the section shows an early-access note.
- No prices, plans, credit amounts, processing times or performance figures until they are real.
  `content.test.ts` fails if such figures appear in the copy.
- `/contact` is a placeholder with no address and no form (`siteConfig.contactEmail` is `null`).
- `/privacy` and `/terms` are marked drafts. They must be replaced by reviewed documents before
  video creation opens.

## Search engines

### The public address and search indexing

Two independent settings, both read when `next build` runs (`apps/web/src/lib/seo/site-url.ts`):

**`WEB_APP_URL` sets the address.** Canonical URLs, Open Graph and X cards and structured data
exist only when:

- the build runs with `NODE_ENV=production` (every `next build` does), and
- `WEB_APP_URL` is an `https://` address that is not localhost, a loopback IP or a private name
  (`.local`, `.localhost`, `.internal`, `.test`, `.invalid`). Any path or trailing slash is
  dropped: only the origin is used.

A development server, or a production build without a valid setting, therefore never publishes
localhost or a private address as the canonical site. Setting the address does **not** open the
site to search engines.

**`ENABLE_SEARCH_INDEXING` decides indexing.** Search engines may index the eligible public pages
only when all of these hold; otherwise indexing is off:

- `NODE_ENV` is `production`;
- `ENABLE_SEARCH_INDEXING` is exactly `true` (missing or `false`: off; any other value: off, with a
  build warning that does not print the value);
- `WEB_APP_URL` is a public https address, as above, so an indexed page always has a correct
  canonical URL;
- `VERCEL_ENV` is unset or `production`, so a Vercel preview is never indexed.

While indexing is off, every page is `noindex` (meta tag, plus an `X-Robots-Tag: noindex` header on
every response), the sitemap is empty and robots.txt names no sitemap. robots.txt still allows
crawling, so crawlers can read the `noindex`. Canonical URLs and social cards are the same either
way.

**Pages are prerendered, so both settings must be present when `next build` runs**, not only when
the server starts; changing either needs a new build. Every `next build` prints which case applies:

```
  Public address for canonical URLs and social cards: https://www.example.com
  Search indexing: off (ENABLE_SEARCH_INDEXING is not "true"). Every page is noindex, the sitemap is empty.
```

At runtime the web app separately requires `WEB_APP_URL` to be `https://` (or localhost) in
production before it accepts sign-in forms (`apps/web/src/lib/env.ts`), whether or not the site is
indexed.

### Deploying

1. Set `WEB_APP_URL` to the final public origin, e.g. `https://www.example.com` (https, no path),
   in the environment of the **build** step and of the running server. In a Docker build, pass it as
   a build argument. Use the same value as the API's `WEB_APP_URL`.
2. Leave `ENABLE_SEARCH_INDEXING` unset or `false` until public launch. At launch set it to
   `true` for the production build only (see [deployment.md](deployment.md)).
3. Run the build and check its log for the "Public address" line with that origin and the
   "Search indexing" line you expect.
4. After deploying, check `/robots.txt`, `/sitemap.xml` and the source of `/`. Indexing off:
   robots.txt allows `/` without a sitemap line, the sitemap is empty, `/` is `noindex` with its
   canonical and `og:url` on the real domain. Indexing on: robots.txt names the sitemap, the sitemap
   lists the five public pages on the real domain, `/` is `index, follow`.
5. A placeholder such as `postframe.example` is used only in tests. Never deploy a build made with
   one: its canonical URLs would point at an address nobody can visit.

### What each kind of page gets

With indexing on (with it off, every row is `noindex` and nothing is in the sitemap):

| Pages                                                   | Indexed                              | Sitemap | Canonical | Social cards |
| ------------------------------------------------------- | ------------------------------------ | ------- | --------- | ------------ |
| `/`, `/features`, `/how-it-works`, `/pricing`, `/about` | Yes                                  | Yes     | Yes       | Yes          |
| `/contact`, `/privacy`, `/terms`                        | No (`noindex`)                       | No      | No        | Yes          |
| Account pages, `/status`, `/dashboard`, `/admin`        | Never (`noindex, nofollow` + header) | No      | No        | No           |
| `/healthz`                                              | Never (`X-Robots-Tag`)               | No      | No        | No           |

`robots.txt` blocks nothing, on purpose, with indexing on or off. A crawler has to fetch a page to
read its `noindex`, and a page blocked in robots.txt can still appear in results from links to it.
robots.txt is not access control either: `/dashboard` and `/admin` are protected by sign-in
(`proxy.ts`), and anonymous visitors, crawlers included, get a redirect to `/login` carrying
`X-Robots-Tag: noindex, nofollow`. The private pages' header always wins over the site-wide one
(`lib/seo/robots-headers.ts`).

When the placeholders get real content, set `index: true` in `lib/seo/pages.ts`; the sitemap,
canonical URL and metadata follow.

### Structured data

The home page carries `Organization` and `WebSite` JSON-LD. Deliberately absent:

- `SoftwareApplication`: the product cannot be used yet, so its claims would not be true. Add it at
  launch, with real prices only.
- `FAQPage`: Google shows FAQ results almost only for government and health sites. The FAQ stays on
  the page.
- Ratings and reviews: none exist.

## Keyword plan

There is no keyword-volume data (that needs paid tools), so this plan is based on search intent.
Use each phrase where it reads naturally, never for its own sake.

| Page            | Primary intent                                | Secondary phrases                                          |
| --------------- | --------------------------------------------- | ---------------------------------------------------------- |
| `/`             | video marketing software for small businesses | social media video maker, promotional video maker          |
| `/features`     | automated video editing                       | add captions to video, vertical video maker, remove pauses |
| `/how-it-works` | how to make marketing videos from phone clips | turn raw footage into social media videos                  |
| `/pricing`      | (brand) pricing                               | video editing for small businesses cost                    |

Future landing pages, one intent each, to publish only when the feature they describe exists:
`/use-cases/retail-shops`, `/use-cases/product-brands`, `/use-cases/agencies`,
`/tools/vertical-video`, `/tools/video-captions`. Do not claim AI features.

## Design

- Dark navy hero and final call to action, light content sections; the violet-to-coral gradient only
  on calls to action and highlights. Brand colours are Tailwind tokens in `globals.css` (`ink-*`,
  `brand-*`).
- Fonts: Geist (text) and Bricolage Grotesque (headlines), downloaded at build time by `next/font`
  and served from this site.
- The hero scene is CSS 3D only (`app/(marketing)/marketing.css`), with no 3D library. Sections fade
  in on scroll where the browser supports scroll-driven animations. All motion stops for visitors
  who prefer reduced motion.
- The FAQ uses native `<details>`, so it works without JavaScript.
- Performance: sections below the hero use `content-visibility: auto` (`.pf-defer`), so the browser
  skips styling and laying them out until the visitor scrolls near them; the monospace font is not
  preloaded because no page uses it. Keep both when adding sections or fonts.
