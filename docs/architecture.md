# Architecture

Seoul PlanCheck is a static single-page app with a deterministic rule engine. There is no
backend, no database, no LLM and no external API at runtime. The whole product is:

```
React 19 + Vite 8 + TypeScript 7 (browser)
        │
        ▼
┌─────────────────────────────────────────────────────────────┐
│  src/engine/   — pure TypeScript, no I/O, no randomness     │
│                                                             │
│  checkStop(place, date, start, durationMin, holidays)       │
│      │ 1. special closure (planned renovation, New Year)    │
│      │ 2. recurring gallery closure (first Monday)          │
│      │ 3. regular weekly closure + holiday exception        │
│      │ 4. shifted closure (Korea Heritage Service rule)     │
│      │ 5. restricted visitor window (Bukchon Red Zone)      │
│      │ 6. opening hours / last entry / closing time        │
│      ▼                                                      │
│  suggestSwaps(...)                                          │
│      │ a. same place, better time (15-min scan)             │
│      │ b. similar experience — EVERY candidate re-checked   │
│      │    with checkStop() on the same date & time          │
│      │ c. keep the place — next open day (14-day horizon)   │
│      ▼                                                      │
│  checkItinerary(stops, date, holidays)                      │
│      │ counts (GO / CAUTION / CLOSED)                       │
│      │ failedBackups → "the backup plan can fail too"       │
└─────────────────────────────────────────────────────────────┘
        │
        ▼
src/data/places.ts   — 12 verified places (static, bundled)
        │                each with verified_on · source_url · caveat
        ▼
src/components/      — mobile-first UI: StopCard, Receipt, BeforeAfter,
                        PlacePicker, HowItWorks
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

Worked example (covered by tests):

| Date | Holiday? | Gyeongbokgung (closed Tue) | Deoksugung (closed Mon) |
|---|---|---|---|
| Mon Jan 4, 2027 | public holiday | open | open (holiday exception) |
| Tue Jan 5, 2027 | normal | **closed** (regular Tuesday) | **closed** (Monday's closure moved here) |
| Wed Jan 6, 2027 | normal | open | open |

So the usual "Tuesday Gyeongbokgung → Deoksugung" swap fails on that Tuesday. Smart Swap
re-runs `checkStop()` for every alternative on the same date and rejects Deoksugung,
Changdeokgung, Changgyeonggung and Sungnyemun with `CLOSED_SHIFTED_HOLIDAY`, then offers the
National Museum of Korea (open Tuesday) or moving the day to Wednesday.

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
| `CLOSED_SPECIAL` | CLOSED | Dated notice: N Seoul Tower observatory Jan–Mar 2027; museum New Year's Day. |
| `CLOSED_FIRST_MONDAY` | CLOSED | Museum galleries on the first Monday of Mar / Jun / Sep / Dec. |
| `TOO_LATE_FOR_LAST_ENTRY` | CLOSED | Arrival is after last entry (even if the gate is still open). |
| `RESTRICTED_OUTSIDE_WINDOW` | CLOSED | Red Zone before 10:00 or after 17:00. |

## Smart Swap

`suggestSwaps(place, stop, date, holidays, placeMap)` runs only for non-GO stops:

1. **Time fix** — scan 05:00–23:45 in 15-minute steps for `GO` slots, using the same place.
   Too-early arrivals get the earliest valid slot; too-late arrivals get the latest valid slot
   before the original time.
2. **Similar experience** — each curated `place.alternatives` entry is checked at the same
   date, arrival time and duration. `GO` alternatives become swap suggestions; everything else
   is listed in `rejected` (with its code and reason) so the UI can show *why* a backup failed.
3. **Move the day** — scan the next 14 days for the first day where the place is `GO` at the
   same time (or the nearest valid time).

Applying a suggestion records a `FixRecord` (before snapshot, after snapshot, undo snapshot).
The **Before → After** panel shows the comparison and flags when a later change (e.g. flipping
the public-holiday toggle) makes the applied fix no longer valid.

## Data model

Each place (`src/data/places.ts`) has:

- `id`, `name`, `koreanName`, `category`, `area`, `summary`
- `admissionKrw`, `admissionNote`
- `hours`: `seasonal` | `fixed` | `byWeekday` | `weekdayWeekend` | `window` | `always`
- `closedWeekdays`, `closedRule` (`strict` | `holidayOpen` | `holidayShift`)
- `specialClosures[]`, `firstMondayClosures`, `temporaryHours[]`, `fineKrw`
- `sourceUrl`, `sourceLabel`, `extraSources[]`, **`verifiedOn`**, `validUntil`, **`caveat`**, `badge`
- `intentTags`, `alternatives` (curated swap candidates), `suggestedMinutes`, `mapQuery`

`verifiedOn` is the day the official source was checked. `validUntil` is when a temporary rule
ends. They are never conflated.

## Hosting (zero cost)

- Target: **AWS Amplify** (Gen 3 app, Basic plan, `ap-southeast-2` Sydney), default
  `https://*.amplifyapp.com` URL. No custom domain, Route 53, S3, CloudWatch or Bedrock
  resources are created by this app.
- Build: `npm ci` → `npm run build` → `dist/` (static files only; ~270 kB JS, ~17 kB CSS,
  84 kB gzipped JS).
- No environment variables, no secrets, no `.env`.

## Tests

- `src/engine/__tests__/engine.test.ts` — 65 tests: date/time helpers, seasons, last entry vs
  closing, holiday-shift cases (Monday holiday, Tuesday holiday, consecutive holidays),
  Namsangol temporary extension, Cafe Dalgang, Bukchon Red Zone window, N Seoul Tower closure,
  cable car, AREX, National Museum, Smart Swap re-validation, whole-itinerary demo cases and
  data integrity (every place has `verifiedOn`, an `https` source URL and a caveat).
- `src/__tests__/App.test.tsx` — 10 UI smoke tests: sample day, "Try a Tuesday in Seoul",
  swap → Before/After, holiday toggle → aha banner, rejected backup → museum swap, undo, time
  fix, date reset, clear/add place, receipt contents.

Run: `npm test` (Vitest, jsdom).

## Honest limits

- Only one simulated public holiday is modelled (to demonstrate the closure-shift rule). Real
  lunar holidays (Seollal, Chuseok), temporary holidays and special notices are not in a
  holiday calendar; they live in each place's `caveat` and official link.
- Travel time between stops is not calculated — arrival times are the user's.
- Individual shops inside areas (Bukchon, markets) are not checked; only the verified places
  in `src/data/places.ts`.
- No booking, payment, login or user accounts. No affiliate links.
