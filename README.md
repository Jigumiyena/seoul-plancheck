# Seoul PlanCheck

**Check it. Fix it. Keep your Seoul day.**

An interactive Seoul itinerary checker that catches closed gates, impossible transfers and backup
plans that fail — then repairs the whole day in one click **without moving the plans you cannot
change**. No login, no backend, no AI at runtime, no paid API: every verdict is deterministic
TypeScript over a verified static dataset, backed by an official source and the day it was checked.

- **Live app (AWS Amplify, Basic / free tier):** <https://seoul-plancheck.amplify.app>
- **Category:** `#commercial-potential` — AWS **Amplify Your Ideas** competition
- **By Korea Travel Hacks** — "Your Korean friend, checking your plans."

> **The aha (a real 2027 date):** Monday **March 1, 2027** is 삼일절 (Independence Movement Day, an
> official 2027 public holiday). On Tuesday **March 2**, Gyeongbokgung is closed as usual on a
> Tuesday — and Deoksugung, the usual Tuesday backup, has its Monday closure shifted to Tuesday by
> the Korea Heritage Service rule. **Both are closed.** The app's one-click
> **Try a Tuesday after a Holiday** loads exactly this day from the official 2027 holiday list.

---

## What v2 changes (v1 → v2)

The v1 live app was independently tested and scored 66/100 with several real defects. v2 fixes
every P0/P1 defect and adds the top product upgrades:

| # | Defect / upgrade | v2 result |
|---|---|---|
| P0-01 | **Overlapping visits passed as "All good"** (Gyeongbokgung 09:30–11:00 + Bukchon 10:00–11:30 = 60 min overlap) | `checkItinerary` now detects every overlap pair (`Your visits overlap by 60 minutes.`) and a conservative **estimated transfer buffer** between consecutive stops (`Estimated transfer time · 10–15 min · estimate`). The "All stops look good" wording is gone. |
| P0-02 | Docs quoted the Tuesday demo counts backwards | All numbers in the README, UI and tests are **measured from the app**: Tuesday Jan 5, 2027 = 3 look good · 1 check first · 2 can't visit (and 1 data note for the planned tower closure). |
| P0-03 | A swapped place that later became `CLOSED` (e.g. after flipping the holiday toggle) was still counted as "fixed" | Fixes are re-checked live: **Fixes applied / Currently resolved / Invalidated / Remaining conflicts** are separate numbers. An invalidated fix is excluded from the fixed count and shown as *Invalidated — not counted as fixed*. |
| P1-01 | Smart Swap offered places already in the day (Changdeokgung, Namsangol) as alternatives | `suggestSwaps` receives `usedPlaceIds`; used places are removed from both suggestions and rejected lists. Fix my day also only uses unused alternatives. |
| P1-02 | The Tuesday demo itself had a 15-min overlap (N Seoul Tower 18:30–19:45 × Cafe Dalgang 19:30) | Demo times fixed: N Seoul Tower 17:45–19:00 → Cafe Dalgang 19:30–20:15. Zero overlaps and zero transfer shortfalls in the demo. |
| P1-03 | The first screen led with the hackathon eyebrow and "Five things a map app does not do" | Headline **"Will your Seoul day actually work?"** with the tagline **"Check it. Fix it. Keep your Seoul day."**; the competition note moved to the footer; the feature section is now **"Five things we check before you leave."** |
| P1-04 | Sungnyemun linked to Changdeokgung's `schGroupCode=cdg`; README used `*.amplifyapp.com`; N Seoul Tower closure phrased as certain | Sungnyemun now links to the general Korea Heritage Service hours page that actually lists it (free, no fee page); Changgyeonggung's code corrected `cbg` → `cgg`; README uses `https://seoul-plancheck.amplify.app`; the tower closure is labelled a **planned notice (VisitKorea) — check before you go** and raises a data note. |

### New in v2

1. **One-click `Fix my day` + locks** — lock a stop's **place** or its **date & time** (e.g. a booked
   4:00 PM tour) and Fix my day will never move it. Repairs run in minimal-change order: time shift →
   unused verified alternative on the same date → day-move **suggestion**; everything is re-validated
   with the same date and holiday rules. Anything it cannot fix is left honestly as **Unresolved**.
2. **Real 2027 Korean public holidays** — 24 verified dates (17 public holidays + 7 substitute
   holidays) from the official 2027 월력요항 / Korea Astronomy and Space Science Institute table, with
   sources and the verification date. Used automatically by the whole-day checker.
