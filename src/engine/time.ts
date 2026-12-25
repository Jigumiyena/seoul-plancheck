/**
 * Date and time helpers for Seoul local time.
 *
 * A calendar date is always a "YYYY-MM-DD" string meaning that date in Asia/Seoul.
 * Weekday arithmetic is done in UTC on the calendar date so the result never
 * depends on the device's own timezone. Seoul has no daylight saving time.
 */

export const SEOUL_TIMEZONE = 'Asia/Seoul';

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateParts {
  y: number;
  m: number;
  d: number;
}

export function parseDateParts(date: string): DateParts {
  const match = DATE_RE.exec(date);
  if (!match) {
    throw new Error(`Invalid ISO date: ${date}`);
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    throw new Error(`Invalid calendar date: ${date}`);
  }
  return { y, m, d };
}

export function isValidDateString(date: string): boolean {
  try {
    parseDateParts(date);
    return true;
  } catch {
    return false;
  }
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISODate(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

/** 0 = Sunday ... 6 = Saturday, computed from the calendar date only. */
export function weekdayOf(date: string): number {
  const { y, m, d } = parseDateParts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date: string, n: number): string {
  const { y, m, d } = parseDateParts(date);
  const next = new Date(Date.UTC(y, m - 1, d + n));
  return toISODate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

export function diffDays(a: string, b: string): number {
  const pa = parseDateParts(a);
  const pb = parseDateParts(b);
  const msA = Date.UTC(pa.y, pa.m - 1, pa.d);
  const msB = Date.UTC(pb.y, pb.m - 1, pb.d);
  return Math.round((msA - msB) / 86_400_000);
}

export function weekdayName(weekday: number, style: 'long' | 'short' = 'long'): string {
  const name = WEEKDAY_NAMES[((weekday % 7) + 7) % 7];
  return style === 'short' ? name.slice(0, 3) : name;
}

export function formatDateLong(date: string): string {
  const { y, m, d } = parseDateParts(date);
  return `${weekdayName(weekdayOf(date))}, ${MONTH_SHORT[m - 1]} ${d}, ${y}`;
}

export function formatDateShort(date: string): string {
  const { m, d } = parseDateParts(date);
  return `${MONTH_SHORT[m - 1]} ${d}`;
}

export function formatMonthDayWithWeekday(date: string): string {
  const { m, d } = parseDateParts(date);
  return `${weekdayName(weekdayOf(date), 'short')}, ${MONTH_SHORT[m - 1]} ${d}`;
}

/**
 * Unambiguous date readout: "2027-03-02 (Tue)".
 * Spells the year first so 03/02 can never be read as 3 February vs March 2.
 */
export function formatDateISO(date: string): string {
  const { y, m, d } = parseDateParts(date);
  return `${y}-${pad2(m)}-${pad2(d)} (${weekdayName(weekdayOf(date), 'short')})`;
}

export interface QuickDates {
  today: string;
  tomorrow: string;
  /** The coming Saturday, today included (Asia/Seoul calendar). */
  thisSat: string;
}

/** Today / tomorrow / this Saturday as Asia/Seoul calendar dates (never the device timezone). */
export function quickDatesInSeoul(now: Date = new Date()): QuickDates {
  const today = todayInSeoul(now);
  return { today, tomorrow: addDays(today, 1), thisSat: nextWeekday(today, 6, true) };
}

/** "HH:MM" -> minutes since midnight. */
export function toMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) {
    throw new Error(`Invalid time: ${hhmm}`);
  }
  const h = Number(match[1]);
  const min = Number(match[2]);
  if (h > 23 || min > 59) {
    throw new Error(`Invalid time: ${hhmm}`);
  }
  return h * 60 + min;
}

/** minutes since midnight -> "HH:MM" (wraps at 24h). */
export function fromMinutes(minutes: number): string {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`;
}

export function addMinutes(hhmm: string, minutes: number): string {
  return fromMinutes(toMinutes(hhmm) + minutes);
}

/** "16:00" -> "4:00 PM" */
export function formatTime12(hhmm: string): string {
  const total = toMinutes(hhmm);
  const h24 = Math.floor(total / 60);
  const min = total % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(min)} ${suffix}`;
}

/** The calendar date and wall-clock time in Seoul right now. */
export function nowInSeoul(now: Date = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SEOUL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

export function todayInSeoul(now: Date = new Date()): string {
  return nowInSeoul(now).date;
}

/**
 * Next date on or after `fromDate` that falls on `weekday` (0 = Sunday).
 * With includeSelf the date itself is returned when it already matches.
 */
export function nextWeekday(fromDate: string, weekday: number, includeSelf = false): string {
  const current = weekdayOf(fromDate);
  let delta = (weekday - current + 7) % 7;
  if (delta === 0 && !includeSelf) {
    delta = 7;
  }
  return addDays(fromDate, delta);
}

/** Iterate every date from `start` to `end` inclusive. */
export function eachDate(start: string, end: string): string[] {
  const out: string[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 1000) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return out;
}
