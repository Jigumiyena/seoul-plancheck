# Architecture

Seoul PlanCheck v2 is a static single-page app with a deterministic rule engine. There is no
backend, no database, no LLM and no external API at runtime. The whole product is:

```
React 19 + Vite 8 + TypeScript 7 (browser)
        │
        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  src/engine/   — pure TypeScript, no I/O, no randomness                 │
│                                                                         │
│  checkStop(place, date, start, durationMin, holidays)                   │
│      │ 1. special closure (planned notice, New Year)                    │
│      │ 2. recurring gallery closure (first Monday)                      │
│      │ 3. regular weekly closure + holiday exception                    │
│      │ 4. shifted closure (Korea Heritage Service rule)                 │
│      │ 5. restricted visitor window (Bukchon Red Zone)                  │
│      │ 6. opening hours / last entry / closing time                    │
│      ▼                                                                  │
│  suggestSwaps(..., usedPlaceIds)                                        │
│      │ a. same place, better time (15-min scan)                         │
│      │ b. unused similar experience — EVERY candidate re-checked        │
│      │    with checkStop() on the same date & time                      │
│      │ c. keep the place — next open day (14-day horizon)               │
│      ▼                                                                  │
│  checkItinerary(stops, date, holidays)                                  │
│      │ counts (GO / CAUTION / CLOSED)                                   │
│      │ overlaps (every pair) → "Your visits overlap by N minutes."     │
│      │ transferConflicts → conservative ESTIMATED buffer shortfall     │
│      │ failedBackups → "the backup plan can fail too"                   │
│      │ dataWarnings → 2027-only holidays, planned notices, lunar gap    │
│      │ conflicts + issueTypes                                           │
│      ▼                                                                  │
│  fixMyDay(stops, date, holidays)                                        │
│      │ locked stops are hard constraints (lockPlace / lockTime)         │
│      │ bounded lowest-cost search: time shift → unused swap →           │
│      │ day-move suggestion; anything left is Unresolved                 │
│      ▼                                                                  │
│  sharePlan.ts — #plan= encode/decode + strict validation (zero DB)      │
└─────────────────────────────────────────────────────────────────────────┘
        │
        ▼
src/data/places.ts         — 32 verified places (verifiedOn · sourceUrl · caveat · setting)
src/data/transferTimes.ts  — conservative transfer estimates (labelled, no live traffic)
src/data/holidays2027.ts   — 24 official 2027 Korean public holidays + sources
src/data/itinerary.ts      — sample · Tuesday · Tuesday-after-holiday · concierge examples
src/data/evalItineraries.ts— 55 hand-verified evaluation itineraries + answer key
src/eval/benchmark.ts      — v1 vs v2 measured benchmark (npm run eval + in-app panel)
src/components/            — Timeline · BeforeAfter · Receipt · PlacePicker ·
                             EvaluationPanel · HowItWorks
```

## Why a deterministic engine

- **$0 runtime.** No token costs, no Bedrock, no rate limits, no API keys.
- **No hallucination.** A verdict is a pure function of `(place, date, time, holidays)`; the
  same inputs always produce the same answer, and every answer points at an official source.
- **Explainable.** Each verdict carries a code (`CLOSED_WEEKDAY`, `CLOSED_SHIFTED_HOLIDAY`,
  `TOO_LATE_FOR_LAST_ENTRY`, `CLOSES_SOON`, `RESTRICTED_OVERRUN`, …), a one-line reason, the
  effective hours used, and a receipt with the source URL and verification date.
- **Offline-tolerant.** The dataset ships in the JS bundle. If any backend went to sleep, the
  check still works (there is no backend in this build).

## Dates and time zones

- All dates are `YYYY-MM-DD` calendar dates in **Asia/Seoul**; all times are wall-clock
  `HH:MM` in Seoul. Seoul has no DST.
- Weekday arithmetic is done on the UTC calendar date (`Date.UTC(y, m-1, d).getUTCDay()`), so
  a device in another time zone cannot shift the weekday. `nowInSeoul()` uses
  `Intl.DateTimeFormat` with `timeZone: 'Asia/Seoul'`.

## The closure-shift rule (the aha)

