# Deploy readiness on AWS Amplify Gen 3 (Basic plan)

What the `aws-amplify` skill (v3, installed with `aws agent-toolkit add-skill --skill-name aws-amplify`)
tells a static Vite SPA to expect on an Amplify Gen 3 `*.amplify.app` host, what this build does
about each point, and how it is verified.

App: `seoul-plancheck` · region `ap-southeast-2` · account `255330795292` · plan **Basic** ($0,
"Amplify never bills you on Basic") · default domain `https://seoul-plancheck.amplify.app`.
The live site is redeployed by uploading the prebuilt `dist/` zip in the Amplify Gen 3 console
("My file contains built assets"); no CLI credentials exist in this workspace.

## 1. What the skill says, and what the live host actually does

| Skill reference | Guidance | Measured on the live `amplify.app` host (2026-12-22, v2.1) |
|---|---|---|
| `core-routes.md` → *Response Headers* | "On the app's `amplify.app` hosts the CDN adds `Strict-Transport-Security` and `X-Content-Type-Options: nosniff` … It adds no `Content-Security-Policy` or `X-Frame-Options`: set those in the framework." / "A static site with none of these frameworks cannot set response headers." / "`amplify.jsonc` has no headers setting, and `routes` cannot set one." | `strict-transport-security: max-age=47304000`, `x-content-type-options: nosniff`, `server: CloudFront` (no `X-Powered-By`). **No** `content-security-policy` and **no** `x-frame-options` header. |
| `core-routes.md` → *SPA Deep Links* | `"spa_fallback": "/index.html"` serves `/index.html` for paths without a file extension; never a `"/*"` route (it would also answer `/assets/*.js`); missing files with an extension keep their 404. | Unknown path `/does-not-exist` → `HTTP/2 404`, `content-type: text/plain`, body `Not Found`, `cache-control: no-store`. A missing asset also 404s. |
| `core-routes.md` / `isr-cache.md` / `deployment-rollback.md` | The CDN honours each response's `Cache-Control`; a static site is served with `s-maxage=31536000`; a rollback/promote purges the CDN right after the switch, best effort. | `cache-control: public, max-age=3, s-maxage=31536000, stale-while-revalidate=31536000` on both `index.html` and `/assets/index-*.js·css`; `x-amplify-cache: Miss` on a new deployment, `Hit from cloudfront` afterwards. |
| `core-app.md` / `core-routes.md` | `amplify.jsonc` holds the build settings and routes and is version-controlled with the code; a non-empty value overrides `app edit`. | Console zip-upload deploys do **not** read `amplify.jsonc` (the zip contains the built `dist/` only). |

## 2. What v2.2 changes

> **v3.1.0 (local build, not deployed yet):** every deployment-readiness item below is unchanged;
> `package.json` is now **3.1.0** (the `app-version` meta follows it; `dist/` is built locally and
> `npm run verify:dist` passes 21/21), the test suite is now **166 tests**, and the live site is
> still the previous v3.0.0 deployment until Minwoo approves a push + Amplify redeploy.
> **v3.0.0:** the dataset grew to 32 places and the test suite to 141 tests.

1. **Content-Security-Policy meta (production build only).** Because the CDN adds no CSP and the
   site has no framework that can emit response headers, `vite.config.ts` injects
   `<meta http-equiv="Content-Security-Policy">` into the built `index.html`:

   ```text
   default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
   img-src 'self' data:; font-src 'self'; connect-src 'self';
   object-src 'none'; base-uri 'self'; form-action 'none'
   ```

   - `script-src 'self'` only — no inline script, no `unsafe-eval`; the bundle is one hashed module
     from the same origin.
   - `style-src 'self' 'unsafe-inline'` is required by React inline `style` attributes (the overlap
     bars) and Vite's stylesheet link.
   - `connect-src 'self'` — the app makes no network request at runtime.
   - It is added on `apply: 'build'` only: the Vite dev server's React refresh preamble is an
     inline script and would be blocked by `script-src 'self'`.
   - **Not covered:** `frame-ancestors` / `X-Frame-Options` are ignored in a `<meta>` policy
     (browsers require a real response header) and Amplify Gen 3's static host offers no header
     setting, so click-jacking framing cannot be blocked in this deployment model. This is a
     documented residual gap, not an oversight.
