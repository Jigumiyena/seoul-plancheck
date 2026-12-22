/**
 * Fix my day — one-click, deterministic, minimal-change repair of a whole day.
 *
 * Rules
 *  - Locked stops are never changed: `lockPlace` keeps the place, `lockTime`
 *    keeps the date and arrival time. With both, the stop is completely fixed.
 *  - Priority: (1) remove closure / last-entry / visitor-window violations,
 *    (2) keep locks, (3) remove overlaps and transfer-buffer shortfalls,
 *    (4) keep original places where possible, (5) minimise time shifts.
 *  - A repair is either a time shift (same place), a swap to an unused verified
 *    alternative on the same date, or both. A date move is only SUGGESTED for
 *    stops that cannot be fixed on this date.
 *  - Everything is re-validated with the same date + holiday set. Anything
 *    that cannot be fixed is returned honestly in `unresolved`.
 */

import type {
  ItineraryCheckResult,
  ItineraryConflict,
  ItineraryStop,
  OverlapConflict,
  Place,
  StopConflict,
  TransferConflict,
} from './types';
import { checkItinerary } from './checkItinerary';
import { checkStop } from './checkPlace';
import { findNextOpenDay, findValidStarts } from './suggestSwaps';
import { formatDateLong, formatTime12, fromMinutes, toMinutes } from './time';
import { PLACE_MAP } from '../data/places';
import { getTransferEstimate } from '../data/transferTimes';

export interface FixMyDayChange {
  stopId: string;
  kind: 'place' | 'time' | 'place+time';
  before: { placeId: string; start: string };
  after: { placeId: string; start: string };
  reason: string;
}

export interface DayMoveSuggestion {
  date: string;
  start: string;
  headline: string;
}

/**
 * A suggestion for an "uncertain" (unpublished / notice-based) stop. Fix my day never
 * applies it automatically — changing a stop whose hours are not published would be a guess.
 */
export interface FixMyDaySuggestion {
  kind: 'time' | 'check-calendar' | 'check-notice';
  headline: string;
  detail: string;
  /** For kind === 'time': the projected arrival time to consider (never auto-applied). */
  start?: string;
}

export interface FixMyDayUnresolved {
  conflictId: string;
  kind: 'stop' | 'overlap' | 'transfer';
  stopId?: string;
  placeId?: string;
  headline: string;
  reason: string;
  dayMove?: DayMoveSuggestion;
  suggestion?: FixMyDaySuggestion;
}

export interface FixMyDayResult {
  beforeStops: ItineraryStop[];
  afterStops: ItineraryStop[];
  changes: FixMyDayChange[];
  unresolved: FixMyDayUnresolved[];
  before: ItineraryCheckResult;
  after: ItineraryCheckResult;
  keptPlaceCount: number;
  keptTimeCount: number;
  lockedTotal: number;
  lockedKeptCount: number;
  totalShiftMin: number;
  addedCostKrw: number;
}

interface Candidate {
  stopId: string;
  patch: { placeId?: string; start?: string };
  cost: number;
  note: string;
}

const MAX_STATES = 200;
const SCAN_END = 23 * 60 + 45;
const SCAN_START = 5 * 60;
const NO_RECOMMENDATIONS = { includeRecommendations: false, includeDataWarnings: false } as const;

function stopsKey(stops: ItineraryStop[]): string {
  return stops
    .map((stop) => `${stop.id}:${stop.placeId}@${stop.start}`)
    .sort()
    .join('|');
}

function isLocked(stop: ItineraryStop): boolean {
  return Boolean(stop.lockPlace || stop.lockTime);
}

function shiftCost(deltaMin: number): number {
  return 2 + Math.abs(deltaMin) / 120;
}

function ceil15(minutes: number): number {
  return Math.ceil(minutes / 15) * 15;
}

function floor15(minutes: number): number {
  return Math.floor(minutes / 15) * 15;
}