3. **Vertical time-axis timeline** — a Before → After comparison, a vertical schedule with time
   gutter, proportional red overlap bars and amber transfer-shortfall bars, and a mobile-first
   390 px layout with a sticky Fix my day / Share bar.
4. **Zero-database share link** — the whole plan is packed into `#plan=` (version, date, place IDs,
   times, durations, lock flags). No names, phone numbers, booking references or hotel addresses.
   Opening the link **re-checks the day with the current rules**. Includes a **Hotel concierge
   example** button for the hotel/guesthouse use case.
5. **40-itinerary public evaluation** — `src/data/evalItineraries.ts` holds 40 itineraries with a
   **hand-verified answer key** (not generated by the engine), `npm run eval` prints the benchmark,
   and the collapsible **Evaluation & transparency** panel in the app shows the measured numbers.

### New in v2.2 (deployment readiness + accessibility)

1. **Neutral map link** — the stop link now reads **Open map ↗** (screen-reader name: *Open map for
   {place} (opens in a new tab)*) instead of showing a third-party map brand in the UI and demo video.
2. **Security headers the Amplify CDN does not add** — the production build injects a
   `Content-Security-Policy` meta into `index.html` (the amplify.app CDN adds `Strict-Transport-Security`
   and `X-Content-Type-Options: nosniff` itself but no CSP, and a static Vite site has no response-header
   setting), plus `referrer`, `color-scheme` and an `app-version` marker. See
   [`docs/deploy-readiness.md`](docs/deploy-readiness.md).
3. **Deploy-readiness gate** — `npm run verify:dist` checks the built `dist/` before upload (CSP meta,
   hashed same-origin assets only, no source maps/env files), and `--live <url>` checks the deployed site
   (`200`, CDN headers, version marker, genuine `404` for unknown paths).
4. **Accessibility** — axe-core (WCAG 2.0–2.2 A/AA + best practice) reports **0 violations** in 8 audited
   states (was 1: WCAG 2.2 target size on the evaluation source links); mobile text inputs are 16 px so
   iOS Safari does not zoom the page on focus.
5. **`amplify.jsonc`** — Gen 3 app config for CLI deploy parity (`npm ci` → `npm run build` → `dist`).

## Measured evaluation (40 hand-verified itineraries)

Run `npm run eval` (also shown live in the app's Evaluation panel, computed at runtime):

| Method | Verdict accuracy | Exact answer key | Missed conflict cases | Missed issue units | False alarms |
|---|---|---|---|---|---|
| v1 · single-place check | **31/40 (77.5%)** | 24/40 | 9 | **16/36** | 0 |
| v2 · whole-day check | **40/40 (100.0%)** | 40/40 | 0 | **0/36** | 0 |

> We tested 40 Seoul itineraries. **16 problems** were missed by single-place checks. Seoul
> PlanCheck v2 caught **36 of 36** expected issues.

The 40 cases (groups: valid 8, closure & holiday 8, last entry & hours 6, Bukchon Red Zone 4,
overlap & transfer 6, backup failure 4, data gap & planned notice 4) were written by hand from
official sources on 2026-12-22. The v1 baseline checks each place on its own with the same date and
holiday set (verdict accuracy 31/40, exact answer key 24/40, misses both overlap/transfer and
backup/data-gap issue units); v2 adds overlap detection, conservative transfer buffers, backup-plan
re-validation and data notes. **75 → 118 automated tests** prove code stability; this 40-itinerary
benchmark is the evidence of usefulness — and the two numbers are kept separate.

## The demos (one click each)

- **Try a Tuesday after a Holiday** — Tue **Mar 2, 2027** (real 삼일절 shift). 5 stops: Gyeongbokgung
  `CLOSED_WEEKDAY`, Changdeokgung `CLOSED_SHIFTED_HOLIDAY` (shifted from Mar 1), Bukchon Red Zone,
  Namsangol and Cafe Dalgang good. Backup failure banner shows Deoksugung and Changgyeonggung
  rejected with the same holiday rule. **Fix my day** swaps Gyeongbokgung → National Museum of Korea
  (unused, verified), leaves Changdeokgung **Unresolved** with a day-move suggestion (Wed Mar 3,
  13:30), and keeps the other three stops.
- **Try a Tuesday in Seoul** — Tue **Jan 5, 2027** (normal winter Tuesday). 6 stops: 3 look good ·
  1 check first · 2 can't visit, **0 overlaps**, **0 tight transfers**, 1 data note (N Seoul Tower
  planned closure notice). Flipping **Simulate: the day before is a public holiday** shows the
  backup-failure moment; if you already swapped to Deoksugung, that fix becomes **Invalidated**
  instead of fixed.
