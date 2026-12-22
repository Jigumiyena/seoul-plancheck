# Data sources & verification record

All facts in `src/data/places.ts` were checked against official sources on
**2026-12-21 or 2026-12-22 (Asia/Seoul)**, and the official 2027 Korean public holidays in
`src/data/holidays2027.ts` were verified on **2026-12-22**. Nothing is estimated; when a detail is
not published, the entry says so in `caveat` instead of guessing. The only estimates in the build
are the clearly-labelled transfer buffers in `src/data/transferTimes.ts` (never presented as live
traffic).

## General rule — palace closure shift

Korea Heritage Service, Royal Palaces and Tombs Center — *Visiting hours* (checked 2026-12-22):
<https://royal.khs.go.kr/ROYAL/contents/R702000000.do>

- Regular closure days: **Monday** — Changdeokgung, Deoksugung, Changgyeonggung, Joseon royal
  tombs, Sungnyemun. **Tuesday** — Gyeongbokgung, Jongmyo, Chilgung.
- "If the regular closure day overlaps a public holiday or substitute holiday, the site opens,
  and the next first non-holiday becomes the regular closure day."

## The 12 verified places

| # | Place | Key verified rules | Verified on | Official source(s) |
|---|---|---|---|---|
| 1 | Gyeongbokgung Palace (경복궁) | Closed Tue (holiday shift). Winter (Nov–Feb) 09:00–17:00, last entry 16:00; Mar–May/Sep–Oct 09:00–18:00 (17:00); Jun–Aug 09:00–18:30 (17:30). Adult ₩3,000; hanbok free. | 2026-12-22 | [Hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=gbg) · [Fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=gbg) · [Hanbok standard](https://royal.khs.go.kr/ROYAL/contents/R705000000.do) |
| 2 | Deoksugung Palace (덕수궁) | Closed Mon (holiday shift). 09:00–21:00 year-round, last entry 20:00. Adult ₩1,000. | 2026-12-22 | [Hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=dsg) · [Fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=dsg) |
| 3 | Changdeokgung Palace (창덕궁) | Closed Mon (holiday shift). Nov–Jan 09:00–17:30 (16:30); Feb–May/Sep–Oct 09:00–18:00 (17:00); Jun–Aug 09:00–18:30 (17:30). Palace ₩3,000; Secret Garden timed tour +₩5,000 (separate quota, not checked by the app). | 2026-12-22 | [Hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cdg) · [Fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=cdg) |
| 4 | Changgyeonggung Palace (창경궁) | Closed Mon (holiday shift). 09:00–21:00 year-round, last entry 20:00. Adult ₩1,000. | 2026-12-22 | [Hours](https://royal.khs.go.kr/ROYAL/contents/R702000000.do?schGroupCode=cgg) · [Fees](https://royal.khs.go.kr/ROYAL/contents/R703000000.do?schGroupCode=cgg) |
| 5 | Sungnyemun Gate (숭례문) | Closed Mon (holiday shift). 09:00–18:00, last entry 17:55. Free. | 2026-12-22 | [Visiting hours — general page listing Sungnyemun](https://royal.khs.go.kr/ROYAL/contents/R702000000.do) (no group parameter; the fees page lists no Sungnyemun fee) |
| 6 | Bukchon Hanok Village — Red Zone (북촌한옥마을 레드존) | Tourist visits allowed **10:00–17:00 only**; prohibited 17:00–next day 10:00. Red Zone = about 34,000 m² around Bukchon-ro 11-gil. Fine ₩100,000, enforced from 2025-03-01. Foreigners subject to the same rule. Yellow Zone (Bukchon-ro 12-gil): 10:00–17:00 recommended, no fine. | 2026-12-22 | [Seoul newsroom](https://news.seoul.go.kr/culture/archives/526017) · [Jongno Q&A](https://culture.jongno.go.kr/media/ko/conts/111/web.do) · [Seoul Hanok Portal](https://hanok.seoul.go.kr/front/kor/town/town01.do) |
| 7 | Namsangol Hanok Village & Traditional Garden (남산골한옥마을·전통정원) | Free. Traditional Garden 24h. Hanok houses: Apr–Oct 09:00–21:00; winter 09:00–20:00; **temporarily extended to 21:00 through 2026-12-31** (back to 20:00 from 2027-01-01). Closed Mon; open if Mon is a public/temporary/substitute holiday (no closure moved to Tue). | 2026-12-22 | [Guide](https://hanokmaeul.co.kr/guide) · [Extension notice](https://hanokmaeul.co.kr/notice/?bmode=view&idx=176230088) |
| 8 | Cafe Dalgang (카페 달강) | Tue–Sun 10:00–20:00; closed every Mon. 1st floor of Seoul Namsan Gugakdang inside Namsangol Hanok Village. | 2026-12-22 | [Facilities page](https://hanokmaeul.co.kr/accommodation) |
| 9 | N Seoul Tower Observatory (N서울타워 전망대) | Weekdays 10:00–22:30; weekends & public holidays 10:00–23:00; last admission 30 min before closing. Adult ₩29,000. **Planned temporary observatory closure Jan–Mar 2027 (renovation)**, plaza restaurants/cafés remain open. | 2026-12-21 | [Hours](https://www.nseoultower.co.kr/visit/use.asp) · [VisitKorea notice](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=88026) |
| 10 | Namsan Cable Car (남산 케이블카) | Daily 10:00–23:00; lower ticket office closes 22:30, last uphill car 23:00. Adult round trip ₩15,000 / one way ₩12,000; on-site payment only. | 2026-12-21 | [Usage](https://www.namsancablecar.com/usage.html) |
| 11 | Seoul Station → Incheon Airport AREX (서울역 공항철도) | Seoul Station departures 06:00–23:00 (Express T2 05:16–22:40 / T1 05:24–22:48 in the reverse direction). Express ₩13,000, 43 min to T1 / 51 min to T2, separate ticket, no stops. All-stop ₩4,750 T1 / ₩5,350 T2 with T-money, 59 / 66 min. | 2026-12-21 | [Express](https://www.airportrailroad.com/train/express/introduce) · [All-stop](https://www.airportrailroad.com/train/normal/introduce) |
| 12 | National Museum of Korea (국립중앙박물관) | Mon/Tue/Thu/Fri/Sun 09:30–17:30 (last entry 17:00); Wed/Sat 09:30–21:00 (20:30). Free permanent galleries. Outdoor garden 07:00–22:00. Closed Jan 1 and lunar holidays (Seollal, Chuseok); galleries close first Monday of Mar/Jun/Sep/Dec. | 2026-12-22 | [Visitor information](https://www.museum.go.kr/MUSEUM/contents/M0101000000.do) |

## Official 2027 Korean public holidays (verified 2026-12-22)

`src/data/holidays2027.ts` holds all **24** official 2027 dates — 17 public holidays and 7
substitute holidays — taken from the Korea Aerospace Administration's 「2027년 월력요항」
announcement (2026-06-29) and the Korea Astronomy and Space Science Institute 2027 calendar table:
<https://www.korea.kr/briefing/pressReleaseView.do?newsId=156768474> ·
<https://astro.kasi.re.kr/kor/life/post/calendarData?year=2027> ·
<https://astro.kasi.re.kr/kor/life/post/almanac?bbs_uniq_id=almanac&search_year=2027> ·
<https://www.law.go.kr/법령/관공서의공휴일에관한규정>

2027-01-01 · 02-06~08 설날 연휴 · 02-09 대체(설날) · 03-01 삼일절 · 05-01 노동절 ·
05-03 대체(노동절) · 05-05 어린이날 · 05-13 부처님오신날 · 06-06 현충일 (no substitute) ·
07-17 제헌절 · 07-19 대체(제헌절) · 08-15 광복절 · 08-16 대체(광복절) · 09-14~16 추석 연휴 ·
10-03 개천절 · 10-04 대체(개천절) · 10-09 한글날 · 10-11 대체(한글날) · 12-25 기독탄신일 ·
12-27 대체(기독탄신일).

Temporary holidays (임시공휴일) and election days are announced separately and are not included.
Applied to the closure-shift rule, the Monday-holiday Tuesdays (Mar 2, May 4, Jul 20, Aug 17, Oct 5,
Oct 12, Dec 28) and the day after Seollal (Feb 10) close all four palaces.

## Transfer-time estimates (not live traffic)

`src/data/transferTimes.ts` stores conservative planning buffers between the 12 places, built from
the Seoul subway map, walking distance and known direct links (e.g. Gyeongbokgung → Bukchon
10–15 min, Jongno → Namsan 20–30 min, Namsangol ↔ Cafe Dalgang 2–5 min). `minutes` is the
conservative high end the schedule must leave; the UI always labels these as estimates
("Estimated transfer time · 10–15 min · estimate") and states that **live traffic is not included**.

## What is NOT modelled (and why)

- **Years other than 2027.** Official holiday data covers 2027 only; other dates show a
  *Holiday data: 2027 only* note. Temporary holidays (임시공휴일) and election days are not
  included.
- **Special notices.** Temporary closures and event-day changes are only modelled where a dated
  notice was verified (N Seoul Tower Jan–Mar 2027 — a planned VisitKorea notice, museum New Year's
  Day, Namsangol temporary extension). The museum's 2027 Seollal/Chuseok closure dates are not yet
  published and are flagged as a data gap instead of guessed.
- **Live traffic / real-time routing.** Transfer times are conservative estimates, not live
  routing; arrival times are user-entered.
- **Shops inside areas.** Bukchon is checked at Red Zone level only (the restriction applies to
  the zone, not all of Bukchon).
- **Secret Garden (Huwon) timed tours.** Mentioned in the caveat; quota/timed entry is not
  checked.
- **Real-time data.** No live congestion, weather, or transit disruption.

## Earlier verified facts used for context (not all are in the app)

From the Korea Travel Hacks fact-check record (`23_seoul_guide_factcheck_record.md`, 2026-12-21):
AREX fares/times (F01–F02), airport bus 6001 ₩17,000 (F03), late-night buses (F04), T-money
cash top-up (F06), Climate Card short-term passes and Incheon Airport drop-off only (F07–F08),
Namsan Cable Car (F15), N Seoul Tower (F16), Namsan circular bus 01A/01B (F17), e-Arrival Card
official site `www.e-arrivalcard.go.kr` (F21), 1330 tourist helpline (F22). The app links to
official sources only and does not reproduce third-party photos or logos.
