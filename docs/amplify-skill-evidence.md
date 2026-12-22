# AWS Agent Toolkit — `aws-amplify` skill evidence

This document records how the **AWS Amplify skill** in the **AWS Agent Toolkit** was installed
and used for Seoul PlanCheck. It is evidence for the "Agent Toolkit" requirement of the AWS
Amplify Your Ideas competition ("Proof that the Amplify skill was installed in the AWS Agent
Toolkit, and used to build your app").

Captured: **2026-12-22 14:22–14:23 KST** (Asia/Seoul).

## 1. Environment

| Tool | Version / note |
|---|---|
| Node.js | `v24.11.0` (not preinstalled in the sandbox; downloaded from nodejs.org and unpacked into `work/tools/node24`) |
| npm | `11.6.1` |
| AWS CLI | `aws-cli/2.44.6` (installed with the official `awscli-exe-linux-x86_64.zip` installer) |
| GitHub CLI | `gh` — logged in as `@Jigumiyena` (token redacted) |

## 2. Install command & output

```console
$ aws --version
aws-cli/2.44.6 Python/3.14.10 Linux/6.12.123-guest-1.2 exe/x86_64.debian.13

$ aws agent-toolkit add-skill --skill-name aws-amplify
```

First run (no AI coding-agent config directory in the sandbox):

```text
aws: [ERROR]: An error occurred (ParamValidation): No supported AI coding agents found.
```

Per the AWS Agent Toolkit User Guide ("AWS CLI"), the CLI detects supported agents by the
presence of their configuration directories (e.g. `~/.kiro` for Kiro). None was installed in the
sandbox, so an agent config directory was created and the command re-run:

```console
$ mkdir -p ~/.kiro
$ aws agent-toolkit add-skill --skill-name aws-amplify
  Installed aws-amplify (v3) to Kiro — ~/.kiro/skills.
```

Installed-skill listing:

```console
$ aws agent-toolkit list-installed-skills
{
    "skills": [
        {
            "agent": "Kiro",
            "name": "aws-amplify",
            "path": "/workspace/.kiro/skills/aws-amplify/SKILL.md"
        }
    ]
}
```

Skill files: **100 files** under `~/.kiro/skills/aws-amplify/` (`SKILL.md` + `references/*.md`).

```text
sha256  SKILL.md = 14ff3d0279a0b3cd783ef6f13881cd97fbfe05a9ff7fe2bf0679a6974cfff551
```

`SKILL.md` front-matter: `name: aws-amplify`, `version: 3`.

## 3. How the skill was used

- **Gen 3 structure.** The skill's `getting-started.md` guided the project shape: a Vite static
  SPA whose `deploy.output_directory` is `dist`, with no backend needed for this app, and
  deployment on the **Amplify Gen 3 Basic** plan (free; "Amplify never bills you on Basic").
- **Amplify Gen 3 CLI availability** was verified: `aws amplifygen3 create` is present in CLI
  2.44.6. With no credentials configured it answered:

  ```text
  AWS credentials not found. Configure credentials and try again.
  Nothing was created: no app, no IAM roles and no amplify.jsonc.
  ```

- **Deployment route.** `aws login --remote --region ap-southeast-2` starts the AWS Builder ID
  OAuth device flow; in this environment the cross-device confirmation page did not complete, so
  CLI credentials were not obtained. Instead the app was created and deployed through the
  Amplify Gen 3 console in `ap-southeast-2` using **"Continue with .zip upload"** — the same
  Gen 3 app type (Vite framework detected: `npm ci` → `npm run build` → `dist`), **without**
  adding a database/auth or any paid resource.
- **Deployment result** (see screenshot `downloads/aws_amplify_gen3_console_overview_2026-12-22.png`):

  | Field | Value |
  |---|---|
  | App | `seoul-plancheck` (Amplify Gen 3, region `ap-southeast-2`, account `255330795292`) |
  | Deployments | `7avakpmyua` → `production` — **Succeeded** (8s); `jc5cudgpju` → `production` — **Succeeded** (5s, copy refinements) |
  | Source | Zip upload (source zip; server-side build) |
  | Live URL | <https://seoul-plancheck.amplify.app> |
  | HTTP check | `HTTP/2 200` (CloudFront, `x-amplify-cache: Miss`) |

- The skill's `references/deployment-deploy.md` and `core-app.md` rules were followed for the
  free-tier constraints: default `*.amplifyapp.com` domain, no custom domain/Route 53, no
  separate S3/CloudFormation/CloudWatch resources, no affiliate/tracking scripts.

## 4. Live verification (2026-12-22 14:31–14:33 KST)

- `curl -I https://seoul-plancheck.amplify.app/` → **HTTP/2 200**, assets
  `assets/index-8teRZ5Pq.js` (200) and `assets/index-Ciu0p1UY.css` (200).
- In a fresh browser tab: page renders; clicking **Try a Tuesday in Seoul** loads Tuesday,
  Jan 5, 2027 with 3 look good / 1 check first / 2 can't visit; toggling **Monday before is a
  public holiday** shows *"A backup plan can fail for the same reason as the original plan."*;
  Smart Swap rejects Deoksugung, Changdeokgung and Changgyeonggung with *"Monday's closure moved
  to Tuesday"* and applies the National Museum of Korea swap; the **Before → After** panel
  appears.
- Screenshots saved in `downloads/`:
  - `seoul_plancheck_live_aha_2026-12-22.png`
  - `seoul_plancheck_live_swap_2026-12-22.png`
  - `seoul_plancheck_live_beforeafter_2026-12-22.png`
  - `aws_amplify_gen3_console_overview_2026-12-22.png`
- Full raw log in the workspace: `downloads/aws_agent_toolkit_proof_2026-12-22.txt`.

## 5. What is not included

- No AWS credentials, tokens or passwords are stored in this repository or in this document.
- The CLI `aws amplifygen3 deploy` route remains available once an owner completes `aws login`
  with the Builder ID; the console deployment above is the same Gen 3 app and uses no paid plan.
- No Paid plan upgrade, no custom domain/Route 53, no database/auth backend were created.

## 6. v2.2 — skill-guided deployment-readiness improvements (2026-12-22 evening KST)

After the 47th ChatGPT review rated v2.1 🟡 83/100 and flagged that the skill had only been read as
reference material, the installed skill (`~/.kiro/skills/aws-amplify`, v3, 100 files,
`SKILL.md` sha256 `14ff3d02…4cfff551`) was re-read for its **Gen 3 hosting references** and applied
to concrete deployment-readiness changes in this repository:

| Skill reference | Fact used | Change made |
|---|---|---|
| `references/core-routes.md` → *Response Headers* | amplify.app CDN adds `Strict-Transport-Security` + `X-Content-Type-Options: nosniff` but **no** CSP / `X-Frame-Options`; a static site cannot set response headers and `amplify.jsonc` has no headers setting | `vite.config.ts` build-only plugin injects a `Content-Security-Policy` meta + `app-version` meta into `dist/index.html`; `index.html` adds `referrer` + `color-scheme` metas; residual gap (`frame-ancestors`) documented in `docs/deploy-readiness.md` |
| `references/core-routes.md` → *SPA Deep Links* | `spa_fallback` only when there are path routes; never `"/*"`; extension-less missing paths get index.html, missing files keep 404 | Verified the live host returns a genuine plain-text `404` for unknown paths; the app is single-page with `#plan=` fragments (hash never reaches the server) → no fallback added, reason recorded in `amplify.jsonc` |
| `references/core-app.md`, `core-routes.md` | `amplify.jsonc` is the version-controlled Gen 3 app config (`deploy.install/build/output_directory`) | Added `amplify.jsonc` (`name: seoul-plancheck`, `npm ci` → `npm run build` → `dist`) for CLI deploy parity; noted that the console zip-upload path does not read it |
| `references/isr-cache.md`, `deployment-rollback.md` | static site served with `s-maxage=31536000`; CDN honours `Cache-Control`; purge on promote is best effort | Measured live `cache-control` on `index.html` and hashed assets; documented why content-hashed asset names keep a stale HTML copy safe |
| *Deployment readiness* (P0-01 suggested checks) | direct navigation, shared itinerary URLs, static asset handling, genuine 404 | Added `scripts/verify-dist.mjs` (`npm run verify:dist` local + `--live <url>` modes) and ran it against `dist/` and the redeployed site |

Also in v2.2 (not from the skill, from the same review): the map link text became neutral
**Open map ↗** (no third-party map brand in the UI/demo video), axe-core audits went from 1
violation (WCAG 2.2 target size) to 0, and mobile text inputs are 16 px (no iOS focus zoom).

Details: [`docs/deploy-readiness.md`](deploy-readiness.md).