/** Candidates that can repair a stop-level conflict (time shift and/or place swap). */
function candidatesForStopConflict(
  conflict: StopConflict,
  stops: ItineraryStop[],
  date: string,
  holidays: Set<string>,
  placeMap: Record<string, Place>,
): Candidate[] {
  const stop = stops.find((item) => item.id === conflict.stopId);
  if (!stop) return [];
  const place = placeMap[stop.placeId];
  if (!place) return [];
  // P0-01: unpublished / notice-based "Check first" conflicts are never auto-mutated.
  // Fix my day only returns a suggestion for them (see suggestionForUncertain).
  if (conflict.uncertain) return [];
  const out: Candidate[] = [];
  const originalM = toMinutes(stop.start);

  // 1. Same place, a valid arrival time on the same date (nearest slots first).
  if (!stop.lockTime) {
    const validStarts = findValidStarts(place, date, stop.durationMin, holidays)
      .filter((start) => start !== stop.start)
      .sort((a, b) => Math.abs(toMinutes(a) - originalM) - Math.abs(toMinutes(b) - originalM));
    for (const start of validStarts.slice(0, 2)) {
      out.push({
        stopId: stop.id,
        patch: { start },
        cost: shiftCost(toMinutes(start) - originalM),
        note: `start ${formatTime12(start)}`,
      });
    }
  }

  // 2. A verified, unused alternative place (never one already in the day).
  //    The curated preference order in `place.alternatives` breaks cost ties.
  if (!stop.lockPlace) {
    const used = new Set(stops.map((item) => item.placeId));
    let extraTimeTries = 0;
    for (let rank = 0; rank < place.alternatives.length; rank += 1) {
      const alternativeId = place.alternatives[rank];
      if (alternativeId === stop.placeId || used.has(alternativeId)) continue;
      const alternative = placeMap[alternativeId];
      if (!alternative) continue;
      const rankPenalty = rank * 0.25;

      const sameStartCheck = checkStop(alternative, date, stop.start, stop.durationMin, holidays);
      if (sameStartCheck.verdict === 'GO') {
        out.push({
          stopId: stop.id,
          patch: { placeId: alternativeId },
          cost: 5 + rankPenalty,
          note: `swap to ${alternative.name}`,
        });
        continue;
      }

      // If the alternative is not open at this time, try its nearest valid time (only a couple).
      if (!stop.lockTime && extraTimeTries < 2) {
        const altStarts = findValidStarts(alternative, date, stop.durationMin, holidays);
        if (altStarts.length > 0) {
          const nearest = [...altStarts].sort(
            (a, b) => Math.abs(toMinutes(a) - originalM) - Math.abs(toMinutes(b) - originalM),
          )[0];
          extraTimeTries += 1;
          out.push({
            stopId: stop.id,
            patch: { placeId: alternativeId, start: nearest },
            cost: 7 + shiftCost(toMinutes(nearest) - originalM) + rankPenalty,
            note: `swap to ${alternative.name} at ${formatTime12(nearest)}`,
          });
        }
      }
    }
  }

  return out.sort((a, b) => a.cost - b.cost || a.note.localeCompare(b.note));
}

/** Candidates that can repair an overlap / transfer shortfall between two stops. */
function candidatesForPairConflict(
  conflict: OverlapConflict | TransferConflict,
  stops: ItineraryStop[],
  date: string,
  holidays: Set<string>,
  placeMap: Record<string, Place>,
): Candidate[] {
  const a = stops.find((item) => item.id === conflict.aStopId);
  const b = stops.find((item) => item.id === conflict.bStopId);
  if (!a || !b) return [];
  const placeA = placeMap[a.placeId];
  const placeB = placeMap[b.placeId];
  if (!placeA || !placeB) return [];
  const required = getTransferEstimate(a.placeId, b.placeId).minutes;
  const out: Candidate[] = [];

  // Option 1: move the later stop later so the full buffer fits.
  if (!b.lockTime) {
    const aEnd = toMinutes(a.start) + a.durationMin;
    const rawTarget = ceil15(aEnd + required);
    if (rawTarget <= SCAN_END && rawTarget !== toMinutes(b.start)) {
      out.push({
        stopId: b.id,
        patch: { start: fromMinutes(rawTarget) },
        cost: shiftCost(rawTarget - toMinutes(b.start)),
        note: `${b.id} → ${fromMinutes(rawTarget)}`,
      });
    }
    const validB = findValidStarts(placeB, date, b.durationMin, holidays).filter(
      (start) => toMinutes(start) >= aEnd + required,
    );
    if (validB.length > 0) {
      const snapped = validB[0];
      if (snapped !== b.start && snapped !== fromMinutes(rawTarget)) {
        out.push({
          stopId: b.id,
          patch: { start: snapped },
          cost: shiftCost(toMinutes(snapped) - toMinutes(b.start)),
          note: `${b.id} → ${snapped}`,
        });
      }
    }
  }

  // Option 2: move the earlier stop earlier so the buffer fits before the next stop.
  if (!a.lockTime) {
    const bStart = toMinutes(b.start);
    const rawTarget = floor15(bStart - required - a.durationMin);
    if (rawTarget >= SCAN_START && rawTarget !== toMinutes(a.start)) {
      out.push({
        stopId: a.id,
        patch: { start: fromMinutes(rawTarget) },
        cost: shiftCost(toMinutes(a.start) - rawTarget),
        note: `${a.id} → ${fromMinutes(rawTarget)}`,
      });
    }
    const validA = findValidStarts(placeA, date, a.durationMin, holidays).filter(
      (start) => toMinutes(start) <= bStart - required - a.durationMin,
    );
    if (validA.length > 0) {
      const snapped = validA[validA.length - 1];
      if (snapped !== a.start && snapped !== fromMinutes(rawTarget)) {
        out.push({
          stopId: a.id,
          patch: { start: snapped },
          cost: shiftCost(toMinutes(a.start) - toMinutes(snapped)),
          note: `${a.id} → ${snapped}`,
        });
      }
    }
  }

  return out.sort((a2, b2) => a2.cost - b2.cost || a2.note.localeCompare(b2.note));
}

