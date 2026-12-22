/**
 * Official 2027 Republic of Korea public holidays (관공서 공휴일), including
 * substitute holidays (대체공휴일).
 *
 * VERIFIED ON 2026-12-22 (Asia/Seoul) against:
 *  - Ministry of Science and ICT / Korea Aerospace Administration (우주항공청)
 *    press release 「2027년 월력요항」 발표, 2026-06-29 (korea.kr 정책브리핑)
 *    https://www.korea.kr/briefing/pressReleaseView.do?newsId=156768474
 *  - Korea Astronomy and Space Science Institute (한국천문연구원) — 2027년 달력자료
 *    (국경일과 공휴일 table, generated 2026-06-30)
 *    https://astro.kasi.re.kr/kor/life/post/calendarData?year=2027
 *  - 월력요항 (공식 발표 본문, 대한민국 전자관보 link)
 *    https://astro.kasi.re.kr/kor/life/post/almanac?bbs_uniq_id=almanac&search_year=2027
 *  - 관공서의 공휴일에 관한 규정 (대통령령 제36290호, 2026-04-30 개정)
 *    https://www.law.go.kr/법령/관공서의공휴일에관한규정
 *
 * Notes (from the official table):
 *  - 신정(1/1)과 현충일(6/6)은 주말과 겹쳐도 대체공휴일이 생기지 않는다.
 *  - 설날·추석 연휴는 일요일과 겹치면 연휴 다음 첫 비공휴일이 대체공휴일이 된다.
 *  - 2026년 개정으로 노동절(5/1)과 제헌절(7/17)이 관공서 공휴일에 포함됐다.
 *  - 임시공휴일과 선거일은 사전에 확정되지 않으므로 이 목록에 없다.
 *
 * These dates are a static, versioned data file. Nothing is estimated.
 */

export interface OfficialHoliday {
  date: string; // YYYY-MM-DD (Asia/Seoul calendar date)
  name: string; // English name
  koreanName: string; // Official Korean name
  kind: 'public' | 'substitute';
  /** Lunar holidays are used for the museum's unpublished 2027 calendar gap. */
  lunar?: 'seollal' | 'chuseok';
  note?: string;
}

export const HOLIDAYS_VERIFIED_ON = '2026-12-22';

export const HOLIDAY_SOURCES = [
  {
    label: '우주항공청 「2027년 월력요항」 발표 (2026-06-29, 정책브리핑)',
    url: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156768474',
  },
  {
    label: '한국천문연구원 2027년 달력자료 — 국경일과 공휴일',
    url: 'https://astro.kasi.re.kr/kor/life/post/calendarData?year=2027',
  },
  {
    label: '월력요항 (대한민국 전자관보)',
    url: 'https://astro.kasi.re.kr/kor/life/post/almanac?bbs_uniq_id=almanac&search_year=2027',
  },
  {
    label: '관공서의 공휴일에 관한 규정 (국가법령정보센터)',
    url: 'https://www.law.go.kr/법령/관공서의공휴일에관한규정',
  },
  {
    label: '궁능유적본부 관람시간 — 정기휴일·휴궁일 규정',
    url: 'https://royal.khs.go.kr/ROYAL/contents/R702000000.do',
  },
] as const;

