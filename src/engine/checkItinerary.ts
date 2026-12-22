/**
 * Whole-itinerary check: evaluates every stop in time order, collects counts,
 * and flags "the backup plan fails too" moments.
 */

import type {
  BackupFailure,
  ItineraryCheckResult,
  ItineraryStop,
  Place,
  StopResult,
  SwapRecommendation,
} from './types';
import { checkStop } from './checkPlace';
import { suggestSwaps } from './suggestSwaps';
import { toMinutes } from './time';
import { PLACE_MAP } from '../data/places';

export const BACKUP_FAILURE_MESSAGE =
  'A backup plan can fail for the same reason as the original plan.';
export const RECHECK_MESSAGE =
  'Every recommendation needs to be checked again in the context of the entire day.';

const EMPTY_RECOMMENDATION: SwapRecommendation = { suggestions: [], rejected: [] };

export function checkItinerary(
  stops: ItineraryStop[],
  date: string,
  holidays: Set<string>,
  placeMap: Record<string, Place> = PLACE_MAP,
): ItineraryCheckResult {
  const ordered = [...stops].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  const results: StopResult[] = ordered.map((stop) => {
    const place = placeMap[stop.placeId];
    if (!place) {
      throw new Error(`Unknown place id: ${stop.placeId}`);
    }
    const check = checkStop(place, date, stop.start, stop.durationMin, holidays);
    const recommendation =
      check.verdict === 'GO'
        ? EMPTY_RECOMMENDATION
        : suggestSwaps(place, stop, date, holidays, placeMap);

    let backupFailure: BackupFailure | undefined;
    if (check.verdict !== 'GO') {
      const shifted = recommendation.rejected.find(
        (item) => item.check.code === 'CLOSED_SHIFTED_HOLIDAY',
      );
      if (shifted) {
        backupFailure = {
          rejectedPlaceId: shifted.place.id,
          rejectedName: shifted.place.name,
          rejectedReason: shifted.check.reason,
          holidayDate: shifted.check.shiftedFrom ?? '',
          message: BACKUP_FAILURE_MESSAGE,
        };
      }
    }

    return { stop, place, check, recommendation, backupFailure };
  });

  const counts = { go: 0, caution: 0, closed: 0 };
  for (const result of results) {
    if (result.check.verdict === 'GO') counts.go += 1;
    else if (result.check.verdict === 'CAUTION') counts.caution += 1;
    else counts.closed += 1;
  }

  const failedBackups = results
    .map((result) => result.backupFailure)
    .filter((item): item is BackupFailure => Boolean(item));

  return { date, results, counts, failedBackups };
}