2. **Other document signals in `index.html`.** `referrer: strict-origin-when-cross-origin`,
   `color-scheme: light`, and an `app-version` meta stamped from `package.json` (3.1.0) so a
   redeploy can be confirmed from the HTML alone.
3. **Neutral map link.** The map link text was a third-party map brand; it is now **Open map ↗**
   with the accessible name *Open map for {place} (opens in a new tab)* (WCAG 2.5.3: the visible
   label is contained in the accessible name). The `href` is still a plain
   `https://map.naver.com/p/search/...` search link — no SDK, no API key, no embed.
4. **`amplify.jsonc`** added for CLI-deploy parity (`name: seoul-plancheck`, `npm ci` →
   `npm run build` → `dist`). No `spa_fallback`: this app has no path-based client routes — the
   day travels in the `#plan=` URL fragment, which the browser never sends to the server, so a
   direct open or reload of a shared link is a plain `GET /` and needs no rewrite. Unknown paths
   keep a genuine 404 instead of a soft-200 HTML page.
5. **Deploy-readiness gate: `npm run verify:dist`** (`scripts/verify-dist.mjs`, plain Node, no
   dependencies). Local mode checks the `dist/` that will be zipped: CSP meta present and sane,
   referrer/color-scheme/version metas, single `#root`, no `/src/` dev entry, no external
   origins in HTML, every referenced `/asset` exists, hashed asset names, no `.map`/`.env`/`.ts`
   files, file count and size budget. Live mode (`--live https://seoul-plancheck.amplify.app`)
   checks: `GET /` 200, no route-level CSP (CDN adds none), HSTS + `nosniff`, same-origin assets
   200, `app-version` matches `package.json`, unknown path → plain-text 404, missing asset → 404,
   `/#plan=...` → 200.
6. **Accessibility fixes found by an axe-core audit** (WCAG 2.0/2.1/2.2 A + AA + best practice,
   8 states: desktop default / Tuesday-after-holiday with every `<details>` open / after Fix my
   day / after Share / shared `#plan=` direct open; mobile 390×844 default and Tuesday; console
   errors captured):
   - Before (live v2.1): **1 violation** — `target-size` (WCAG 2.2 AA 2.5.8, serious): the
     evaluation source links were 253 × 12 px. Fixed with `.eval-sources a { display:
     inline-block; padding: 4px 0; }` → ≥ 24 px tall.
   - After (local v2.2 dist): **0 violations**, 0 console errors (CSP active).
   - Mobile: `.picker-search input` (15.2 px) and `.share-result input` (12.2 px) are set to
     16 px under 640 px so iOS Safari does not zoom the page on focus.
   - The new map-link accessible name first tripped `label-content-name-mismatch`; the label now
     starts with the visible text ("Open map for …") and the audit is clean.

## 3. Cache & rollback notes

- `index.html` is served with `max-age=3` (browser) and `s-maxage=31536000` (CDN), the same
  policy as the hashed assets. The CDN copies are purged on promote/rollback (best effort per
  `deployment-rollback.md`); because asset filenames carry a content hash, a stale HTML copy can
  only point to an older build's own hashed files, which stay in the deployment, so there is no
  half-old/half-new mix. Nothing in `amplify.jsonc` or `routes` can change these headers for a
  static site (`core-routes.md`).
- `verify:dist --live` asserts the live `app-version` meta equals `package.json` and that the
  live HTML points at the new hashed assets, each answering 200 — the redeploy check.

## 4. Verification commands

```bash
npm test                      # 141 tests, 6 files
npm run lint                  # oxlint: 0 warnings, 0 errors
npm run build                 # tsc -b && vite build
npm run verify:dist           # 21/21 checks on dist/
npm run verify:dist -- --live https://seoul-plancheck.amplify.app
```

The 2026-12-22 v2.2 run records (commit, deployment id, live HTTP checks, axe audit numbers) are
in the workspace proof log `downloads/aws_agent_toolkit_usage_proof_2026-12-22.md`.