- **Hotel concierge example** — Tue **Jan 5, 2027**, a guest's last day with a **locked 4:00 PM**
  appointment at Namsangol Hanok Village. **Fix my day** repairs Gyeongbokgung → Deoksugung and
  N Seoul Tower → Namsan Cable Car in one click and never moves the locked stop. Then press
  **Share this day** to send the `#plan=` link.
- **Sample Wednesday** — Wed **Jan 6, 2027**, a clean 4-stop day where everything fits
  (`All 4 stops fit the published hours, with no overlapping visits or tight transfers (transfer
  times are estimates).`).

## What it checks

1. **Whole-day state** — every stop against closures → holiday exception/shift → restricted visitor
   window → opening hours / **last entry** / closing time, **plus** every pair for **overlap** and a
   **conservative transfer buffer** (estimated, explicitly labelled, never live traffic).
2. **Smart Swap** — for every non-GO stop: same place + new time (15-min scan), similar experience
   (every candidate re-checked on the same date and time, already-used places excluded), and a
   day-move suggestion (next open day within 14 days).
3. **Fix my day** — a bounded, deterministic, lowest-cost search over time shifts and unused
   alternatives. Locks (`Lock place`, `Lock time`, or both) are hard constraints. Unresolvable
   conflicts stay Unresolved with a day-move suggestion.
4. **Real 2027 holidays** — the full official 2027 list (Seollal Feb 6–9, 삼일절 Mar 1, Labour Day
   substitute May 3, Buddha's Birthday May 13, Chuseok Sep 14–16, substitute holidays Oct 4, Oct 11,
   Dec 27, …). Dates outside 2027 are flagged as **Holiday data: 2027 only**.
5. **Data honesty** — each place carries `verifiedOn`, `sourceUrl`, `caveat`; planned notices and
   unpublished lunar closures are surfaced as data notes rather than guessed.
6. **Share** — `#plan=` fragment with date, place IDs, times, durations and lock bits only.

## The 12 verified places (all with `verifiedOn`, `sourceUrl`, `caveat`)

