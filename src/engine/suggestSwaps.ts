/**
 * Smart Swap — deterministic recovery suggestions.
 *
 * Every alternative is re-checked with the SAME date, holiday set, start time
 * and duration using checkStop(). An alternative that would fail for the same
 * reason (e.g. Deoksugung on the Tuesday after a Monday public holiday) is
 * rejected and recorded in `rejected` so the UI can explain why.
 */

import type {
  ItineraryStop,
  NextOpenDay,
  Place,
  RejectedAlternative,
  StopCheck,
  SwapRecommendation,
  SwapSuggestion,
} from './types';
import { checkStop } from './checkPlace';
import { addDays, formatDateLong, formatTime12, fromMinutes, toMinutes } from './time';

const SCAN_START_MIN = 5 * 60; // 05:00
const SCAN_END_MIN = 23 * 60 + 45; // 23:45
const SCAN_STEP_MIN = 15;

/** All 15-minute arrival slots on `date` where this place + duration would be GO. */
export function findValidStarts(
  place: Place,
  date: string,
  durationMin: number,
  holidays: Set<string>,
): string[] {
  const out: string[] = [];
  for (let m = SCAN_START_MIN; m <= SCAN_END_MIN; m += SCAN_STEP_MIN) {
    const start = fromMinutes(m);
    const check = checkStop(place, date, start, durationMin, holidays);
    if (check.verdict === 'GO') {
      out.push(start);
    }
  }
  return out;
}

function pickTimeFixStart(
  current: StopCheck,
  validStarts: string[],
): string | null {
  if (validStarts.length === 0) return null;
  const startM = toMinutes(current.start);
  const before = validStarts.filter((s) => toMinutes(s) < startM);
  const after = validStarts.filter((s) => toMinutes(s) > startM);

  const beforeWindow =
    current.code === 'RESTRICTED_OUTSIDE_WINDOW' &&
    current.window !== undefined &&
    startM < toMinutes(current.window.start);

  if (current.code === 'TOO_EARLY' || beforeWindow) {
    // Arrived before opening / before the visitor window: use the earliest valid slot.
    if (after.length > 0) return after[0];
    return validStarts[0];
  }
  // Too late for entry, closes soon, or past the visitor window: pull the stop earlier,
  // as close to the original plan as possible.
  if (before.length > 0) return before[before.length - 1];
  return validStarts[0];
}

export function findNextOpenDay(
  place: Place,
  date: string,
  start: string,
  durationMin: number,
  holidays: Set<string>,
  horizonDays = 14,
): NextOpenDay | undefined {
  for (let i = 1; i <= horizonDays; i += 1) {
    const candidateDate = addDays(date, i);
    const sameTime = checkStop(place, candidateDate, start, durationMin, holidays);
    if (sameTime.verdict === 'GO') {
      return { date: candidateDate, start, check: sameTime };
    }
    const validStarts = findValidStarts(place, candidateDate, durationMin, holidays);
    if (validStarts.length > 0) {
      const originalM = toMinutes(start);
      const nearest = [...validStarts].sort(
        (a, b) => Math.abs(toMinutes(a) - originalM) - Math.abs(toMinutes(b) - originalM),
      )[0];
      return {
        date: candidateDate,
        start: nearest,
        check: checkStop(place, candidateDate, nearest, durationMin, holidays),
      };
    }
  }
  return undefined;
}

export function suggestSwaps(
  place: Place,
  stop: ItineraryStop,
  date: string,
  holidays: Set<string>,
  placeMap: Record<string, Place>,
  /** Places already in the day — never offered again as a swap candidate. */
  usedPlaceIds: string[] = [],
): SwapRecommendation {
  const suggestions: SwapSuggestion[] = [];
  const rejected: RejectedAlternative[] = [];
  const used = new Set(usedPlaceIds);
  const current = checkStop(place, date, stop.start, stop.durationMin, holidays);

  if (current.verdict === 'GO') {
    return { suggestions, rejected };
  }

  // 1. Same place, same day — a better arrival time.
  const validStarts = findValidStarts(place, date, stop.durationMin, holidays);
  const fixedStart = pickTimeFixStart(current, validStarts);
  if (fixedStart && fixedStart !== stop.start) {
    const check = checkStop(place, date, fixedStart, stop.durationMin, holidays);
    suggestions.push({
      kind: 'time',
      newStart: fixedStart,
      headline: `Start at ${formatTime12(fixedStart)} instead`,
      reason: `Same place, same day — arriving at ${formatTime12(fixedStart)} gives you the full ${stop.durationMin} min.`,
      check,
    });
  }

  // 2. Similar experience — every candidate re-checked on this date and time.
  for (const alternativeId of place.alternatives) {
    const alternative = placeMap[alternativeId];
    if (!alternative || alternative.id === place.id) continue;
    // P1-01: never recommend a place that is already in the day.
    if (used.has(alternative.id)) continue;
    const check = checkStop(alternative, date, stop.start, stop.durationMin, holidays);
    if (check.verdict === 'GO') {
      suggestions.push({
        kind: 'place',
        placeId: alternative.id,
        headline: `Swap to ${alternative.name}`,
        reason: check.reason,
        check,
      });
    } else {
      rejected.push({ place: alternative, check });
    }
  }

  // 3. Keep this place — move the day.
  const nextOpenDay = findNextOpenDay(place, date, stop.start, stop.durationMin, holidays);
  if (nextOpenDay) {
    const when = formatDateLong(nextOpenDay.date);
    const timePart = nextOpenDay.start !== stop.start ? ` at ${formatTime12(nextOpenDay.start)}` : '';
    suggestions.push({
      kind: 'day',
      newDate: nextOpenDay.date,
      newStart: nextOpenDay.start,
      headline: `Keep ${place.name} — try ${when}`,
      reason: `The same stop is open on ${when}${timePart}. Check the whole day on that date.`,
      check: nextOpenDay.check,
    });
  }

  return { suggestions, rejected, nextOpenDay };
}
