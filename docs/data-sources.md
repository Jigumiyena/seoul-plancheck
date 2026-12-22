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

## The 32 verified places

### v2 places (12)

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

### v3 places added 2026-12-22 (20)

| # | Place | Key verified rules | Verified on | Official source(s) |
|---|---|---|---|---|
| 13 | War Memorial of Korea (전쟁기념관) | 09:30–17:40, last entry 17:00; free. Closed every Monday; if a holiday period includes a Monday, closed the day after the holiday period (holiday shift). Also closed Jan 1, Seollal day (2027-02-07), Chuseok day (2027-09-15). Official site posted a "2027년 1월 개관안내" notice on 2026-12-22 — check it. | 2026-12-22 | [warmemo.or.kr](https://www.warmemo.or.kr/) · [official guide (Korean)](https://www.warmemo.or.kr:8443/Home/H10000/H10100/html) · [VisitSeoul](https://english.visitseoul.net/attractions/WarMemorialofKorea/ENP000859) |
| 14 | MMCA Seoul (국립현대미술관 서울) | No weekly closure. Mon/Tue/Thu/Fri/Sun 10:00–18:00; Wed/Sat 10:00–21:00 (evening 18:00–21:00 free). Closed Jan 1, Seollal day, Chuseok day. Individual tickets vary; combined ₩10,000; free last Wednesday. No separate last-entry time published. 2026 trial closures (first Tue of Jun/Sep/Dec) — no 2027 schedule posted. | 2026-12-22 | [Seoul visiting info](https://mmca.go.kr/seoul/viewingInfo/information.do) · [English](https://mmca.go.kr/eng/seoul/viewingInfo/information.do) · [2026 temporary closure notice](https://www.mmca.go.kr/eng/pr/newsDetail.do?bdCId=202605270010416) |
| 15 | Leeum Museum of Art (리움미술관) | Tue–Sun 10:00–18:00; ticket sales close 17:30 (treated as last entry). Closed every Monday, Jan 1, Seollal day, Chuseok day. Permanent M1 antique galleries free; paid exhibitions vary (e.g. ₩18,000 adult). Timed reservation 14 days ahead (max 4), on-site only if slots remain; entry from 20 min before the slot. | 2026-12-22 | [Visit info](https://www.leeumhoam.org/leeum/info/visit?lang=en) · [Ticket reservations](https://ticket.leeum.org/leeum/personal/exhibitList.do) |
| 16 | Seoul Museum of History (서울역사박물관) | 09:00–18:00, last admission 17:30 (from December 2026). Closed every Monday and Jan 1; **opens on a Monday public holiday and does not shift its closure to Tuesday**. Free. | 2026-12-22 | [Visitor info (Korean, current)](https://museum.seoul.go.kr/www/guide/vis/infomation.jsp) · [English](https://museum.seoul.go.kr/eng/visit/visInfo.jsp) |
| 17 | National Folk Museum of Korea (국립민속박물관) | No weekly closure. Mar–Oct 09:00–18:00 (last entry 17:00), **Wednesdays until 20:00 (last entry 19:00)**; Nov–Feb 09:00–17:00 (last entry 16:00), no evening opening. Closed Jan 1, Seollal day (2027-02-07), Chuseok day (2027-09-15). Free (Gyeongbokgung ticket separate). Weekend/holiday indoor access to outdoor exhibition restricted. Hall 1 temporary closure Sep 30–Dec 21, 2026. | 2026-12-22 | [Visitor info](https://www.nfm.go.kr/home/subIndex/1239.do) · [English](http://www.nfm.go.kr/english/subIndex/475.do) · [Evening opening day change](https://www.nfm.go.kr/user/museumbbs/home/1/1243/selectMuseumBbsView.do?column=&museumBbsIdx=14374&page=1&row=10&search=) |
| 18 | Dongdaemun Design Plaza — DDP (동대문디자인플라자) | 10:00–20:00 daily; some spaces vary by program. Closed Jan 1, Seollal day, Chuseok day. Free to enter. No separate last-entry time published. VisitKorea notes Sallimteo closes the 3rd Monday each month. | 2026-12-22 | [VisitSeoul](https://korean.visitseoul.net/attractions/Dongdaemun-Design-Plaza-kr/KOP024679) · [ddp.or.kr](https://ddp.or.kr/) · [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=67162) |
| 19 | Ikseon-dong Hanok Street (익선동 한옥거리) | Open alley neighbourhood — always accessible, open all year round; hours vary by shop. Free; no parking listed. | 2026-12-22 | [VisitKorea](https://english.visitkorea.or.kr/svc/whereToGo/locIntrdn/rgnContentsView.do?vcontsId=14709) · [VisitSeoul](https://korean.visitseoul.net/attractions/%EC%9D%B5%EC%84%A0%EB%8F%99%ED%95%9C%EC%98%A5%EA%B1%B0%EB%A6%AC/KOP037008) |
| 20 | Jogyesa Temple (조계사) | Open 24 hours, year-round, free (VisitKorea). Hours can differ with Buddhist services; halls may be in use. | 2026-12-22 | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=111552) · [jogyesa.kr](https://www.jogyesa.kr/) |
| 21 | Bongeunsa Temple (봉은사) | 05:00–22:00 daily, year-round, free (VisitKorea). No separate last-entry time published. Temple hours may differ with ceremonies. | 2026-12-22 | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=104722) · [bongeunsa.org](http://www.bongeunsa.org/) |
| 22 | Gwangjang Market — Food Alley (광장시장 먹자골목) | Food alley 09:00–23:00 daily, **open year-round including Sundays**. General market 09:00–18:00 and vintage shops 10:00–19:00 are closed Sundays, open on public holidays (official market site). Individual stalls vary. | 2026-12-22 | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=106345) · [kwangjangmarket.co.kr](http://www.kwangjangmarket.co.kr/?page_id=2213) · [VisitSeoul](https://korean.visitseoul.net/area/%EA%B4%91%EC%9E%A5%EC%8B%9C%EC%9E%A5/KOP000286) |
| 23 | N Seoul Tower Plaza (서울타워플라자) | 1F–4F of YTN Seoul Tower. Weekdays 10:00–22:30; weekends & public holidays 10:00–23:00; open 365 days; free to enter the plaza. Separate from the N Seoul Tower observatory (5F–T7) whose VisitKorea planned closure is Jan–Mar 2027 — plaza restaurants/cafés listed as operating as normal. 3F broadcast security zone. | 2026-12-22 | [seoultower.co.kr FAQ](https://www.seoultower.co.kr/intro/faq) · [Plaza stores](https://www.seoultower.co.kr/store/plaza) · [VisitSeoul](https://korean.visitseoul.net/attractions/%EB%82%A8%EC%82%B0%EC%84%9C%EC%9A%B8%ED%83%80%EC%9B%8C/KOP000036) |
| 24 | Lotte World Tower Seoul Sky (롯데월드타워 서울스카이) | 2026: 10:30–22:00 Sun–Thu / 10:30–23:00 Fri–Sat. **From 2027-01-01: 10:00–21:00 Sun–Thu / 10:00–22:00 Fri–Sat.** Ticket sales and admission end 1 hour before closing (2027 last entry 20:00 / 21:00). Open 365 days. Adult ₩33,000, child ₩29,000. Special dates not modelled (Dec 24/25/31 2026 → 23:59; Jan 1–2 2027 → 22:00; Jan 3–7 → 21:00). Calendar posted through 2027-01-31 only → data note after that. Sky Bridge closed Nov 30, 2026–Feb 28, 2027. | 2026-12-22 | [Official hours calendar](https://seoulsky.lotteworld.com/guide/hours) · [VisitSeoul](https://english.visitseoul.net/attractions/SeoulSky_/44181/) · [VisitKorea](https://english.visitkorea.or.kr/svc/whereToGo/locIntrdn/rgnContentsView.do?vcontsId=65750) |
| 25 | Starfield Library — COEX Mall (별마당 도서관) | Daily 10:30–22:00, year-round, free (B1 of COEX Mall). No separate last-entry time published. | 2026-12-22 | [starfield.co.kr](https://www.starfield.co.kr/coexmall/starfieldLibrary/library.do?ud1=101933) · [VisitSeoul](https://korean.visitseoul.net/attractions/%EB%B3%84%EB%A7%88%EB%8B%B9-%EB%8F%84%EC%84%9C%EA%B4%80/KOP026558) |
| 26 | The Hyundai Seoul (더현대 서울) | Mon–Thu 10:30–20:00; Fri–Sun 10:30–20:30; dining 10:30–22:00. Closed **once a month on Mondays** (date changes monthly and is posted only for the current month → data note). Free to enter. | 2026-12-22 | [ehyundai.com](https://www.ehyundai.com/DP/lang/en/DP000014.do?branchCd=B00140000) · [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=1583549) |
| 27 | Seoul Forest (서울숲) | Park open 24 hours year-round, free. Insect Garden 10:00–17:00 (winter 10:00–16:00), Butterfly Garden 10:00–17:00 May–Oct (closed Nov–Apr), both closed Mondays; Ecological Forest 05:30–21:30; Visitor Center 09:00–18:00. App checks the park only. | 2026-12-22 | [parks.seoul.go.kr hours](https://parks.seoul.go.kr/mini/content.do?key=2605260009) · [seoulforest.or.kr](https://seoulforest.or.kr/info/park-info) |
| 28 | Banpo Hangang Park & Moonlight Rainbow Fountain (반포한강공원) | Park open 24 hours year-round, free. Fountain seasonal: official park page lists April–October, daily 4–5 shows of 20 min (2026 times 12:00, 19:30, 20:00, 20:30, 21:00; +21:30 peak). 2026 season Mar 15–Oct 31; **2027 dates not announced** → data note. Cancelled for rain/wind/turbidity. | 2026-12-22 | [hangang.seoul.go.kr](https://hangang.seoul.go.kr/www/contents/663.do?mid=463) · [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=91983) · [VisitSeoul](https://korean.visitseoul.net/nature/%EB%B0%98%ED%8F%AC-%ED%95%9C%EA%B0%95%EA%B3%B5%EC%9B%90/KOP003968) |
| 29 | Seongsu-dong (성수동) | Open street neighbourhood; VisitSeoul lists Seongsu Yeonmujang-gil as open 24 hours. Cafés, flagships and pop-ups set their own hours; many cafés close Mondays. | 2026-12-22 | [VisitSeoul](https://english.visitseoul.net/editorspicks/2026-Seongsu/ENNky3epf) · [VisitSeoul local tour](https://english.visitseoul.net/editorspicks/Seongsu-dong/ENNg9y9rs) · [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=249795) |
| 30 | Hongdae & Yeonnam-dong (홍대·연남동) | Open street neighbourhood — no gate or opening hours; shops/cafés/clubs set their own (hours vary by shop; some Yeonnam cafés close Mon/Tue). Busking busiest Fri/weekend evenings. | 2026-12-22 | [VisitSeoul Hongdae](https://english.visitseoul.net/editorspicks/hongdae/ENN12shly) · [VisitSeoul Yeontral Park](https://korean.visitseoul.net/editorspicks/%EB%96%A0%EC%98%A4%EB%A5%B4%EB%8A%94-%ED%95%AB%ED%94%8C%EB%A0%88%EC%9D%B4%EC%8A%A4-%EC%97%B0%ED%8A%B8%EB%9F%B4%ED%8C%8C%ED%81%AC/KON032114) |
| 31 | Myeongdong & Night Market (명동·명동 야시장) | VisitKorea lists Myeongdong as always open, year-round, free; shops keep their own hours. Street-food stalls licensed by Jung-gu: may start 15:00 winter weekdays (16:00 summer), 14:00 weekends/holidays (2016 district notice via Yonhap); no official closing time; each stall works every other day. VisitKorea's 2019 guide: weekday 17:00–23:00, weekend 14:00–23:00. | 2026-12-22 | [VisitKorea](https://english.visitkorea.or.kr/svc/contents/contentsView.do?vcontsId=111912) · [VisitSeoul](https://english.visitseoul.net/area/Myeong-dong/ENP000067) · [Yonhap 2016](https://www.yna.co.kr/view/AKR20160620054500004) |
| 32 | Itaewon (이태원) | Open neighbourhood — public streets with no gate or opening hours; businesses set their own. Tourist Information Center in Itaewon Station Exit 1: 10:00–19:00, closed Seollal & Chuseok day. | 2026-12-22 | [VisitSeoul](https://korean.visitseoul.net/attractions/%EC%9D%B4%ED%83%9C%EC%9B%90-%EA%B1%B0%EB%A6%AC/KOP002077) · [Tourist info center](https://korean.visitseoul.net/attractions/%EC%9D%B4%ED%83%9C%EC%9B%90-%EA%B4%80%EA%B4%91%EC%95%88%EB%82%B4%EC%86%8C%EC%A7%80%ED%95%98/KOP027218) |

### New rule types introduced in v3

- **Seasonal + weekday override** — National Folk Museum: Wednesday evenings only March–October.
- **Date-bounded weekday windows** — Seoul Sky: 2026 hours through Dec 31, 2026; 2027 hours from Jan 1, 2027.
- **holidayOpen for Seoul Museum of History** — opens on a Monday public holiday and does not shift its closure.
- **Data note types** — `monthly-closure-notice` (The Hyundai Seoul), `seasonal-feature-notice` (Banpo fountain),
  `calendar-not-published` with `publishedThrough` (Seoul Sky), alongside the v2 `lunar-holiday-closure`.
- **Setting tag** — every place has `setting: 'indoor' | 'outdoor' | 'mixed'`, shown in the receipt.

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

`src/data/transferTimes.ts` stores conservative planning buffers between the 32 places.

- **22 verified high-risk pairs (v3.1.0)** — fixed 2026-12-22 from public map lookups: Google Maps
  public-transit door-to-door itineraries (6 alternatives, Wed 2027-01-13 14:00 KST) → median +
  5 min boarding slack, rounded up to 5 min; TMAP traffic-predicted driving and Kakao Map walking
  recorded as cross-checks. Stored statically (`VERIFIED_TRANSFERS`), `transferSource:
  'verified-pair'`. Full table and methodology: [`transfer-verification.md`](transfer-verification.md).
- **Remaining pairs** — 12 planning zones + short-walk pair overrides (e.g. Gyeongbokgung → Bukchon
  10–15 min, Namsangol ↔ Cafe Dalgang 2–5 min), labelled `pair-override` / `same-zone-fallback` /
  `zone-fallback` and **not individually verified**.

`minutes` is the conservative high end the schedule must leave; the UI always labels these as
estimates ("Estimated transfer time · 10–15 min · estimate"), carries `transferSource` /
`transferSourceNote`, and states that **live traffic is not included**. Runtime APIs: 0.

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
  the zone, not all of Bukchon). For Gwangjang Market the entry models the food alley; the
  general market closes Sundays. For Seoul Forest the park is checked (open 24h); the Insect and
  Butterfly Gardens close on Mondays. For Ikseon-dong, Seongsu-dong, Hongdae/Yeonnam-dong,
  Myeongdong and Itaewon, the street is always open and individual shops keep their own hours.
- **Unpublished details become data notes.** The Hyundai Seoul's monthly Monday closure (posted
  only for the current month), Banpo's 2027 fountain season (not announced), and Seoul Sky's
  date-by-date calendar after Jan 31, 2027 — each raises a data note instead of a guessed date.
  Seoul Sky's special dates (Dec 24/25/31 2026 close 23:59; Jan 1–2 2027 close 22:00; Jan 3–7 at
  21:00) are in the caveat and not modelled.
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