function applyPatch(stops: ItineraryStop[], candidate: Candidate): ItineraryStop[] {
  return stops.map((stop) =>
    stop.id === candidate.stopId
      ? {
          ...stop,
          ...(candidate.patch.placeId ? { placeId: candidate.patch.placeId } : {}),
          ...(candidate.patch.start ? { start: candidate.patch.start } : {}),
        }
      : stop,
  );
}

function stopConflictFor(before: ItineraryCheckResult, stopId: string): StopConflict | undefined {
  return before.conflicts.find(
    (conflict): conflict is StopConflict => conflict.kind === 'stop' && conflict.stopId === stopId,
  );
}

function pairConflictFor(before: ItineraryCheckResult, stopId: string): (OverlapConflict | TransferConflict) | undefined {
  return before.conflicts.find(
    (conflict): conflict is OverlapConflict | TransferConflict =>
      (conflict.kind === 'overlap' || conflict.kind === 'transfer') &&
      (conflict.aStopId === stopId || conflict.bStopId === stopId),
  );
}

function admissionOf(place: Place | undefined): number {
  return place?.admissionKrw ?? 0;
}

/** A suggestion for an uncertain stop — shown to the traveller, never applied automatically. */
function suggestionForUncertain(
  conflict: StopConflict,
  place: Place,
  stop: ItineraryStop,
  after: ItineraryCheckResult,
): FixMyDaySuggestion {
  const check = after.results.find((item) => item.stop.id === stop.id)?.check;
  const h = check?.effectiveHours ?? null;
  const startText = formatTime12(stop.start);
  const endText = formatTime12(fromMinutes(toMinutes(stop.start) + stop.durationMin));

  if (check?.code === 'HOURS_NOT_PUBLISHED_LATE' && h) {
    // Latest start the projected pattern would allow (arrive by last entry and finish by closing).
    const latest = Math.min(toMinutes(h.lastEntry), toMinutes(h.closes) - stop.durationMin);
    const snapped = Math.floor(Math.max(0, latest) / 15) * 15;
    const suggestedStart = fromMinutes(snapped);
    return {
      kind: 'time',
      start: suggestedStart,
      headline: `Try ${formatTime12(suggestedStart)} or earlier (projected hours)`,
      detail: `The latest published pattern (${h.label}) has a projected last entry of ${formatTime12(h.lastEntry)} and closes at ${formatTime12(h.closes)}. Arriving at ${startText} may be too late — Fix my day did not change this stop. Confirm the official calendar before booking.`,
    };
  }

  if (check?.code === 'HOURS_NOT_PUBLISHED' && h) {
    return {
      kind: 'check-calendar',
      headline: 'Confirm the official calendar before booking',
      detail: `Hours for this date have not been published yet. The latest available schedule (${h.label}: ${formatTime12(h.opens)}–${formatTime12(h.closes)}, last entry ${formatTime12(h.lastEntry)}) puts ${startText}–${endText} inside the projected hours. Fix my day did not change this stop because that would be a guess.`,
    };
  }

  if (check?.code === 'MONTHLY_CLOSURE_NOT_CHECKED') {
    return {
      kind: 'check-notice',
      headline: "Check this Monday isn't the store's monthly closure day",
      detail: `${place.name} posts its closed day one month at a time. Check the official site (${place.sourceLabel}) before booking. Fix my day did not change this stop.`,
    };
  }

  if (check?.code === 'SEASONAL_FEATURE_NOT_CHECKED') {
    return {
      kind: 'check-notice',
      headline: 'Check the 2027 Rainbow Fountain season before planning around the show',
      detail: 'The park is open 24 hours year-round; the fountain runs seasonally (April–October) and the 2027 dates are not announced yet. Fix my day did not change this stop.',
    };
  }

  return {
    kind: 'check-notice',
    headline: 'Check the official notice before booking',
    detail: `${conflict.headline}. Fix my day did not change this stop because the official information is not published yet.`,
  };
}