/** 2027 관공서 공휴일 24일 (공휴일 17일 + 대체공휴일 7일). */
export const HOLIDAYS_2027: OfficialHoliday[] = [
  { date: '2027-01-01', name: "New Year's Day", koreanName: '신정', kind: 'public' },
  { date: '2027-02-06', name: 'Seollal holiday (day before)', koreanName: '설날 연휴', kind: 'public', lunar: 'seollal' },
  { date: '2027-02-07', name: 'Seollal', koreanName: '설날', kind: 'public', lunar: 'seollal' },
  { date: '2027-02-08', name: 'Seollal holiday (day after)', koreanName: '설날 연휴', kind: 'public', lunar: 'seollal' },
  { date: '2027-02-09', name: 'Substitute holiday for Seollal', koreanName: '대체공휴일 (설날)', kind: 'substitute', lunar: 'seollal' },
  { date: '2027-03-01', name: 'Independence Movement Day', koreanName: '삼일절', kind: 'public' },
  { date: '2027-05-01', name: 'Labour Day', koreanName: '노동절', kind: 'public' },
  { date: '2027-05-03', name: 'Substitute holiday for Labour Day', koreanName: '대체공휴일 (노동절)', kind: 'substitute' },
  { date: '2027-05-05', name: "Children's Day", koreanName: '어린이날', kind: 'public' },
  { date: '2027-05-13', name: "Buddha's Birthday", koreanName: '부처님오신날', kind: 'public' },
  { date: '2027-06-06', name: 'Memorial Day', koreanName: '현충일', kind: 'public', note: 'No substitute holiday when it falls on a weekend.' },
  { date: '2027-07-17', name: 'Constitution Day', koreanName: '제헌절', kind: 'public' },
  { date: '2027-07-19', name: 'Substitute holiday for Constitution Day', koreanName: '대체공휴일 (제헌절)', kind: 'substitute' },
  { date: '2027-08-15', name: 'Liberation Day', koreanName: '광복절', kind: 'public' },
  { date: '2027-08-16', name: 'Substitute holiday for Liberation Day', koreanName: '대체공휴일 (광복절)', kind: 'substitute' },
  { date: '2027-09-14', name: 'Chuseok holiday (day before)', koreanName: '추석 연휴', kind: 'public', lunar: 'chuseok' },
  { date: '2027-09-15', name: 'Chuseok', koreanName: '추석', kind: 'public', lunar: 'chuseok' },
  { date: '2027-09-16', name: 'Chuseok holiday (day after)', koreanName: '추석 연휴', kind: 'public', lunar: 'chuseok' },
  { date: '2027-10-03', name: 'National Foundation Day', koreanName: '개천절', kind: 'public' },
  { date: '2027-10-04', name: 'Substitute holiday for National Foundation Day', koreanName: '대체공휴일 (개천절)', kind: 'substitute' },
  { date: '2027-10-09', name: 'Hangeul Day', koreanName: '한글날', kind: 'public' },
  { date: '2027-10-11', name: 'Substitute holiday for Hangeul Day', koreanName: '대체공휴일 (한글날)', kind: 'substitute' },
  { date: '2027-12-25', name: 'Christmas Day', koreanName: '기독탄신일', kind: 'public' },
  { date: '2027-12-27', name: 'Substitute holiday for Christmas Day', koreanName: '대체공휴일 (기독탄신일)', kind: 'substitute' },
];

export const HOLIDAY_MAP_2027: Record<string, OfficialHoliday> = Object.fromEntries(
  HOLIDAYS_2027.map((holiday) => [holiday.date, holiday]),
);

/** Years covered by the official holiday dataset shipped with this build. */
export const HOLIDAY_DATA_YEARS = [2027] as const;

export function isHolidayDataCovered(date: string): boolean {
  const year = Number(date.slice(0, 4));
  return (HOLIDAY_DATA_YEARS as readonly number[]).includes(year);
}

export function getOfficialHoliday(date: string): OfficialHoliday | undefined {
  return HOLIDAY_MAP_2027[date];
}

/** Every official 2027 public holiday date (used by the closure-shift rule). */
export function allHolidayDates2027(): string[] {
  return HOLIDAYS_2027.map((holiday) => holiday.date);
}

/**
 * The holiday set for checking `date`: all official 2027 holidays (so the
 * closure-shift rule can look back across consecutive holidays), plus the day
 * before when the user turns on the simulation toggle.
 */
export function buildHolidaySet(date: string, simulatePreviousDay = false, prevDay?: string): Set<string> {
  const set = new Set<string>();
  if (isHolidayDataCovered(date)) {
    for (const holiday of HOLIDAYS_2027) set.add(holiday.date);
  }
  if (simulatePreviousDay && prevDay) set.add(prevDay);
  return set;
}

/** Seollal / Chuseok 2027 dates — the lunar closures the museum has not published. */
export function lunarHolidayDates(): string[] {
  return HOLIDAYS_2027.filter((holiday) => holiday.lunar !== undefined).map((holiday) => holiday.date);
}
