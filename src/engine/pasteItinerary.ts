/**
 * Paste your day — deterministic itinerary text parser (v3.2).
 *
 * Turns a pasted Notes / ChatGPT / Google Docs day into stops from the 32
 * verified Seoul places. No AI, no network: plain regex for times and
 * durations, and a longest-alias lookup against the bundled place list.
 * Lines that do not match a verified place are never guessed — they are
 * returned as "not covered" notes so the UI can show them honestly.
 */

import { PLACES } from '../data/places';
import type { ItineraryStop } from './types';
import { fromMinutes, toMinutes } from './time';

export interface ParsedLine {
  /** 1-based line number in the pasted text. */
  lineNo: number;
  raw: string;
  /** Normalised 24h "HH:MM" or null when the line has no time. */
  time: string | null;
  /** Duration parsed from the line (or from a 10:00–11:30 range), or null. */
  durationMin: number | null;
  /** The line with its time / duration / list markers removed. */
  query: string;
  placeId: string | null;
  matched: boolean;
}

export interface ParsedStop {
  lineNo: number;
  placeId: string;
  start: string;
  /** True when the time came from the text; false when it was assigned in order. */
  timeGiven: boolean;
  durationMin: number;
  raw: string;
}

export interface PasteParseResult {
  /** Every non-empty line, in order. */
  lines: ParsedLine[];
  /** Matched stops, de-duplicated by place and sorted by start time. */
  stops: ParsedStop[];
  matchedCount: number;
  /** Lines that look like a stop (have a time) but match none of the 32 places. */
  uncovered: ParsedLine[];
  /** Non-empty lines that are neither timed nor a verified place (headers, notes). */
  ignoredCount: number;
  /** matchedCount + uncovered.length — the "Y" in "X of Y matched". */
  totalCandidates: number;
}

export const DURATION_CHOICES = [30, 45, 60, 75, 90, 120] as const;

/** Extra short aliases (normalised lowercase) that visitors and ChatGPT commonly write. */
const EXTRA_ALIASES: Record<string, string[]> = {
  gyeongbokgung: ['gyeongbokgung palace', 'gyeongbokgung', 'gyeongbok', 'gbg', '경복궁'],
  deoksugung: ['deoksugung palace', 'deoksugung', 'deoksu', 'dsg', '덕수궁'],
  changdeokgung: ['changdeokgung palace', 'changdeokgung', 'changdeok', 'cdg', '창덕궁'],
  changgyeonggung: ['changgyeonggung palace', 'changgyeonggung', 'changgyeong', 'cgg', '창경궁'],
  sungnyemun: ['sungnyemun gate', 'sungnyemun', 'namdaemun', '숭례문', '남대문'],
  'bukchon-red-zone': ['bukchon hanok village', 'bukchon red zone', 'bukchon', '북촌한옥마을', '북촌'],
  'namsangol-hanok-village': [
    'namsangol hanok village',
    'namsangol hanok village traditional garden',
    'namsangol',
    '남산골한옥마을',
    '남산골',
  ],
  'cafe-dalgang': ['cafe dalgang', 'dalgang', '카페 달강', '카페달강', '달강'],
  'n-seoul-tower': [
    'n seoul tower observatory',
    'n seoul tower',
    'n서울타워',
    '서울타워',
    '남산서울타워',
    '남산 서울타워',
  ],
  'namsan-cable-car': ['namsan cable car', 'namsan cablecar', '남산 케이블카', '남산케이블카'],
  'seoul-station-arex': [
    'seoul station incheon airport arex',
    'seoul station arex',
    'incheon airport arex',
    'arex',
    '공항철도',
    '서울역 공항철도',
  ],
  'national-museum-of-korea': ['national museum of korea', 'national museum', '국립중앙박물관'],
  'war-memorial-of-korea': ['war memorial of korea', 'war memorial', '전쟁기념관'],
  'mmca-seoul': ['mmca seoul', 'mmca', '국립현대미술관 서울', '국립현대미술관'],
  'leeum-museum': ['leeum museum of art', 'leeum', '리움미술관', '리움'],
  'seoul-museum-of-history': ['seoul museum of history', '서울역사박물관'],
  'national-folk-museum': ['national folk museum of korea', 'national folk museum', '국립민속박물관', '민속박물관'],
  ddp: ['dongdaemun design plaza', 'ddp', '동대문디자인플라자', '동대문 디자인 플라자'],
  'ikseon-dong': ['ikseon dong hanok street', 'ikseon dong', 'ikseondong', '익선동 한옥거리', '익선동'],
  jogyesa: ['jogyesa temple', 'jogyesa', '조계사'],
  bongeunsa: ['bongeunsa temple', 'bongeunsa', '봉은사'],
  'gwangjang-market': ['gwangjang market food alley', 'gwangjang market', 'gwangjang', '광장시장 먹자골목', '광장시장'],
  'n-seoul-tower-plaza': [
    'n seoul tower plaza',
    'seoul tower plaza',
    'n서울타워 플라자',
    'n서울타워플라자',
    '서울타워플라자',
    '서울타워 플라자',
  ],
  'seoul-sky': [
    'lotte world tower seoul sky',
    'lotte world tower',
    'seoul sky',
    'seoulsky',
    '롯데월드타워 서울스카이',
    '롯데월드타워',
    '서울스카이',
  ],
  'starfield-library': ['starfield library', 'starfield', 'coex', '별마당 도서관', '별마당도서관', '별마당'],
  'the-hyundai-seoul': ['the hyundai seoul', 'hyundai seoul', 'the hyundai', '더현대 서울', '더현대서울', '더현대'],
  'seoul-forest': ['seoul forest', '서울숲'],
  'banpo-hangang-park': [
    'banpo hangang park',
    'banpo hangang park moonlight rainbow fountain',
    'banpo',
    'moonlight rainbow fountain',
    '반포한강공원',
    '반포 한강 공원',
    '반포',
    '달빛무지개분수',
  ],
  'seongsu-dong': ['seongsu dong', 'seongsu', '성수동', '성수'],
  'hongdae-yeonnam': ['hongdae yeonnam dong', 'hongdae', 'yeonnam dong', 'yeonnam', '홍대 연남동', '홍대', '연남동'],
  'myeongdong-night-market': [
    'myeongdong night market',
    'myeongdong',
    'myeong dong',
    '명동 야시장',
    '명동야시장',
    '명동',
  ],
  itaewon: ['itaewon', '이태원'],
};

