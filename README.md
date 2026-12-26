# Seoul PlanCheck

**Check it. Fix it. Keep your Seoul day.**

An interactive Seoul itinerary checker that spots closed attractions, tight transfers and backup
plans that may fail — then repairs the whole day in one click **without moving the plans you cannot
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

### New in v3.0.0 (32 verified places + 55-itinerary evaluation)

1. **32 verified Seoul places** — 20 new places, each checked against an official site, VisitSeoul or
   VisitKorea on **2026-12-22**, with hours, last entry, weekly closure, holiday rule, fees,
   reservation notes, an indoor/outdoor/mixed setting (shown in the receipt), source URL and caveat.
   New stops: War Memorial of Korea, MMCA Seoul, Leeum Museum of Art, Seoul Museum of History,
   National Folk Museum of Korea, DDP, Ikseon-dong Hanok Street, Jogyesa, Bongeunsa, Gwangjang
   Market Food Alley, N Seoul Tower Plaza (separate from the observatory), Lotte World Tower Seoul
   Sky, Starfield Library, The Hyundai Seoul, Seoul Forest, Banpo Hangang Park, Seongsu-dong,
   Hongdae & Yeonnam-dong, Myeongdong & Night Market, Itaewon.
2. **More closure rules, never guessed** — War Memorial uses the same holiday-shift rule as the
   palaces (Monday closure moves to the day after a holiday period that includes Monday); Seoul
   Museum of History **opens** on a Monday holiday and does **not** move its closure to Tuesday;
   MMCA Seoul has no weekly closure; National Folk Museum has a Wednesday evening opening only
   from March to October; Seoul Sky has date-bounded 2026 → 2027 hours (10:00–21:00 Sun–Thu /
   10:00–22:00 Fri–Sat from Jan 1, 2027).
3. **Three new honest data notes** — The Hyundai Seoul's monthly Monday closure (date posted only
   for the current month), Banpo's seasonal Moonlight Rainbow Fountain (2027 season not announced),
   and Seoul Sky's date-by-date calendar (posted only through Jan 31, 2027). The app flags a data
   note instead of inventing a date.
4. **55-itinerary public evaluation** — 15 new hand-verified cases (v3-places group) for the new
   places' closures, last entry, extended hours and data notes. **141 automated tests**.
5. `Open map ↗`, CSP meta, `amplify.jsonc`, zero paid APIs ($0) and all 40 original v2 eval cases
   are unchanged.

### New in v3.1.0 (52nd ChatGPT review fixes — P0/P1, high-risk transfers, B2B concierge)

1. **P0-01 — an unpublished schedule is never a hard verdict.** Seoul Sky dates after **2027-01-31**
   (official calendar not published yet) now return **Check first** (inside the projected pattern) or
   **Possible late arrival** (after the projected last entry) instead of a hard `Looks good` /
   `Can't visit`. `Fix my day` **never silently moves** such a stop — it leaves it Unresolved with a
   suggestion (e.g. *Try 8:00 PM or earlier (projected hours)*), and the stop is counted under
   **check first** in the top summary. The same rule covers **The Hyundai Seoul** (monthly Monday
   closure notice → Mondays are Check first) and **Banpo Hangang Park** (seasonal fountain notice →
   Check first, park visit and fountain show kept separate).
2. **P1-01 — public-holiday Monday wording.** A holiday-exception GO now reads *Open today under the
   public-holiday exception. Regular weekday visiting hours apply.* — never "tuesday–sunday hours".
3. **P1-02 — 22 high-risk transfer pairs verified** against public map lookups (Google Maps transit
   median + 5 min slack, cross-checked with TMAP driving and Kakao walking), stored as a static
   override table with honest `transferSource` / `estimated` labels. e.g. Gwangjang Market → N Seoul
   Tower Plaza **20–30 → 30–45 min**, Myeongdong → N Seoul Tower **15–20 → 25–35 min**, Gyeongbokgung →
   Seoul Sky **35–45 → 45–60 min**, War Memorial → MMCA **25–30 → 30–45 min**, Plaza → Observatory
   **2–5 → 10–15 min**. Runtime APIs: 0. See [`docs/transfer-verification.md`](docs/transfer-verification.md).