export function fixMyDay(
  stops: ItineraryStop[],
  date: string,
  holidays: Set<string>,
  placeMap: Record<string, Place> = PLACE_MAP,
): FixMyDayResult {
  const beforeStops = stops.map((stop) => ({ ...stop }));
  const before = checkItinerary(beforeStops, date, holidays, placeMap);

  const lockedStops = beforeStops.filter(isLocked);
  const unchangedResult = (): FixMyDayResult => ({
    beforeStops,
    afterStops: beforeStops,
    changes: [],
    unresolved: [],
    before,
    after: before,
    keptPlaceCount: beforeStops.length,
    keptTimeCount: beforeStops.length,
    lockedTotal: lockedStops.length,
    lockedKeptCount: lockedStops.length,
    totalShiftMin: 0,
    addedCostKrw: 0,
  });

  if (before.conflicts.length === 0) {
    return unchangedResult();
  }

  interface QueueNode {
    stops: ItineraryStop[];
    cost: number;
    order: number;
  }

  const queue: QueueNode[] = [{ stops: beforeStops, cost: 0, order: 0 }];
  const visited = new Set<string>([stopsKey(beforeStops)]);
  let order = 1;
  let expansions = 0;

  let bestStops = beforeStops;
  let bestConflicts = before.conflicts;
  let bestCost = 0;

  while (queue.length > 0 && expansions < MAX_STATES) {
    // Deterministic lowest-cost pop (ties → earliest inserted).
    let pick = 0;
    for (let i = 1; i < queue.length; i += 1) {
      if (queue[i].cost < queue[pick].cost || (queue[i].cost === queue[pick].cost && queue[i].order < queue[pick].order)) {
        pick = i;
      }
    }
    const node = queue.splice(pick, 1)[0];
    expansions += 1;

    const check = checkItinerary(node.stops, date, holidays, placeMap, NO_RECOMMENDATIONS);
    if (
      check.conflicts.length < bestConflicts.length ||
      (check.conflicts.length === bestConflicts.length && node.cost < bestCost)
    ) {
      bestStops = node.stops;
      bestConflicts = check.conflicts;
      bestCost = node.cost;
    }
    if (check.conflicts.length === 0) {
      break;
    }

    // Find the first conflict that has a real (non-guessing) repair candidate.
    let chosen: ItineraryConflict | undefined;
    let candidates: Candidate[] = [];
    for (const item of check.conflicts) {
      const list =
        item.kind === 'stop'
          ? candidatesForStopConflict(item, node.stops, date, holidays, placeMap)
          : candidatesForPairConflict(item, node.stops, date, holidays, placeMap);
      if (list.length > 0) {
        chosen = item;
        candidates = list;
        break;
      }
    }
    if (!chosen) continue;

    for (const candidate of candidates) {
      const nextStops = applyPatch(node.stops, candidate);
      const key = stopsKey(nextStops);
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ stops: nextStops, cost: node.cost + candidate.cost, order });
      order += 1;
    }
  }

  const afterStops = bestStops.map((stop) => ({ ...stop }));
  const after = checkItinerary(afterStops, date, holidays, placeMap);

  // ---- Changes (original → after) ----
  const changes: FixMyDayChange[] = [];
  let totalShiftMin = 0;
  let addedCostKrw = 0;
  let keptPlaceCount = 0;
  let keptTimeCount = 0;

  for (const original of beforeStops) {
    const finalStop = afterStops.find((stop) => stop.id === original.id) ?? original;
    const placeChanged = finalStop.placeId !== original.placeId;
    const timeChanged = finalStop.start !== original.start;
    if (!placeChanged) keptPlaceCount += 1;
    if (!timeChanged) keptTimeCount += 1;
    if (!placeChanged && !timeChanged) continue;

    const shift = timeChanged ? Math.abs(toMinutes(finalStop.start) - toMinutes(original.start)) : 0;
    totalShiftMin += shift;
    const beforePlace = placeMap[original.placeId];
    const afterPlace = placeMap[finalStop.placeId];
    if (placeChanged) {
      addedCostKrw += Math.max(0, admissionOf(afterPlace) - admissionOf(beforePlace));
    }

    const stopIssue = stopConflictFor(before, original.id);
    const pairIssue = pairConflictFor(before, original.id);
    const afterName = afterPlace?.name ?? finalStop.placeId;
    let reason: string;
    if (placeChanged && timeChanged) {
      reason = `${stopIssue?.headline ?? pairIssue?.headline ?? 'Conflicted with the day'} — swapped to ${afterName} at ${formatTime12(finalStop.start)}, re-checked with the same date and holiday rules.`;
    } else if (placeChanged) {
      reason = `${stopIssue?.headline ?? 'Not available as planned'} — swapped to ${afterName}, re-checked with the same date and holiday rules.`;
    } else {
      reason = `${stopIssue?.headline ?? pairIssue?.headline ?? 'Conflicted with the day'} — moved from ${formatTime12(original.start)} to ${formatTime12(finalStop.start)}, re-checked with the same date and holiday rules.`;
    }

    changes.push({
      stopId: original.id,
      kind: placeChanged && timeChanged ? 'place+time' : placeChanged ? 'place' : 'time',
      before: { placeId: original.placeId, start: original.start },
      after: { placeId: finalStop.placeId, start: finalStop.start },
      reason,
    });
  }

  // ---- Unresolved conflicts (honest) ----
  const unresolved: FixMyDayUnresolved[] = after.conflicts.map((conflict) => {
    if (conflict.kind === 'stop') {
      const stop = afterStops.find((item) => item.id === conflict.stopId);
      const place = placeMap[conflict.placeId];
      const suggestion =
        conflict.uncertain && stop && place
          ? suggestionForUncertain(conflict, place, stop, after)
          : undefined;
      const dayMove =
        !suggestion && conflict.issueType === 'closed' && stop && place
          ? (() => {
              const next = findNextOpenDay(place, date, stop.start, stop.durationMin, holidays);
              if (!next) return undefined;
              const when = formatDateLong(next.date);
              const at = next.start !== stop.start ? ` at ${formatTime12(next.start)}` : '';
              return {
                date: next.date,
                start: next.start,
                headline: `Keep ${place.name} — try ${when}${at}`,
              };
            })()
          : undefined;
      return {
        conflictId: conflict.id,
        kind: 'stop',
        stopId: conflict.stopId,
        placeId: conflict.placeId,
        headline: conflict.headline,
        reason: suggestion
          ? `${conflict.reason} Fix my day did not change this stop — unpublished details are never guessed (see the suggestion).`
          : `${conflict.reason} Fix my day could not change this stop${stop && isLocked(stop) ? ' because it is locked' : ' with a verified alternative on this date'}.`,
        dayMove,
        suggestion,
      };
    }
    const a = afterStops.find((item) => item.id === conflict.aStopId);
    const b = afterStops.find((item) => item.id === conflict.bStopId);
    const lockedHint =
      (a && isLocked(a)) || (b && isLocked(b))
        ? ' A locked stop is holding this time — unlock it or adjust the time yourself.'
        : ' No valid time shift fits on this date — adjust the times yourself.';
    return {
      conflictId: conflict.id,
      kind: conflict.kind,
      stopId: conflict.bStopId,
      placeId: conflict.bPlaceId,
      headline: conflict.headline,
      reason: `${conflict.reason}${lockedHint}`,
    };
  });

  const lockedKeptCount = lockedStops.filter((lockedStop) => {
    const finalStop = afterStops.find((stop) => stop.id === lockedStop.id);
    return finalStop && finalStop.placeId === lockedStop.placeId && finalStop.start === lockedStop.start;
  }).length;

  return {
    beforeStops,
    afterStops,
    changes,
    unresolved,
    before,
    after,
    keptPlaceCount,
    keptTimeCount,
    lockedTotal: lockedStops.length,
    lockedKeptCount,
    totalShiftMin,
    addedCostKrw,
  };
}