Korea Heritage Service rule (palaces and tombs):

> If a regular closure day overlaps a public holiday or substitute holiday, the site opens and
> the **next non-holiday** becomes its regular closure day.

For a date `d`, `getClosureStatus()` checks:

1. If `d`'s weekday is a regular closure weekday:
   - `strict` rule → closed even on holidays (Cafe Dalgang).
   - `holidayOpen` → open on a holiday, no closure moved (Namsangol Hanok Village).
   - `holidayShift` → open on a holiday; the next non-holiday closes instead (palaces).
2. Otherwise, for each of the previous 7 days `c`: if `c` was a closure weekday and a holiday,
   find the first non-holiday after `c`. If that day is `d`, `d` is CLOSED with
   `CLOSED_SHIFTED_HOLIDAY`.

Real 2027 example (from the official 2027 월력요항, covered by tests and the one-click
**Try a Tuesday after a Holiday** demo):

| Date | Holiday? | Gyeongbokgung (closed Tue) | Deoksugung (closed Mon) | Changdeokgung (closed Mon) |
|---|---|---|---|---|
| Mon Mar 1, 2027 | 삼일절 (public holiday) | open | open (holiday exception) | open (holiday exception) |
| Tue Mar 2, 2027 | normal | **closed** (regular Tuesday) | **closed** (Monday's closure moved here) | **closed** (shifted) |
| Wed Mar 3, 2027 | normal | open | open | open |

So the usual "Tuesday Gyeongbokgung → Deoksugung" swap fails on Mar 2. Smart Swap re-runs
`checkStop()` for every unused alternative on the same date and rejects Deoksugung,
Changdeokgung and Changgyeonggung with `CLOSED_SHIFTED_HOLIDAY`, then offers the National
Museum of Korea (open Tuesday) or moving the day. The 2027 calendar also produces the same
all-palace-closed Tuesday on Feb 10, May 4, Jul 20, Aug 17, Sep 17 (Gyeongbokgung only),
Oct 5, Oct 12 and Dec 28.

## Verdict rules

| Code | Verdict | When |
|---|---|---|
| `OPEN` | GO | Arrival is inside opening hours, at or before last entry, and the visit fits before closing (or inside the Red Zone visitor window). |
| `OPEN_HOLIDAY_EXCEPTION` | GO | Arrival would normally be a closure day, but the date is a public holiday. |
| `TOO_EARLY` | CAUTION | Arrival is before opening (or before the 10:00 Red Zone visitor window). |
| `CLOSES_SOON` | CAUTION | Arrival is valid but the planned duration runs past closing time. |
| `RESTRICTED_OVERRUN` | CAUTION | Red Zone visit would run past 17:00 (fine risk up to ₩100,000). |
| `CLOSED_WEEKDAY` | CLOSED | Regular closure day. |
| `CLOSED_SHIFTED_HOLIDAY` | CLOSED | Regular closure moved here after a holiday. |
| `CLOSED_SPECIAL` | CLOSED | Dated notice: N Seoul Tower observatory Jan–Mar 2027 (planned), museum New Year's Day. |
| `CLOSED_FIRST_MONDAY` | CLOSED | Museum galleries on the first Monday of Mar / Jun / Sep / Dec. |
| `TOO_LATE_FOR_LAST_ENTRY` | CLOSED | Arrival is after last entry (even if the gate is still open). |
| `RESTRICTED_OUTSIDE_WINDOW` | CLOSED | Red Zone before 10:00 or after 17:00. |

## Unpublished / notice-based stops — Check first (v3.1.0, P0-01)

`checkStop()` evaluates the confirmed rules first, then `applyNoticeUncertainty()` can only
downgrade to **CAUTION** — never soften a confirmed closure and never keep a hard verdict on
unpublished data:

| Data gap | When | Result |
|---|---|---|
| `calendar-not-published` | date past `publishedThrough` (Seoul Sky after 2027-01-31) | `HOURS_NOT_PUBLISHED` (Check first — hours not published yet, “may work”) or `HOURS_NOT_PUBLISHED_LATE` (Possible late arrival — projected last entry passed). Never `GO`, never `CLOSED`. |
| `monthly-closure-notice` | date falls on `closureWeekday` (The Hyundai Seoul, Monday) | `MONTHLY_CLOSURE_NOT_CHECKED` (Check first) — other days keep their published hours + data note. |
| `seasonal-feature-notice` | any date (Banpo Hangang Park fountain season not announced) | `SEASONAL_FEATURE_NOT_CHECKED` (Check first) — park visit and fountain show kept separate; wording splits in-season (Apr–Oct) vs out of season. |

All four codes map to `issueType: 'data-gap'`, carry `StopCheck.uncertain: true` and a
`StopConflict.uncertain` flag. They count in `counts.caution` (the top “check first” count).
**Fix my day never generates a repair candidate for an uncertain conflict** — it leaves the stop
untouched, records it in `unresolved[]` with a `suggestion` (`FixMyDaySuggestion`: projected time
or a notice to check) and the UI shows it as *Suggestion (not applied)*.

## Whole-day checks (v2)

- **Overlap** — for every pair sorted by arrival time, if the later visit starts before the
  earlier one ends: `overlaps[]` with `overlapMin` and a plain-English reason
  (`You're still at Gyeongbokgung Palace (until 11:00 AM) when your … visit begins at 10:00 AM.`).
  Both places can still be individually `GO`; the whole day is not.
- **Transfer buffer** — for each consecutive non-overlapping pair, `getTransferEstimate()`
  returns a conservative `minutes` (the high end of its published range). If the gap is smaller,
  `transferConflicts[]` records `gapMin`, `requiredMin`, `shortfallMin` and states clearly that
  the time is an estimate with no live traffic.
- **Data warnings** — `HOLIDAY_DATA_UNAVAILABLE` (date outside 2027), `PLANNED_CLOSURE_NOTICE`
  (N Seoul Tower planned notice), `UNPUBLISHED_LUNAR_CLOSURE` (museum on Seollal/Chuseok 2027).
- **Backup failure** — a non-GO stop whose rejected alternatives include a
  `CLOSED_SHIFTED_HOLIDAY` candidate (`failedBackups`).

## Smart Swap

`suggestSwaps(place, stop, date, holidays, placeMap, usedPlaceIds)` runs only for non-GO stops:

1. **Time fix** — scan 05:00–23:45 in 15-minute steps for `GO` slots, using the same place.
   Too-early arrivals get the earliest valid slot; too-late arrivals get the latest valid slot
   before the original time.
2. **Similar experience** — each curated `place.alternatives` entry not in `usedPlaceIds` is
   checked at the same date, arrival time and duration. `GO` alternatives become swap
   suggestions; everything else is listed in `rejected` (with its code and reason) so the UI can
   show *why* a backup failed. Places already in the day are never offered or listed.
3. **Move the day** — scan the next 14 days for the first day where the place is `GO` at the
   same time (or the nearest valid time).

## Fix my day

`fixMyDay(stops, date, holidays)` performs a bounded, deterministic lowest-cost search over
stop states (max 200 expansions):

- **Hard constraints:** `lockPlace` keeps the stop's place; `lockTime` keeps its date & arrival
  time; both together keep the stop completely fixed.
- **Priority:** remove closure / hours / window conflicts first, then overlaps and transfer
  shortfalls. Candidate costs prefer a small time shift over a place swap, and break ties using
  the curated `alternatives` order.
- **Candidates:** nearest valid arrival times for the same place; unused verified alternatives
  that are `GO` at the same time (or at their nearest valid time); for a pair conflict, shift the
  later stop to `end + buffer` or the earlier stop to `start − buffer − duration` (rounded to 15
  minutes and snapped to a valid slot when possible).
- **Result:** `changes[]`, `unresolved[]` (with a day-move suggestion for closed places), plus
  counts (`keptPlaceCount`, `keptTimeCount`, `lockedKeptCount`, `totalShiftMin`,
  `addedCostKrw`). The whole result is re-checked with `checkItinerary()` under the same date and
  holiday set.

## Fix records & invalidation (P0-03)

Applying a Smart Swap / Fix my day action records a `FixRecord` with one or more `FixChange`s
(before snapshot, after snapshot, reason) and an undo snapshot. Every render re-checks each change
against the live itinerary:

| Status | Meaning |
|---|---|
| `resolved` | The stop still has the applied place/time and currently passes with no conflict → counted as **fixed**. |
| `invalidated` | The same applied change now fails under the current date/holiday rules → **not counted as fixed**; shown separately as *Invalidated*. |
| `superseded` / `removed` | The stop was edited again or removed later — kept only as history. |

The summary bar shows **Fixes applied · Currently resolved · Invalidated · Remaining conflicts**
and the headline sentence is computed as `found = remaining + resolved` (invalidated conflicts are
already back in `remaining`).

## Share links (zero DB)

`sharePlan.ts` packs `{ v: 2, d: date, s: [[placeId, start, durationMin, lockBits], …], h? }` as
base64url into the URL fragment (`#plan=...`). Decoding is strict: version 2, valid ISO date,
known and unique place IDs, valid `HH:MM`, integer duration 15–240, lock bits 0–3, max 12 stops,
max 4,000 chars. Anything else is rejected. Opening a link re-runs the deterministic checker, so
the result always reflects the current data. No name, phone, booking reference or address field
exists in the format.

## Evaluation benchmark

`src/eval/benchmark.ts` runs the 55 itineraries in `src/data/evalItineraries.ts` through:

- **Baseline · Single-place checks** — `checkStop()` per stop only (same date and holiday set; no
  data-gap check — data-gap verdicts are filtered out of the baseline so its definition stays stable);
- **Current engine · Whole-day checks** — `checkItinerary()` (adds overlaps, transfer buffers,
  backup re-validation, data notes and the v3.1 Check first handling for unpublished data).

Measured on 2026-12-22 (v3.1.0): Baseline expected-verdict match **44/55**, missed issue units
**18/45**, missed conflict cases **11**; Current engine **55/55 predefined cases matched**,
**0/45** missed, **0** false alarms. The panel shows no “100%” claim and adds: *Matched all 55
predefined itinerary verdicts and detected all 45 expected issues in our internal evaluation.
These results do not establish real-world accuracy.* The same function feeds the in-app Evaluation
& transparency panel and `npm run eval`.

## Data model

Each place (`src/data/places.ts`) has:

- `id`, `name`, `koreanName`, `category`, `area`, `setting` (`indoor` | `outdoor` | `mixed`), `summary`
- `admissionKrw`, `admissionNote`
- `hours`: `seasonal` | `fixed` | `byWeekday` | `weekdayWeekend` | `window` | `always`
  (`SeasonWindow` supports `weekdayOverrides`; `DayWindow` supports `from`/`to` date bounds)
- `closedWeekdays`, `closedRule` (`strict` | `holidayOpen` | `holidayShift`)
- `specialClosures[]` (with `planned?: boolean`), `firstMondayClosures`, `temporaryHours[]`,
  `dataGaps[]` (`lunar-holiday-closure` | `monthly-closure-notice` with `closureWeekday` |
  `seasonal-feature-notice` with `featureMonths` | `calendar-not-published` with `publishedThrough`),
  `fineKrw`
- `sourceUrl`, `sourceLabel`, `extraSources[]`, **`verifiedOn`**, `validUntil`, **`caveat`**, `badge`
- `intentTags`, `alternatives` (curated swap candidates), `suggestedMinutes`, `mapQuery`

`verifiedOn` is the day the official source was checked. `validUntil` is when a temporary rule
ends. They are never conflated.

## Hosting (zero cost)

- Target: **AWS Amplify** (Gen 3 app `seoul-plancheck`, Basic plan, `ap-southeast-2` Sydney),
  default `https://seoul-plancheck.amplify.app` URL. No custom domain, Route 53, S3, CloudWatch
  or Bedrock resources are created by this app.
- Build: `npm ci` → `npm run build` → `dist/` (static files only; ~325 kB JS, ~27 kB CSS,
  99 kB gzipped JS).
- No environment variables, no secrets, no `.env`.

## Tests

- `src/engine/__tests__/engine.test.ts` — 66 tests: date/time helpers, seasons, last entry vs
  closing, holiday-shift cases, Namsangol temporary extension, Cafe Dalgang, Bukchon Red Zone
  window, N Seoul Tower closure, cable car, AREX, National Museum, Smart Swap re-validation,
  whole-itinerary demo cases and data integrity.
- `src/engine/__tests__/v2.test.ts` — 22 tests: P0-01 overlap & transfer buffer, P1-01 used-place
  exclusion, official 2027 holidays (all 24 dates + weekdays + all Monday-holiday shifts), data
  warnings & source coherence, share URL round-trip/validation/re-check, 55-itinerary agreement,
  Fix my day unused-alternative rule.
- `src/engine/__tests__/v3.test.ts` — 21 tests: 32-place data integrity and settings, all-pairs
  transfer estimates, War Memorial holiday shift/last entry, MMCA no weekly closure, Leeum 17:30
  cutoff, Seoul Museum of History holidayOpen (no shift), National Folk Museum Wednesday override,
  DDP Seollal/Chuseok closures, Gwangjang Sunday food alley, N Seoul Tower Plaza vs observatory,
  Seoul Sky 2026→2027 hour switch, Jogyesa/Bongeunsa/Starfield/areas hours, and the three new data
  note types (Seoul Sky calendar, The Hyundai monthly closure, Banpo seasonal fountain).
- `src/engine/__tests__/v31.test.ts` — 22 tests: P0-01 unpublished Seoul Sky (Check first / Possible
  late arrival / boundary Jan 31 / counts / Fix my day suggestion only / mixed day), Hyundai Monday
  monthly closure, Banpo in- and out-of-season Check first, P1-01 holiday-Monday wording, P1-02
  22 verified transfer pairs (values, scale, provenance, fallback labels, 30-minute Gwangjang →
  N Seoul Tower Plaza shortfall).
- `src/engine/__tests__/fixMyDay.test.ts` — 11 tests: holiday demo fix + honest Unresolved and
  day-move suggestion, full Tuesday demo repair, locked 4 PM concierge fix, lockPlace/lockTime/both,
  overlap repair, no-op on a clean day.
- `src/eval/__tests__/benchmark.test.ts` — 3 tests: 55 cases, v2 exact 55/55, v1 baseline misses
  11 conflict cases / 18 issue units.
- `src/__tests__/App.test.tsx` — 21 UI tests: user-first hero, sample Wednesday, Tuesday demo,
  Tuesday-after-holiday demo, overlap regression, tight-transfer regression, Fix my day with
  Unresolved + day move, concierge lock preservation, P0-03 invalidation counters, undo, time fix,
  locks, date reset, clear/add, share link round-trip, evaluation panel, P1-03 hero copy, B2B
  concierge section + honest hypothesis, P0-01 Seoul Sky suggestion flow, receipt, map link.

Run: `npm test` (Vitest, jsdom) → 166 passed (7 files). `npm run eval` prints the benchmark.

## Honest limits

- Official Korean public holidays are loaded for **2027 only** (24 verified dates). Temporary
  holidays and election days are not included; other years show a data note.
- Transfer times between stops are **conservative estimates**, not live routing — 22 high-risk
  pairs were verified against public map lookups (2026-12-22) and the rest use zone fallbacks
  labelled *not individually verified*; live traffic is always excluded.
- Unpublished / notice-based dates can only be **Check first** (Seoul Sky calendar past Jan 31
  2027, Hyundai Seoul Mondays, Banpo fountain season) — provisional-forecast wording is used and
  Fix my day suggests instead of changing them.
- N Seoul Tower's Jan–Mar 2027 observatory closure is a **planned notice** (VisitKorea); the
  museum's 2027 lunar-holiday closures are **not yet published** (data gap). v3 adds data notes
  for The Hyundai Seoul's monthly Monday closure, Banpo's not-yet-announced 2027 fountain season
  and Seoul Sky's calendar past Jan 31, 2027.
- Individual shops inside areas are not checked; only the verified places in `src/data/places.ts`.
  Seoul Forest is checked as a 24h park (its gardens close on Mondays); Gwangjang Market models
  the food alley (the general market closes Sundays).
- No booking, payment, login or user accounts. No affiliate links. Share links are public to
  anyone holding the URL and contain no personal data.