4. **P1-03 — honest hero copy:** *Spot closed attractions, tight transfers and backup plans that may
   fail. Fix your day without moving the bookings you need to keep.*
5. **Evaluation panel wording:** **Baseline · Single-place checks** vs **Current engine · Whole-day
   checks**, **55/55 predefined cases matched** — no more "100.0%" claim, plus the explicit note that
   these internal results do not establish real-world accuracy.
6. **B2B concierge section — For hotel & guesthouse teams** (load a guest's draft → lock the confirmed
   reservation → one-tap Fix my day → share the `#plan=` link, zero login) framed as an honest
   commercial hypothesis for `#commercial-potential` (no revenue, no paying customers yet).
7. **166 automated tests** (22 new v3.1 engine tests + 3 new UI tests).

### New in v3.2.0 (hybrid UI, paste your day, front-desk guest kit)

1. **A안 실속 + B안 첫인상 hybrid design** — 1200px grid, 64px sticky header (`Korea PlanCheck` /
   `Seoul Live` + `Check · For hotels · How it works · About`), H1 56px/600, card radius 12px,
   button radius 10px, one accent colour, light **and** dark themes (`prefers-color-scheme` +
   header toggle, saved in `localStorage`). All UI icons are original inline SVGs.
2. **First-screen aha** — the app opens on the real failing day, Tue **Mar 2, 2027** (day after
   삼일절), so the closure + backup failure is visible without a click. Counts of 0 are hidden, the
   empty `Fix my day` is gone (it only appears when something can be fixed), the QA holiday
   simulation moved into `More options`, and a quiet `Source: … ↗` badge sits under the verdict.
3. **Paste your day** — `src/engine/pasteItinerary.ts` parses times (24h, 12h, Korean 오전/오후,
   time ranges), durations and place names and matches them deterministically against the 32
   verified places (longest alias wins). The composer reports **`X of Y matched · Z not covered`**
   honestly; unmatched lines stay as notes and are never checked. One click (`Check my day`) loads
   only the matched stops.
4. **City selector** — `Seoul (Live · 32 places)` plus honest `Busan (Soon)`, `Gyeongju (Soon)`,
   `Jeju (Soon)` options that are disabled and carry no placeholder data.
5. **`#for-hotels` front-desk guest kit** — 2-column band with the corrected step 1 copy, EN/KO
   guest message templates with one-click copy, a **client-side QR code** (`qrcode-generator`,
   bundled — no CDN or image API; always on a white card) and the `#plan=` link for the current day.
6. **About / trust block** — who built it (Korea Travel Hacks · Minwoo Jang), verification dates
   (Dec 21–22, 2026), an error-report link (GitHub issues) and the local-only privacy promise.
7. **Progressive disclosure** — conflict stops open by default, clean stops collapse to one 56px
   line. **197 automated tests** (166 v3.1 + 30 new v3.2 parser/city/QR/UI + 1 first-screen test).
   Live at <https://seoul-plancheck.amplify.app> — v3.3.1 deployed Dec 25, 2026 (Amplify Gen 3, Basic plan, $0; deployment `8w8qt3h4xp`).

### New in v3.2.1 (footer YouTube guide link)

- One quiet footer line — **Watch the quick walkthrough on YouTube (v2.2 preview) ↗** — linking to
  <https://www.youtube.com/watch?v=2NelyIpkc4c> (`target="_blank" rel="noopener noreferrer"`). The
  recording shows the older v2.2 screen, so the label says so honestly; nothing else changed.

### New in v3.3.0 (mobile-first simplification — shipped in v3.3.1)

