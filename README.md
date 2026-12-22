# Seoul PlanCheck

**Catch the mistakes before they cost you a day in Seoul.**

An interactive Seoul itinerary checker that refuses to give you a plan that can fail — and
refuses to trust a backup plan it hasn't checked again. Add your date and stops; every stop gets
a **✓ Looks good / ! Check first / × Can't visit** verdict backed by an official source, the day
it was checked, and a one-line reason. When a stop fails, **Smart Swap** re-validates every
alternative against the same date, holiday rule and arrival time before suggesting it.

- **Live app (AWS Amplify, Basic / free tier):** <https://seoul-plancheck.amplify.app>
- **Category:** `#commercial-potential` — AWS **Amplify Your Ideas** competition
- **By Korea Travel Hacks** — "Your Korean friend, checking your plans."

> **The aha:** *A backup plan can fail for the same reason as the original plan.*
> On a normal Tuesday, Gyeongbokgung is closed and Deoksugung is the usual swap. But if the
> Monday before was a public holiday, Korea Heritage Service moves Deoksugung's Monday closure
> to Tuesday — so **both** are closed. Flip the "Monday before is a public holiday" toggle in
> the app and watch the backup break.

---

## The problem

Sarah lands in Seoul for four days and plans her Tuesday on her phone the night before. The
traps she can walk into are all real, official and dated:

- **Gyeongbokgung is closed every Tuesday.** In winter it closes at 17:00, but **last entry is
  16:00** — arriving at 16:20 means you still can't go in. (Adult ₩3,000 wasted, a morning gone.)
- **Deoksugung is the usual Tuesday backup** (open 09:00–21:00, ₩1,000) — except when the Monday
  before was a public holiday, when its closure shifts to Tuesday as well.
- **Bukchon's Red Zone** (about 34,000 m² around Bukchon-ro 11-gil) allows tourist visits only
  **10:00–17:00**. An evening photo walk after 17:00 risks a **₩100,000 fine** (enforced since
  March 1, 2025, foreign visitors included — and it applies to the Red Zone, not all of Bukchon).
- **Cafe Dalgang** inside Namsangol Hanok Village closes at **20:00**, closed Mondays. Namsangol
  itself is closed Mondays and closes at 20:00 in winter (**21:00 only through Dec 31, 2026**).
- **N Seoul Tower Observatory** is planned to close **January–March 2027** for renovation.
- **Namsan Cable Car** sells its last ticket at the lower station at **22:30** (last car 23:00).
- **AREX** Express (₩13,000, separate ticket) and All-stop (₩4,750–5,350 with T-money) leave
  Seoul Station from **06:00**; the last trains are around 23:00.

## What it does

1. **Try a Tuesday in Seoul** — one click loads Tuesday, Jan 5, 2027 with a 6-stop day:
   Gyeongbokgung (closed Tuesday), Bukchon Red Zone (GO), Changdeokgung (GO), Namsangol (GO),
   N Seoul Tower (closed Jan–Mar 2027) and Cafe Dalgang at 19:30 (closes too soon).
2. **Itinerary Check** — pick any date (`Asia/Seoul` local time) and add up to **12 verified
   places**; edit arrival time and duration for each. Every stop is checked against:
   special closures → recurring closures → regular weekly closure + holiday rules → shifted
   closure → restricted visitor window → opening hours / **last entry** / closing time.
3. **Smart Swap** — for every non-GO stop:
   - *same place, new time* (e.g. Cafe Dalgang 19:30 → 19:15; Bukchon 18:30 → 15:30),
   - *similar experience* — every candidate is re-checked on the same date, time and duration
     (a backup that fails for the same reason is **rejected and shown with its reason**),
   - *move the day* — next open day within 14 days (e.g. Gyeongbokgung → Wednesday, Jan 6).
4. **Before → After timeline** — applying a fix records the before/after snapshot, flags when a
   later change (like flipping the holiday toggle) invalidates the fix, and supports undo.
5. **Receipts** — every stop has a receipt-style card: effective rule, admission, **source URL**,
   **verified on** date, valid-until, flag badge (`Changing soon`, `Check before you go`) and a
   plain-English **caveat**.
6. **Mobile-first English UI** — 390 px friendly, 44 px touch targets, keyboard-accessible,
   no external fonts, no images, no tracking, no affiliate links.