const PLACE_ALIASES: { placeId: string; alias: string; compact: string; latin: boolean }[] = (() => {
  const seen = new Set<string>();
  const out: { placeId: string; alias: string; compact: string; latin: boolean }[] = [];
  for (const place of PLACES) {
    const derived = [
      place.name,
      place.koreanName,
      place.name.replace(/\([^)]*\)/g, ' '),
      place.name.split('—')[0],
      place.name.split('(')[0],
      ...(EXTRA_ALIASES[place.id] ?? []),
    ];
    for (const raw of derived) {
      const alias = normalizeText(raw);
      if (!alias || alias.length < 2) continue;
      const key = `${place.id}:${alias}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ placeId: place.id, alias, compact: alias.replace(/ /g, ''), latin: /[a-z]/.test(alias) });
    }
  }
  return out;
})();

export function normalizeText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const KOREAN_TIME_FIRST = /(오전|오후)\s*(\d{1,2})(?::|시)?\s*(\d{2})?/;
const KOREAN_TIME_LAST = /(\d{1,2})(?::|시)\s*(\d{2})?\s*(오전|오후)/;
const COLON_TIME = /(?<!\d)(\d{1,2}):(\d{2})(?!\d)\s*(a\.?m\.?|p\.?m\.?)?/i;
const HOUR_AMPM = /(?<!\d)(\d{1,2})\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/i;
const TIME_RANGE = /(\d{1,2})(?::(\d{2}))?\s*(?:am|pm)?\s*(?:[-–—~]|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;

const DURATION_MIN = /(?<!\d)(\d{1,3})\s*(?:min|mins|minute|minutes|m)(?![a-z])/i;
const DURATION_HR = /(?<!\d)(\d{1,2}(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)(?![a-z])/i;
const DURATION_KO_MIN = /(\d{1,3})\s*분/;
const DURATION_KO_HR = /(\d{1,2}(?:\.\d+)?)\s*시간/;

interface TimeMatch {
  time: string;
  index: number;
  length: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function to24Hour(hour: number, minute: number, meridiem: string | null): string | null {
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (minute < 0 || minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    const isPm = meridiem.toLowerCase().startsWith('p');
    const h = isPm ? (hour === 12 ? 12 : hour + 12) : hour === 12 ? 0 : hour;
    return `${pad2(h)}:${pad2(minute)}`;
  }
  if (hour < 0 || hour > 23) return null;
  return `${pad2(hour)}:${pad2(minute)}`;
}

function findTime(text: string): TimeMatch | null {
  const koFirst = KOREAN_TIME_FIRST.exec(text);
  if (koFirst) {
    const meridiem = koFirst[1] === '오전' ? 'am' : 'pm';
    const time = to24Hour(Number(koFirst[2]), Number(koFirst[3] ?? '0'), meridiem);
    if (time) return { time, index: koFirst.index, length: koFirst[0].length };
  }
  const koLast = KOREAN_TIME_LAST.exec(text);
  if (koLast) {
    const meridiem = koLast[3] === '오전' ? 'am' : 'pm';
    const time = to24Hour(Number(koLast[1]), Number(koLast[2] ?? '0'), meridiem);
    if (time) return { time, index: koLast.index, length: koLast[0].length };
  }
  const colon = COLON_TIME.exec(text);
  if (colon) {
    const time = to24Hour(Number(colon[1]), Number(colon[2]), colon[3] ?? null);
    if (time) return { time, index: colon.index, length: colon[0].length };
  }
  const hourAmPm = HOUR_AMPM.exec(text);
  if (hourAmPm) {
    const time = to24Hour(Number(hourAmPm[1]), 0, hourAmPm[2]);
    if (time) return { time, index: hourAmPm.index, length: hourAmPm[0].length };
  }
  return null;
}

function snapDuration(minutes: number): number {
  let best: number = DURATION_CHOICES[0];
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const choice of DURATION_CHOICES) {
    const diff = Math.abs(choice - minutes);
    if (diff < bestDiff) {
      best = choice;
      bestDiff = diff;
    }
  }
  return best;
}

function findDuration(text: string): { minutes: number; index: number; length: number } | null {
  const candidates: { value: number; index: number; length: number; unit: 'min' | 'hr' }[] = [];
  const koMin = DURATION_KO_MIN.exec(text);
  if (koMin) candidates.push({ value: Number(koMin[1]), index: koMin.index, length: koMin[0].length, unit: 'min' });
  const koHr = DURATION_KO_HR.exec(text);
  if (koHr) candidates.push({ value: Number(koHr[1]) * 60, index: koHr.index, length: koHr[0].length, unit: 'hr' });
  const min = DURATION_MIN.exec(text);
  if (min) candidates.push({ value: Number(min[1]), index: min.index, length: min[0].length, unit: 'min' });
  const hr = DURATION_HR.exec(text);
  if (hr) candidates.push({ value: Number(hr[1]) * 60, index: hr.index, length: hr[0].length, unit: 'hr' });
  if (candidates.length === 0) return null;
  // Prefer the earliest mention; "1.5 hours" also matches the minute rule's "5"? no digit boundary guards it.
  candidates.sort((a, b) => a.index - b.index);
  const picked = candidates.find((item) => {
    const minutes = Math.round(item.value);
    if (item.unit === 'hr') return minutes >= 30 && minutes <= 480;
    // A bare "m" after a time such as "10:00m" is not a duration; require 15–480 minutes.
    return minutes >= 15 && minutes <= 480;
  });
  if (!picked) return null;
  return { minutes: Math.round(picked.value), index: picked.index, length: picked.length };
}

/** Match one line's place text against the 32 verified places. Longest alias wins. */
export function matchPlace(query: string): string | null {
  const norm = normalizeText(query);
  if (!norm) return null;
  const padded = ` ${norm} `;
  const compact = norm.replace(/ /g, '');
  let best: { placeId: string; score: number } | null = null;
  for (const entry of PLACE_ALIASES) {
    let hit = false;
    if (entry.latin) {
      hit = padded.includes(` ${entry.alias} `);
    } else {
      hit = entry.compact.length >= 2 && compact.includes(entry.compact);
    }
    if (!hit) continue;
    if (!best || entry.alias.length > best.score) {
      best = { placeId: entry.placeId, score: entry.alias.length };
    }
  }
  return best ? best.placeId : null;
}

/**
 * Parse a pasted day.
 *
 * Recognised line shapes:
 *   10:00 Gyeongbokgung Palace
 *   1:30pm Changdeokgung Palace 90 min
 *   10:00–11:30 Gyeongbokgung Palace
 *   오전 10:00 경복궁
 *   - N Seoul Tower Plaza (60m)
 *   Bukchon Hanok Village            ← no time: assigned in order from 10:00
 */
export function parsePasteItinerary(text: string): PasteParseResult {
  const rawLines = text.split(/\r?\n/);
  const lines: ParsedLine[] = [];
  const uncovered: ParsedLine[] = [];
  let ignoredCount = 0;

  rawLines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    let working = trimmed.replace(/^\s*(?:[-*•·]+|\d+[.)])\s*/, '').trim();
    let time: string | null = null;
    let durationMin: number | null = null;

    // 1) An explicit time range ("10:00–11:30 Gyeongbokgung") gives both start and stay.
    const range = TIME_RANGE.exec(working);
    let rangeSpan: { index: number; length: number } | null = null;
    if (range) {
      const startMeridiem = /am|pm/i.exec(range[0])?.[0] ?? null;
      const start = to24Hour(Number(range[1]), Number(range[2] ?? '0'), startMeridiem);
      const endMeridiem = range[5] ?? startMeridiem;
      const end = to24Hour(Number(range[3]), Number(range[4] ?? '0'), endMeridiem);
      if (start && end) {
        const diff = toMinutes(end) - toMinutes(start);
        if (diff >= 15 && diff <= 480) {
          time = start;
          durationMin = diff;
          rangeSpan = { index: range.index, length: range[0].length };
        }
      }
    }

    if (!time) {
      const found = findTime(working);
      if (found) {
        time = found.time;
        working = `${working.slice(0, found.index)} ${working.slice(found.index + found.length)}`;
      }
    } else if (rangeSpan) {
      working = `${working.slice(0, rangeSpan.index)} ${working.slice(rangeSpan.index + rangeSpan.length)}`;
    }

    if (durationMin === null) {
      const foundDur = findDuration(working);
      if (foundDur) {
        durationMin = snapDuration(foundDur.minutes);
        working = `${working.slice(0, foundDur.index)} ${working.slice(foundDur.index + foundDur.length)}`;
      }
    }

    const query = working.replace(/\s+/g, ' ').trim();
    const placeId = matchPlace(query);
    const line: ParsedLine = {
      lineNo: index + 1,
      raw: trimmed,
      time,
      durationMin,
      query,
      placeId,
      matched: placeId !== null,
    };

    if (placeId) {
      lines.push(line);
    } else if (time) {
      // A timed line we cannot verify — kept honestly as "not covered".
      lines.push(line);
      uncovered.push(line);
    } else {
      ignoredCount += 1;
    }
  });

  // De-duplicate by place: first mention wins.
  const seenPlaces = new Set<string>();
  const uniqueMatched: ParsedLine[] = [];
  for (const line of lines) {
    if (!line.placeId || !line.matched) continue;
    if (seenPlaces.has(line.placeId)) continue;
    seenPlaces.add(line.placeId);
    uniqueMatched.push(line);
  }

  const stops: ParsedStop[] = [];
  const timed = uniqueMatched.filter((line) => line.time !== null);
  const untimed = uniqueMatched.filter((line) => line.time === null);
  for (const line of timed) {
    stops.push(makeStop(line, line.time as string, true));
  }
  for (const line of untimed) {
    stops.push(makeStop(line, assignTime(stops), false));
  }
  stops.sort((a, b) => toMinutes(a.start) - toMinutes(b.start) || a.lineNo - b.lineNo);

  return {
    lines,
    stops,
    matchedCount: stops.length,
    uncovered,
    ignoredCount,
    totalCandidates: stops.length + uncovered.length,
  };
}

function makeStop(line: ParsedLine, start: string, timeGiven: boolean): ParsedStop {
  const place = PLACES.find((item) => item.id === line.placeId);
  return {
    lineNo: line.lineNo,
    placeId: line.placeId as string,
    start,
    timeGiven,
    durationMin: line.durationMin ?? place?.suggestedMinutes ?? 60,
    raw: line.raw,
  };
}

/** Next free slot after the stops already placed (30 min buffer, rounded up to 15 min). */
function assignTime(existing: ParsedStop[]): string {
  if (existing.length === 0) return '10:00';
  let latestEnd = 9 * 60;
  for (const stop of existing) {
    const end = toMinutes(stop.start) + stop.durationMin + 30;
    if (end > latestEnd) latestEnd = end;
  }
  const rounded = Math.ceil(latestEnd / 15) * 15;
  if (rounded > 22 * 60) return fromMinutes(22 * 60);
  return fromMinutes(rounded);
}

/** Turn parsed stops into ItineraryStop records with stable ids. */
export function toItineraryStops(stops: ParsedStop[], prefix = 'paste'): ItineraryStop[] {
  return stops.map((stop, index) => ({
    id: `${prefix}-${index + 1}`,
    placeId: stop.placeId,
    start: stop.start,
    durationMin: stop.durationMin,
  }));
}

export const PASTE_EXAMPLE = [
  '10:00 Gyeongbokgung Palace',
  '12:30 Bukchon Hanok Village',
  '15:30 Namsangol Hanok Village',
  '18:00 Cafe Dalgang',
].join('\n');