1. **One 3-step card on the first screen** — ① Visit date (with the holiday-shift chip),
   ② Paste your day (3-line box + starter example chips: **Winter Tuesday · Jan 5**, Holiday trap · Mar 2,
   Clean Wednesday · Jan 6, Hotel guest · 4 PM lock), ③ **Check my day**. The city selector + Soon
   cities, the simulate-holiday switch and Clear day moved into a compact `More options` accordion
   under the card. At 390×844 the whole card and CTA finish inside the first fold (`cta bottom 708px`).
2. **Traffic-light stop cards** — every stop starts collapsed as one scannable line:
   `🔴 Closed / 🟡 Check first / 🟢 Open` + time + stop name + one short reason line (public hours
   for open stops; the official headline — shortened to `Planned closure · Jan–Mar 2027` for a
   planned notice — for issues). A conflicting stop with a place/time alternative gets one prominent
   **Swap** / **Apply time** button on the row (day-move-only stops keep it in the drawer). Tapping the
   row opens `Details & source`: the full verdict + reason, arrive time, **Stay** duration buttons
   (30–120), Lock place / Lock time, the Smart Swap alternative list and the `VERIFIED DETAILS`
   receipt (STATUS · CHECKED FOR · EFFECTIVE · SETTING · ADMISSION · SOURCE · VERIFIED ON · CAVEAT)
   with official source links. Nothing was removed — only folded.
3. **Compact alerts** — `Backup plan check` and `Data notes to verify` are now one-line `<details>`
   alerts that expand to the full explanation (previously multi-paragraph blocks on first load).
4. **Verified winter example offered up front** — `Winter Tuesday · Jan 5, 2027` uses only existing
   verified winter data: Gyeongbokgung closed Tuesdays (winter 09:00–17:00), N Seoul Tower
   observatory planned closure notice **Jan–Mar 2027** (VisitKorea), Namsangol winter closing 20:00,
   Cafe Dalgang 19:30 vs its 20:00 closing (Check first). The default failing day stays **Mar 2, 2027**
   and is labelled `Example` in the hint. No data was invented.
5. **Less page to scroll** — the verified-place picker starts collapsed (`Show list (27)`), the old
   day bar is folded into step ①, and the mobile page height at 390×844 drops from 10,542px to 7,690px.
   **206 automated tests** (198 v3.2-suite + 8 new v3.3 UI), `verify:dist` 21/21, axe-core 0 violations.
   Shipped live in v3.3.1 (Dec 25, 2026, deployment `8w8qt3h4xp`).

### New in v3.3.1 (convenience & readability)

1. **Unambiguous dates** — the Visit date step prints the ISO readout **`2027-03-02 (Tue)`** right above
   the picker (no more MM/DD vs DD/MM guessing) plus three one-tap chips — **Today · Dec 25**,
   **Tomorrow · Dec 26**, **This Sat · Dec 26** — always computed in Asia/Seoul (`quickDatesInSeoul`).
2. **Auto-scroll + sticky one-line results bar + `Fix all`** — `Check my day` glides to the `#your-day`
   result section after the new day paints. A slim sticky bar above the results reads
   `🔴 2 closed · 🟢 3 open` (and adds `🟡 check first` / `⇄ overlap` / `→ tight transfer` when present)
   with one **Fix all** button that applies the first safe swap / time-shift for every fixable
   conflict. Day-move-only and unpublished-hour stops are never touched: once nothing safe is left,
   `Fix all` steps aside and the bar says `↪ 1 day move only`, while the notice stays specific —
   `Fixed 1 of 2 conflicts — 1 still needs your choice (day-move only or unpublished hours).`
3. **Quieter open cards, louder problems, no more Swap collision** — `🟢 Open` cards use a neutral
   border, a thin green left accent and a quiet dot + word badge; `🔴 Closed` / `🟡 Check first` get a
   tinted border, a 4 px accent and a filled badge. **Swap** / **Apply time** moved to its own clean
   bottom row (right-aligned compact pill) so it can never touch the place title. The repeated
   `Details & source` label is gone — each row keeps a subtle `▾` chevron with a proper
   `aria-label="Show details and source for …"`.