| Place | Verified on | Official source |
|---|---|---|
| Gyeongbokgung Palace (경복궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=gbg) · [fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=gbg) |
| Deoksugung Palace (덕수궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=dsg) · [fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=dsg) |
| Changdeokgung Palace (창덕궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cdg) · [fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=cdg) |
| Changgyeonggung Palace (창경궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cgg) · [fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=cgg) |
| Sungnyemun Gate (숭례문) | 2026-12-22 | Korea Heritage Service — [visiting hours (general page listing Sungnyemun)](https://royal.khs.go.kr/ROYAL/contents/R702000000.do) — free, no fee listing |
| Bukchon Hanok Village — Red Zone (북촌로11길) | 2026-12-22 | [Seoul newsroom](https://news.seoul.go.kr/culture/archives/526017) · [Jongno Q&A](https://culture.jongno.go.kr/media/ko/conts/111/web.do) |
| Namsangol Hanok Village & Traditional Garden | 2026-12-22 | [hanokmaeul.co.kr/guide](https://hanokmaeul.co.kr/guide) · [extension notice](https://hanokmaeul.co.kr/notice/?bmode=view&idx=176230088) |
| Cafe Dalgang (카페 달강) | 2026-12-22 | [hanokmaeul.co.kr/accommodation](https://hanokmaeul.co.kr/accommodation) |
| N Seoul Tower Observatory | 2026-12-21 | [nseoultower.co.kr](https://www.nseoultower.co.kr/visit/use.asp) · [VisitKorea planned closure notice](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=88026) |
| Namsan Cable Car | 2026-12-21 | [namsancablecar.com/usage.html](https://www.namsancablecar.com/usage.html) |
| Seoul Station → Incheon Airport (AREX) | 2026-12-21 | [AREX express](https://www.airportrailroad.com/train/express/introduce) · [all-stop](https://www.airportrailroad.com/train/normal/introduce) |
| National Museum of Korea (국립중앙박물관) | 2026-12-22 | [museum.go.kr visitor information](https://www.museum.go.kr/MUSEUM/contents/M0101000000.do) |

Full rules, caveats and what is not modelled: [`docs/data-sources.md`](docs/data-sources.md).

## Official 2027 Korean public holidays (24 dates)

Verified **2026-12-22 (Asia/Seoul)** against the Korea Aerospace Administration's 「2027년 월력요항」
announcement (2026-06-29) and the Korea Astronomy and Space Science Institute's 2027 calendar table:

- 2027-01-01 신정 · 2027-02-06~08 설날 연휴 · **2027-02-09 대체공휴일(설날)** · **2027-03-01 삼일절**
- 2027-05-01 노동절 · **2027-05-03 대체공휴일(노동절)** · 2027-05-05 어린이날 · 2027-05-13 부처님오신날
- 2027-06-06 현충일 (no substitute) · 2027-07-17 제헌절 · **2027-07-19 대체공휴일(제헌절)**
- 2027-08-15 광복절 · **2027-08-16 대체공휴일(광복절)** · 2027-09-14~16 추석 연휴
- 2027-10-03 개천절 · **2027-10-04 대체공휴일(개천절)** · 2027-10-09 한글날 · **2027-10-11 대체공휴일(한글날)**
- 2027-12-25 기독탄신일 · **2027-12-27 대체공휴일(기독탄신일)**

Sources are listed in `src/data/holidays2027.ts` and in the in-app Evaluation & transparency panel.
Temporary holidays (임시공휴일) and election days are announced separately and are not included.

## Run it locally

No API keys, no `.env`, no backend. Needs **Node.js 22+** (built and tested with Node 24).

```bash
npm install
npm run dev        # local dev server (Vite)
npm test           # Vitest: 118 tests (65 engine + 22 v2 engine + 11 Fix my day + 3 eval + 17 UI)
npm run eval       # 40-itinerary benchmark (prints the measured v1 vs v2 table)
npm run build      # tsc -b && vite build → dist/
npm run preview    # preview the production build
npm run lint       # oxlint
```

### Measured test output (2026-12-22)

```text
✓ src/engine/__tests__/engine.test.ts (65 tests)
✓ src/engine/__tests__/v2.test.ts (22 tests)
✓ src/engine/__tests__/fixMyDay.test.ts (11 tests)
✓ src/eval/__tests__/benchmark.test.ts (3 tests)
✓ src/__tests__/App.test.tsx (17 tests)
Test Files  5 passed (5)
Tests       118 passed (118)
npm run lint  → 0 warnings, 0 errors
npm run build → dist/assets/index-*.js 324.99 kB (gzip 98.83 kB) · CSS 27.04 kB (gzip 5.74 kB)
```

`npm run eval`:

```text
v1 verdict accuracy: 31/40 (77.5%) · missed issue units 16/36
v2 verdict accuracy: 40/40 (100.0%) · missed issue units 0/36
```

## Architecture

```text
React 19 + Vite 8 + TypeScript 7 (static SPA, no backend)
   │
   ├─ src/engine/       pure deterministic rule engine (no I/O, no LLM)
   │    ├─ time.ts             Asia/Seoul date & wall-clock helpers
   │    ├─ checkPlace.ts       closure rules, holiday shift, window, last entry
   │    ├─ suggestSwaps.ts     time fix · re-validated unused alternatives · next open day
   │    ├─ checkItinerary.ts   counts · overlaps · transfer buffers · backup failure · data notes
   │    ├─ fixMyDay.ts         locked, minimal-change whole-day repair (bounded search)
   │    └─ sharePlan.ts        #plan= encode/decode + strict validation (zero DB)
   ├─ src/data/
   │    ├─ places.ts           12 verified places (static, bundled)
   │    ├─ transferTimes.ts    conservative transfer estimates (clearly labelled)
   │    ├─ holidays2027.ts     official 2027 holidays + sources + verification date
   │    ├─ itinerary.ts        sample · Tuesday · Tuesday-after-holiday · concierge examples
   │    └─ evalItineraries.ts  40 hand-verified evaluation itineraries + answer key
   ├─ src/eval/benchmark.ts    v1 vs v2 measured benchmark (used by npm run eval and the UI panel)
   └─ src/components/          Timeline · BeforeAfter · Receipt · PlacePicker ·
                               EvaluationPanel · HowItWorks
```

- **No AI at runtime.** No LLM, no Bedrock, no external requests; every verdict is reproducible.
- **No backend.** All data ships in the bundle. Share links live entirely in the URL fragment and
  are never uploaded.
- **Hosting:** AWS Amplify Gen 3 app `seoul-plancheck` (`ap-southeast-2`, Basic plan), static
  `dist/` deployment; default `https://seoul-plancheck.amplify.app` domain. No database, auth, S3,
  Route 53, CloudWatch or Bedrock resources.
- Deeper notes: [`docs/architecture.md`](docs/architecture.md) · [`docs/costs.md`](docs/costs.md) ·
  [`docs/data-sources.md`](docs/data-sources.md) · [`docs/deploy-readiness.md`](docs/deploy-readiness.md).

## Zero-cost structure

| Item | Cost | Used? |
|---|---|---|
| AWS Amplify Gen 3 Basic (static hosting) | $0 | Yes |
| Amplify Postgres / auth / data API | $0 | No (not created) |
| LLM / Bedrock / paid API | $0 | No — deterministic TypeScript |
| Map SDK / Places API | $0 | No — plain map search links, shown as **Open map ↗** |
| Custom domain / Route 53 | $0 | No — `https://seoul-plancheck.amplify.app` |
| S3 / CloudFront / Lambda / SES / CloudWatch | $0 | No |
| Affiliate or tracking links | $0 | No — **disabled by default** |

Details and Free plan notes: [`docs/costs.md`](docs/costs.md).

## Built with the AWS Amplify skill in the AWS Agent Toolkit

```bash
aws --version                                   # aws-cli/2.44.6
aws agent-toolkit add-skill --skill-name aws-amplify
# Installed aws-amplify (v3) to Kiro — ~/.kiro/skills.
```

The `aws-amplify` skill (v3, 100 files, `SKILL.md` sha256
`14ff3d02…4cfff551`) was installed with AWS CLI 2.44.6 and its Gen 3 guidance shaped this project's
structure and deployment. In v2.2 its references were applied to concrete deployment-readiness changes:
`core-routes.md` (*Response Headers*, *SPA Deep Links*) for the CSP meta, the CDN header and caching
limits, the `#plan=` fragment and 404 behaviour; `core-app.md` for `amplify.jsonc`; `deployment-rollback.md`
for the CDN cache/purge behaviour. Read the notes in
[`docs/deploy-readiness.md`](docs/deploy-readiness.md) and the evidence in
[`docs/amplify-skill-evidence.md`](docs/amplify-skill-evidence.md)
(also `downloads/aws_agent_toolkit_usage_proof_2026-12-22.md` in the workspace).

## Honest limits

- **2027 only.** Official Korean public holidays are loaded for 2027 (24 verified dates). Other
  years show a *Holiday data: 2027 only* note; temporary holidays and election days are not included.
- **Transfer times are estimates.** Conservative buffers from the Seoul subway map, walking
  distance and known links (e.g. 10–15 min Gyeongbokgung → Bukchon, 20–30 min Jongno → Namsan).
  Live traffic, delays and real-time routing are **not** included.
- **Planned notices are not certainties.** N Seoul Tower's Jan–Mar 2027 closure comes from a
  VisitKorea planned notice and is flagged as such; the museum's 2027 Seollal/Chuseok closure dates
  are not yet published and are flagged as data gaps.
- **Zones, not shops.** Bukchon is checked at Red Zone level (North Village 11-gil area).
- **Not modelled:** Secret Garden (Huwon) timed-tour quotas, real-time changes, events, weather,
  multi-day trips (one day at a time), booking/payment/login.
- **Share links are public to anyone who has the link.** They contain only the date, place IDs,
  times, durations and lock flags — never names, phone numbers, booking references or addresses.
- Place data was verified 2026-12-21 to 2026-12-22; re-check the official link before you go.

## Competition notes

- Category: **`#commercial-potential`** — a free safety check that can later connect to optional,
  clearly disclosed tour bookings for Korea Travel Hacks; affiliate links are intentionally **off**
  in this build.
- Demo video and the AWS Builder Center article are prepared separately and **not submitted** as
  of this commit.
- Built for the **AWS Amplify Your Ideas** competition. Not affiliated with any venue.

## License

[MIT](LICENSE) © 2026 Minwoo Jang