## The 12 verified places (all with `verifiedOn`, `sourceUrl`, `caveat`)

| Place | Verified on | Official source |
|---|---|---|
| Gyeongbokgung Palace (경복궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=gbg) · [fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=gbg) |
| Deoksugung Palace (덕수궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=dsg) |
| Changdeokgung Palace (창덕궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cdg) |
| Changgyeonggung Palace (창경궁) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cbg) |
| Sungnyemun Gate (숭례문) | 2026-12-22 | Korea Heritage Service — [hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cdg) |
| Bukchon Hanok Village — Red Zone (북촌로11길) | 2026-12-22 | [Seoul newsroom](https://news.seoul.go.kr/culture/archives/526017) · [Jongno Q&A](https://culture.jongno.go.kr/media/ko/conts/111/web.do) |
| Namsangol Hanok Village & Traditional Garden | 2026-12-22 | [hanokmaeul.co.kr/guide](https://hanokmaeul.co.kr/guide) · [extension notice](https://hanokmaeul.co.kr/notice/?bmode=view&idx=176230088) |
| Cafe Dalgang (카페 달강) | 2026-12-22 | [hanokmaeul.co.kr/accommodation](https://hanokmaeul.co.kr/accommodation) |
| N Seoul Tower Observatory | 2026-12-21 | [nseoultower.co.kr](https://www.nseoultower.co.kr/visit/use.asp) · [VisitKorea closure notice](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=88026) |
| Namsan Cable Car | 2026-12-21 | [namsancablecar.com/usage.html](https://www.namsancablecar.com/usage.html) |
| Seoul Station → Incheon Airport (AREX) | 2026-12-21 | [AREX express](https://www.airportrailroad.com/train/express/introduce) · [all-stop](https://www.airportrailroad.com/train/normal/introduce) |
| National Museum of Korea (국립중앙박물관) | 2026-12-22 | [museum.go.kr visitor information](https://www.museum.go.kr/MUSEUM/contents/M0101000000.do) |

Full rules, caveats and what is not modelled: [`docs/data-sources.md`](docs/data-sources.md).

## Run it locally

No API keys, no `.env`, no backend. Needs **Node.js 22+** (built and tested with Node 24).

```bash
npm install
npm run dev        # local dev server (Vite)
npm test           # Vitest: 75 tests (65 engine + 10 UI smoke tests)
npm run build      # tsc -b && vite build → dist/
npm run preview    # preview the production build
npm run lint       # oxlint
```

## Test coverage

`npm test` → **75 passed (75)**:

- **Engine (65 tests):** weekday/date arithmetic in `Asia/Seoul`; Gyeongbokgung Tuesday closure,
  last entry vs closing time, seasons; **the holiday-shift case** (Monday public holiday →
  Tuesday: Gyeongbokgung closed as usual **and** Deoksugung/Changdeokgung/Changgyeonggung/
  Sungnyemun closed with `CLOSED_SHIFTED_HOLIDAY`); Tuesday holiday → Wednesday shift;
  consecutive holidays; Namsangol holiday rule + Dec 31, 2026 temporary extension; Cafe Dalgang
  Monday closure; Bukchon Red Zone window & overrun; N Seoul Tower Jan–Mar 2027 closure and
  weekend hours; Namsan Cable Car 22:30 cutoff; AREX 06:00–23:00; National Museum Wed/Sat late
  hours and first-Monday gallery closure; Smart Swap re-validation and rejected backups;
  whole-itinerary demo counts; data integrity (all 12 places have `verifiedOn`, `https` source,
  caveat, valid alternatives).
- **UI smoke tests (10 tests, jsdom):** sample Wednesday; "Try a Tuesday in Seoul"; swap →
  Before → After; holiday toggle → aha banner; rejected Deoksugung → National Museum swap;
  undo; time fix; date reset; clear/add place; receipt contents.

```text
✓ src/engine/__tests__/engine.test.ts (65 tests)
✓ src/__tests__/App.test.tsx (10 tests)
Test Files  2 passed (2)
Tests       75 passed (75)
```

## Architecture

```text
React 19 + Vite 8 + TypeScript 7 (static SPA, no backend)
   │
   ├─ src/engine/       pure deterministic rule engine (no I/O, no LLM)
   │    ├─ time.ts             Asia/Seoul date & wall-clock helpers
   │    ├─ checkPlace.ts       closure rules, holiday shift, window, last entry
   │    ├─ suggestSwaps.ts     time fix · re-validated alternatives · next open day
   │    └─ checkItinerary.ts   counts · failed backup detection
   ├─ src/data/places.ts       12 verified places (static, bundled; verifiedOn · sourceUrl · caveat)
   ├─ src/data/itinerary.ts    "Try a Tuesday in Seoul" demo + sample Wednesday
   └─ src/components/          StopCard · Receipt · BeforeAfter · PlacePicker · HowItWorks
```

- **No AI at runtime.** No LLM, no Bedrock, no external requests; `npm run build` output has no
  network calls. Every verdict is reproducible.
- **No backend.** All data ships in the bundle, so the check works even if a backend sleeps
  (there is none).
- **Hosting:** AWS Amplify Gen 3 app `seoul-plancheck` (`ap-southeast-2`, Basic plan), deployed
  from a zip upload; default `https://seoul-plancheck.amplify.app` domain. No database, auth,
  S3, Route 53, CloudWatch or Bedrock resources.
- Deeper notes: [`docs/architecture.md`](docs/architecture.md).

## Zero-cost structure

| Item | Cost | Used? |
|---|---|---|
| AWS Amplify Gen 3 Basic (static hosting) | $0 | Yes |
| Amplify Postgres / auth / data API | $0 | No (not created) |
| LLM / Bedrock / paid API | $0 | No — deterministic TypeScript |
| Map SDK / Places API | $0 | No — plain NAVER Map search links |
| Custom domain / Route 53 | $0 | No — default `*.amplifyapp.com` |
| S3 / CloudFront / Lambda / SES / CloudWatch | $0 | No |
| Affiliate or tracking links | $0 | No — **disabled by default** |

Details and the Free plan notes (183 days, $100 credit, no auto-upgrade, "Amplify never bills
you on Basic"): [`docs/costs.md`](docs/costs.md).

## Built with the AWS Amplify skill in the AWS Agent Toolkit

```bash
aws --version                                   # aws-cli/2.44.6
aws agent-toolkit add-skill --skill-name aws-amplify
# Installed aws-amplify (v3) to Kiro — ~/.kiro/skills.
```

The `aws-amplify` skill (v3, 100 files, `SKILL.md` sha256
`14ff3d02…4cfff551`) was installed with AWS CLI 2.44.6 and its Gen 3 guidance (`amplify.jsonc`,
`aws amplifygen3`, Vite static output `dist`, Basic plan rules) shaped this project's structure
and deployment. Evidence, commands and outputs:
[`docs/amplify-skill-evidence.md`](docs/amplify-skill-evidence.md)
(also `downloads/aws_agent_toolkit_proof_2026-12-22.txt` in the workspace).

> Note: the sandbox had no preinstalled AI coding agent, so the CLI's agent detection (which
> looks for agent config directories such as `~/.kiro`) was satisfied by creating `~/.kiro`.
> No secret is committed to this repository.

## Honest limits

- The holiday toggle simulates **one** public holiday to demonstrate the closure-shift rule; a
  real lunar-holiday calendar (Seollal, Chuseok, temporary holidays) is not included. Check the
  official source in each receipt.
- Only dated notices that were verified are modelled (N Seoul Tower Jan–Mar 2027, Namsangol
  extension through Dec 31, 2026, museum New Year's Day / first-Monday gallery closure).
- **Travel time between stops is not calculated** — arrival times are set by the user.
- Areas are checked at zone level (Bukchon Red Zone), not individual shops.
- No booking, payment, login or user accounts. No affiliate links in this build.
- Data was verified 2026-12-21 to 2026-12-22. Re-check the official link before you go.

## Competition notes

- Category: **`#commercial-potential`** — a free safety check that can later connect to
  optional, clearly disclosed tour bookings for Korea Travel Hacks; affiliate links are
  intentionally **off** in this build.
- Demo video and the AWS Builder Center article are prepared separately and **not submitted**
  as of this commit.
- Built for the **AWS Amplify Your Ideas** competition. Not affiliated with any venue.

## License

[MIT](LICENSE) © 2026 Minwoo Jang