4. **Two-line place names** — long names split at an existing separator only (`Bukchon Hanok Village`
   / `Red Zone`, `Namsangol Hanok Village` / `Traditional Garden`); other rows show the Korean name as
   the muted second line. Arrival times are bold (750) and tabular-nums aligned.
5. **Calmer hero + bilingual quick-add search** — one primary example chip (`Holiday trap · Mar 2`)
   with the rest behind a quiet `More examples ▾` row. A compact **Quick-add a place** search filters
   the 32 verified places by English name, Korean name or common alias (`경복궁`, `Gyeongbokgung`,
   `N tower`, `명동`, `북촌`, `bukchon`) and adds one in a single tap (a place already in the day shows
   `In your day`). The full picker uses the same alias matcher.
   **216 automated tests** (206 v3.3-suite + 10 new v3.3.1 helper/UI), `verify:dist` 21/21, axe-core
   0 violations at 390×844 light/dark and 1440 desktop. **Live at <https://seoul-plancheck.amplify.app> — deployed Dec 25, 2026 (deployment `8w8qt3h4xp`; GitHub `5f1d1cd`).**

## What v3.4 changes — the ultra-simple first fold + one optional partner link

**Live at <https://seoul-plancheck.amplify.app> — v3.4.0 deployed Dec 26, 2026 (deployment
`av2ildwhbp`; GitHub `2264870`).**

Reference: the `@nova_branding2016` slide 3 pattern (3 info cells in one row → one deep-black
full-width CTA → one short line → one real proof card). The old first screen was not patched — it was
rebuilt from scratch.

| Above the fold (390×844) | What it is |
|---|---|
| **Headline + 3-cell row** | `Is your Seoul day open?` · **Date** (tap → native picker) · **Stops** (tap → day editor) · **Check** (live: `2 closed` / `All clear`) |
| **Black CTA + one line** | `Check my day` (`#111`, 54 px, full width) · `Free · No sign-up · Opens right away` |
| **One real check** | `See a real check` → `Gyeongbokgung Palace · Tue, Mar 2 → CLOSED — Closed on Tuesdays. Its usual backup, Deoksugung Palace, is closed too — Monday's closure moved to Tuesday.` · `Try this day →` (computed from the rule engine — no fake reviews) |

- **Removed from the first fold**: the 3-step composer (paste box, quick-add, example chips, date chips,
  holiday chips, city selector, Simulate switch, Clear day), the lede + trust strip badges, the site
  nav, the footer. The result band stays hidden until the first `Check my day` (a `#plan=` link opens
  it directly); everything else (share, hotels, how it works, evaluation, about) sits in one closed
  `More about this tool` block opened from the header **More** menu.
- **Day editor** — the `Stops` cell opens it: date ISO readout + Today/Tomorrow/This Sat chips, holiday
  chips, paste box, bilingual quick-add, four example days, `Check my day`, `More options` (city +
  Simulate) and `Clear day`. Loading an example or checking a paste closes it and lands on the result.
- **GPT 79 P1-3 `#plan=` pre-fill** — the existing zero-DB link now opens straight on the re-checked
  result (`Shared itinerary loaded and re-checked with the current rules for …`).
- **GPT 79 P1-4 conditional booking card** — at most ONE offer, only when the whole day passes with no
  closed / check-first stop, overlap, tight transfer or data note: **Discover Seoul Pass** (or a **DMZ
  Tour** when the day includes a DMZ stop). Any problem hides the card. It always carries
  `I may earn a commission if you book through this link.` The links are live Klook partner links
  issued through Travelpayouts (account 823983, Klook ticket #261703): **Discover Seoul Pass** →
  `https://klook.tpx.lt/EW2RJdCm` (Klook activity 3819, `sub_id=plancheck_v34`); **DMZ Tour from
  Seoul** → `https://klook.tpx.lt/w3zc1rOg` (Klook activity 216, `sub_id=dmz_reel_1`, the same link
  as the Linktree DMZ button). Both resolved 302 → `affiliate.klook.com/redirect` → the right
  `klook.com/en-US/activity/…` page with `aff_pid=823983` on 2026-12-26; `data-offer-mode="live"`.
  Footer / About / How-it-works were reworded so the old "no affiliate links" promise no longer
  contradicts the card.
- **Checks** — `npm test` 216/216 (166 engine + eval + 50 UI incl. 18 new v3.4 UI), `npm run eval` 55/55,
  `oxlint` 0, `npm run build` + `verify:dist` 21/21, Playwright 390×844: console errors 0, axe-core 0
  violations (first fold · editor open · clean result + booking card · `#plan=` preloaded), no horizontal
  overflow. Screenshots: `downloads/plancheck_v34_local_top.png` · `…_result.png` · `…_preloaded.png`.
- **Live v3.4.0 checks (2026-12-26)** — `verify:dist --live` 22/22 PASS (HTTP 200, `app-version=3.4.0`,
  assets `index-DOWxOHkB.js` / `index-Bd6saYvJ.css`); Playwright 390×844 on the live URL: console
  errors 0, failed requests 0, axe-core 0 violations (first fold · clean result + booking card),
  no horizontal overflow; the clean Wednesday day shows the booking card with
  `data-offer-mode="live"` and `href="https://klook.tpx.lt/EW2RJdCm"`, and the closed-day example
  shows no card. Live screenshots: `downloads/plancheck_v34_live_top_2026-12-26.png` ·
  `downloads/plancheck_v34_live_result_2026-12-26.png`.

## Measured evaluation (55 hand-verified itineraries)

Run `npm run eval` (also shown live in the app's Evaluation panel, computed at runtime):

| Method | Expected verdict match | Exact answer key | Missed conflict cases | Missed issue units | False alarms |
|---|---|---|---|---|---|
| Baseline · Single-place checks | 44/55 | 37/55 | 11 | **18/45** | 0 |
| Current engine · Whole-day checks | **55/55 predefined cases matched** | 55/55 | 0 | **0/45** | 0 |

> We tested 55 Seoul itineraries. **18 problems** were missed by single-place checks. The current
> whole-day engine caught **45 of 45** expected issues.
>
> Matched all 55 predefined itinerary verdicts and detected all 45 expected issues in our internal
> evaluation. **These results do not establish real-world accuracy.**

The 55 cases (groups: valid 8, closure & holiday 8, last entry & hours 6, Bukchon Red Zone 4,
overlap & transfer 6, backup failure 4, data gap & planned notice 4, v3 new places 15) were
written by hand from official sources on 2026-12-22. The Baseline checks each place on its own
with the same date and holiday set (expected verdict match 44/55, misses overlap/transfer, backup and
data-note issue units — it does not check data gaps); the current whole-day engine adds overlap
detection, conservative transfer buffers, backup-plan re-validation, data notes and Check first
handling for unpublished hours. **166 automated tests** prove code stability; this 55-itinerary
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
   unpublished lunar closures are surfaced as data notes rather than guessed. Unpublished / notice-
   based dates (Seoul Sky calendar past Jan 31 2027, Hyundai Seoul Mondays, Banpo fountain season)
   can only be **Check first** — never a hard `Looks good` or `Can’t visit` — and Fix my day offers
   a suggestion instead of changing them.
6. **Share** — `#plan=` fragment with date, place IDs, times, durations and lock bits only.

## The 32 verified places (all with `verifiedOn`, `sourceUrl`, `caveat`)

### v2 places (12)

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

### v3 places added 2026-12-22 (20)

| Place | Verified on | Setting | Official source |
|---|---|---|---|
| War Memorial of Korea (전쟁기념관) | 2026-12-22 | Indoor | [warmemo.or.kr](https://www.warmemo.or.kr/) · [VisitSeoul](https://english.visitseoul.net/attractions/WarMemorialofKorea/ENP000859) |
| MMCA Seoul (국립현대미술관 서울) | 2026-12-22 | Indoor | [mmca.go.kr Seoul visiting info](https://mmca.go.kr/seoul/viewingInfo/information.do) · [English](https://mmca.go.kr/eng/seoul/viewingInfo/information.do) |
| Leeum Museum of Art (리움미술관) | 2026-12-22 | Indoor | [leeumhoam.org visit](https://www.leeumhoam.org/leeum/info/visit?lang=en) |
| Seoul Museum of History (서울역사박물관) | 2026-12-22 | Indoor | [museum.seoul.go.kr visitor info](https://museum.seoul.go.kr/www/guide/vis/infomation.jsp) |
| National Folk Museum of Korea (국립민속박물관) | 2026-12-22 | Indoor | [nfm.go.kr visitor info](https://www.nfm.go.kr/home/subIndex/1239.do) |
| Dongdaemun Design Plaza — DDP (동대문디자인플라자) | 2026-12-22 | Mixed | [VisitSeoul](https://korean.visitseoul.net/attractions/Dongdaemun-Design-Plaza-kr/KOP024679) · [ddp.or.kr](https://ddp.or.kr/) |
| Ikseon-dong Hanok Street (익선동 한옥거리) | 2026-12-22 | Outdoor | [VisitKorea](https://english.visitkorea.or.kr/svc/whereToGo/locIntrdn/rgnContentsView.do?vcontsId=14709) |
| Jogyesa Temple (조계사) | 2026-12-22 | Outdoor | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=111552) · [jogyesa.kr](https://www.jogyesa.kr/) |
| Bongeunsa Temple (봉은사) | 2026-12-22 | Outdoor | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=104722) · [bongeunsa.org](http://www.bongeunsa.org/) |
| Gwangjang Market — Food Alley (광장시장 먹자골목) | 2026-12-22 | Mixed | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=106345) · [kwangjangmarket.co.kr](http://www.kwangjangmarket.co.kr/?page_id=2213) |
| N Seoul Tower Plaza (서울타워플라자) | 2026-12-22 | Mixed | [seoultower.co.kr FAQ](https://www.seoultower.co.kr/intro/faq) |
| Lotte World Tower Seoul Sky (롯데월드타워 서울스카이) | 2026-12-22 | Indoor | [seoulsky.lotteworld.com hours](https://seoulsky.lotteworld.com/guide/hours) · [VisitSeoul](https://english.visitseoul.net/attractions/SeoulSky_/44181/) |
| Starfield Library — COEX Mall (별마당 도서관) | 2026-12-22 | Indoor | [starfield.co.kr](https://www.starfield.co.kr/coexmall/starfieldLibrary/library.do?ud1=101933) |
| The Hyundai Seoul (더현대 서울) | 2026-12-22 | Indoor | [ehyundai.com](https://www.ehyundai.com/DP/lang/en/DP000014.do?branchCd=B00140000) · [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=1583549) |
| Seoul Forest (서울숲) | 2026-12-22 | Outdoor | [parks.seoul.go.kr](https://parks.seoul.go.kr/mini/content.do?key=2605260009) · [seoulforest.or.kr](https://seoulforest.or.kr/info/park-info) |
| Banpo Hangang Park & Moonlight Rainbow Fountain (반포한강공원) | 2026-12-22 | Outdoor | [hangang.seoul.go.kr](https://hangang.seoul.go.kr/www/contents/663.do?mid=463) |
| Seongsu-dong (성수동) | 2026-12-22 | Outdoor | [VisitSeoul](https://english.visitseoul.net/editorspicks/2026-Seongsu/ENNky3epf) |
| Hongdae & Yeonnam-dong (홍대·연남동) | 2026-12-22 | Outdoor | [VisitSeoul](https://english.visitseoul.net/editorspicks/hongdae/ENN12shly) |
| Myeongdong & Night Market (명동·명동 야시장) | 2026-12-22 | Outdoor | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=111912) · [VisitSeoul](https://english.visitseoul.net/area/Myeong-dong/ENP000067) |
| Itaewon (이태원) | 2026-12-22 | Outdoor | [VisitSeoul](https://korean.visitseoul.net/attractions/%EC%9D%B4%ED%83%9C%EC%9B%90-%EA%B1%B0%EB%A6%AC/KOP002077) |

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
npm test           # Vitest: 216 tests (66 engine + 22 v2 + 21 v3 + 22 v3.1 + 11 Fix my day + 21 v3.2 engine + 3 eval + 22 App UI + 10 v3.2 UI + 18 v3.4 UI)
npm run eval       # 55-itinerary benchmark (prints the measured Baseline vs Current engine table)
npm run build      # tsc -b && vite build → dist/
npm run preview    # preview the production build
npm run lint       # oxlint
```

### Measured test output (2026-12-22, v3.1.0)

```text
✓ src/engine/__tests__/engine.test.ts (66 tests)
✓ src/engine/__tests__/v2.test.ts (22 tests)
✓ src/engine/__tests__/v3.test.ts (21 tests)
✓ src/engine/__tests__/v31.test.ts (22 tests)
✓ src/engine/__tests__/fixMyDay.test.ts (11 tests)
✓ src/eval/__tests__/benchmark.test.ts (3 tests)
✓ src/__tests__/App.test.tsx (21 tests)
Test Files  7 passed (7)
Tests       166 passed (166)
npm run lint  → 0 warnings, 0 errors
npm run build → dist/assets/index-*.js 392.13 kB (gzip 114.70 kB) · CSS 28.31 kB (gzip 5.92 kB)
npm run verify:dist → 21/21 PASS (app-version 3.1.0)
```

`npm run eval`:

```text
Baseline · single-place checks: expected verdict match 44/55 · missed issue units 18/45
Current engine · whole-day checks: 55/55 predefined cases matched · missed issue units 0/45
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
   │    ├─ fixMyDay.ts         locked, minimal-change whole-day repair (bounded search); suggestions for uncertain stops
   │    ├─ pasteItinerary.ts    deterministic paste parser + alias matcher against the 32 verified places (v3.2)
   │    ├─ qr.ts                client-side QR matrix + SVG path (bundled qrcode-generator, v3.2)
   │    └─ sharePlan.ts        #plan= encode/decode + strict validation (zero DB)
   ├─ src/theme.ts             light/dark theme resolution, localStorage, prefers-color-scheme
   ├─ src/data/
   │    ├─ places.ts           32 verified places (static, bundled)
   │    ├─ cities.ts           Seoul Live + Busan/Gyeongju/Jeju Soon (honest city selector, v3.2)
   │    ├─ transferTimes.ts    22 verified high-risk pairs + zone fallback (clearly labelled)
   │    ├─ holidays2027.ts     official 2027 holidays + sources + verification date
   │    ├─ itinerary.ts        sample · Tuesday · Tuesday-after-holiday · concierge examples
   │    └─ evalItineraries.ts  55 hand-verified evaluation itineraries + answer key
   ├─ src/eval/benchmark.ts    Baseline vs Current engine measured benchmark (used by npm run eval and the UI panel)
   └─ src/components/          Composer · Timeline · BeforeAfter · Receipt · PlacePicker ·
                               ForHotels · QrCode · About · EvaluationPanel · HowItWorks
```

- **No AI at runtime.** No LLM, no Bedrock, no external requests; every verdict is reproducible.
- **No backend.** All data ships in the bundle. Share links live entirely in the URL fragment and
  are never uploaded.
- **Hosting:** AWS Amplify Gen 3 app `seoul-plancheck` (`ap-southeast-2`, Basic plan), static
  `dist/` deployment; default `https://seoul-plancheck.amplify.app` domain. No database, auth, S3,
  Route 53, CloudWatch or Bedrock resources.
- Deeper notes: [`docs/architecture.md`](docs/architecture.md) · [`docs/costs.md`](docs/costs.md) ·
  [`docs/data-sources.md`](docs/data-sources.md) · [`docs/deploy-readiness.md`](docs/deploy-readiness.md) ·
  [`docs/transfer-verification.md`](docs/transfer-verification.md).

## Zero-cost structure

| Item | Cost | Used? |
|---|---|---|
| AWS Amplify Gen 3 Basic (static hosting) | $0 | Yes |
| Amplify Postgres / auth / data API | $0 | No (not created) |
| LLM / Bedrock / paid API | $0 | No — deterministic TypeScript |
| Map SDK / Places API | $0 | No — plain map search links, shown as **Open map ↗** |
| Custom domain / Route 53 | $0 | No — `https://seoul-plancheck.amplify.app` |
| S3 / CloudFront / Lambda / SES / CloudWatch | $0 | No |
| Affiliate or tracking links | $0 | One optional partner link (Klook via Travelpayouts) — shown only after a day passes, commission disclosed |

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
- **Transfer times are estimates.** Conservative buffers: 22 high-risk pairs were verified against
  public map lookups on 2026-12-22 (Google Maps transit median + 5 min slack, cross-checked with TMAP
  driving and Kakao walking — e.g. 10–15 min Gyeongbokgung → Bukchon, 30–45 min Gwangjang Market →
  N Seoul Tower Plaza, 45–60 min Gyeongbokgung → Seoul Sky); the remaining pairs use the planning-zone
  fallback and are labelled `not individually verified`. Live traffic, delays and real-time routing
  are **not** included. Details: [`docs/transfer-verification.md`](docs/transfer-verification.md).
- **Unpublished details become Check first, not guesses.** Seoul Sky's calendar is posted about a
  month ahead (through Jan 31, 2027 when checked): later dates return **Check first** / **Possible late
  arrival**, and Fix my day only suggests (never auto-moves them). The Hyundai Seoul closes one Monday
  a month (posted monthly → Mondays are Check first); Banpo's Rainbow Fountain runs seasonally (2027
  dates not announced → Check first, park visit and fountain show kept separate).
- **Planned notices are not certainties.** N Seoul Tower's Jan–Mar 2027 closure comes from a
  VisitKorea planned notice and is flagged as such; the museum's 2027 Seollal/Chuseok closure dates
  are not yet published and are flagged as data gaps.
- **Zones, not shops.** Bukchon is checked at Red Zone level (North Village 11-gil area). For Gwangjang Market the entry models the food alley (09:00–23:00, open year-round including Sundays); the general market closes Sundays. For MMCA/Leeum/Seoul Sky, free/paid exhibition changes are in the caveat, not checked.
- **Not modelled:** Secret Garden (Huwon) timed-tour quotas, real-time changes, events, weather,
  multi-day trips (one day at a time), booking/payment/login.
- **Share links are public to anyone who has the link.** They contain only the date, place IDs,
  times, durations and lock flags — never names, phone numbers, booking references or addresses.
- Place data was verified 2026-12-21 to 2026-12-22; re-check the official link before you go.

## Competition notes

- Category: **`#commercial-potential`** — a free safety check for travellers, plus a **concierge
  workflow for hotel & guesthouse teams** (load a guest's draft → lock the confirmed reservation →
  one-tap Fix my day → share the `#plan=` link with zero login). This is an **honest commercial
  hypothesis / pilot workflow**, not revenue: there are no paying customers yet. The only partner
  link is the one optional Klook card that appears after a day passes, with the commission
  disclosed.
- Demo video and the AWS Builder Center article are prepared separately and **not submitted** as
  of this commit.
- Built for the **AWS Amplify Your Ideas** competition. Not affiliated with any venue.

## License

[MIT](LICENSE) © 2026 Minwoo Jang
