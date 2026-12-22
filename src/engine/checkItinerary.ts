/**
 * Whole-itinerary check:
 *  - every stop is checked against the place rules (checkStop),
 *  - consecutive visits are checked for time overlap and for a conservative
 *    estimated transfer buffer (P0-01),
 *  - alternatives are re-validated without re-offering places already in the
 *    day (P1-01),
 *  - "the backup plan fails too" moments are flagged,
 *  - data gaps / planned-notice certainty are surfaced honestly.
 */

import type {
  BackupFailure,
  DataWarning,
  ItineraryCheckOptions,
  ItineraryCheckResult,
  ItineraryConflict,
  ItineraryStop,
  IssueType,
  OverlapConflict,
  Place,
  StopConflict,
  StopResult,
  SwapRecommendation,
  TransferConflict,
} from './types';
import { checkStop, issueTypeForCode } from './checkPlace';
import { suggestSwaps } from './suggestSwaps';
import { formatTime12, fromMinutes, toMinutes } from './time';
import { PLACE_MAP } from '../data/places';
import { getTransferEstimate } from '../data/transferTimes';
import { getOfficialHoliday, isHolidayDataCovered, lunarHolidayDates } from '../data/holidays2027';

export const BACKUP_FAILURE_MESSAGE =
  'A backup plan can fail for the same reason as the original plan.';
export const RECHECK_MESSAGE =
  'Every recommendation needs to be checked again in the context of the entire day.';

const EMPTY_RECOMMENDATION: SwapRecommendation = { suggestions: [], rejected: [] };

const ISSUE_ORDER: IssueType[] = [
  'closed',
  'hours',
  'window',
  'overlap',
  'transfer',
  'backup',
  'data-gap',
];

function plural(minutes: number, unit: string): string {
  return `${minutes} ${unit}${minutes === 1 ? '' : 's'}`;
}

export function checkItinerary(
  stops: ItineraryStop[],
  date: string,
  holidays: Set<string>,
  placeMap: Record<string, Place> = PLACE_MAP,
  options: ItineraryCheckOptions = {},
): ItineraryCheckResult {
  const includeRecommendations = options.includeRecommendations !== false;
  const includeDataWarnings = options.includeDataWarnings !== false;

  const ordered = [...stops].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const usedPlaceIds = ordered.map((stop) => stop.placeId);

  const results: StopResult[] = ordered.map((stop) => {
    const place = placeMap[stop.placeId];
    if (!place) {
      throw new Error(`Unknown place id: ${stop.placeId}`);
    }
    const check = checkStop(place, date, stop.start, stop.durationMin, holidays);
    const recommendation =
      check.verdict === 'GO' || !includeRecommendations
        ? EMPTY_RECOMMENDATION
        : suggestSwaps(place, stop, date, holidays, placeMap, usedPlaceIds);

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

  // ---- P0-01: stop-level conflicts ----
  const stopConflicts: StopConflict[] = [];
  for (const result of results) {
    if (result.check.verdict === 'GO') continue;
    const issueType = issueTypeForCode(result.check.code) ?? 'closed';
    stopConflicts.push({
      id: `stop:${result.stop.id}`,
      kind: 'stop',
      issueType,
      stopId: result.stop.id,
      placeId: result.place.id,
      verdict: result.check.verdict === 'CAUTION' ? 'CAUTION' : 'CLOSED',
      headline: result.check.headline,
      reason: result.check.reason,
      uncertain: result.check.uncertain,
    });
  }

  // ---- P0-01: overlap between any two visits ----
  const overlaps: OverlapConflict[] = [];
  for (let i = 0; i < results.length; i += 1) {
    const a = results[i];
    const aStart = toMinutes(a.stop.start);
    const aEnd = aStart + a.stop.durationMin;
    for (let j = i + 1; j < results.length; j += 1) {
      const b = results[j];
      const bStart = toMinutes(b.stop.start);
      if (bStart >= aEnd) break;
      const overlapMin = aEnd - bStart;
      overlaps.push({
        id: `overlap:${a.stop.id}:${b.stop.id}`,
        kind: 'overlap',
        aStopId: a.stop.id,
        bStopId: b.stop.id,
        aPlaceId: a.place.id,
        bPlaceId: b.place.id,
        overlapMin,
        aEnd: fromMinutes(aEnd),
        bStart: b.stop.start,
        headline: `Your visits overlap by ${plural(overlapMin, 'minute')}.`,
        reason: `You're still at ${a.place.name} (until ${formatTime12(fromMinutes(aEnd))}) when your ${b.place.name} visit begins at ${formatTime12(b.stop.start)}. You cannot be in two places at once.`,
      });
    }
  }

  // ---- P0-01: conservative estimated transfer buffer between consecutive stops ----
  const transferConflicts: TransferConflict[] = [];
  for (let i = 0; i < results.length - 1; i += 1) {
    const a = results[i];
    const b = results[i + 1];
    const aEnd = toMinutes(a.stop.start) + a.stop.durationMin;
    const bStart = toMinutes(b.stop.start);
    if (bStart < aEnd) continue; // already reported as an overlap
    if (a.place.id === b.place.id) continue;
    const estimate = getTransferEstimate(a.place.id, b.place.id);
    const gapMin = bStart - aEnd;
    if (gapMin < estimate.minutes) {
      const shortfallMin = estimate.minutes - gapMin;
      transferConflicts.push({
        id: `transfer:${a.stop.id}:${b.stop.id}`,
        kind: 'transfer',
        aStopId: a.stop.id,
        bStopId: b.stop.id,
        aPlaceId: a.place.id,
        bPlaceId: b.place.id,
        gapMin,
        requiredMin: estimate.minutes,
        shortfallMin,
        rangeLabel: estimate.rangeLabel,
        estimated: true,
        transferSource: estimate.transferSource,
        headline: `Only ${gapMin} min to get from ${a.place.name} to ${b.place.name}`,
        reason: `Estimated transfer time · ${estimate.rangeLabel}. Your gap is ${plural(gapMin, 'minute')} — short by ${plural(shortfallMin, 'minute')}. ${estimate.basis}`,
      });
    }
  }

  // ---- Data warnings (honest coverage / planned-notice certainty) ----
  const dataWarnings: DataWarning[] = [];
  if (includeDataWarnings) {
    if (!isHolidayDataCovered(date)) {
      dataWarnings.push({
        id: `data:holiday-year:${date}`,
        code: 'HOLIDAY_DATA_UNAVAILABLE',
        headline: 'Official holiday data is loaded for 2027 only',
        message: `No official Korean public-holiday dataset is loaded for ${date.slice(0, 4)}. Public-holiday closure shifts and holiday-hours exceptions cannot be checked for this date — verify on the official source.`,
      });
    }

    const lunarDates = new Set(lunarHolidayDates());
    for (const result of results) {
      const place = result.place;
      if (result.check.code === 'CLOSED_SPECIAL') {
        const special = place.specialClosures.find(
          (item) => date >= item.from && date <= item.to && item.planned,
        );
        if (special) {
          dataWarnings.push({
            id: `data:planned:${result.stop.id}`,
            code: 'PLANNED_CLOSURE_NOTICE',
            stopId: result.stop.id,
            placeId: place.id,
            headline: 'This closure comes from a planned notice',
            message: `${place.name}: ${special.headline}. ${special.note}`,
          });
        }
      }
      for (const gap of place.dataGaps ?? []) {
        if (gap.type === 'lunar-holiday-closure') {
          const official = getOfficialHoliday(date);
          if (lunarDates.has(date) && official?.lunar) {
            dataWarnings.push({
              id: `data:lunar:${result.stop.id}`,
              code: 'UNPUBLISHED_LUNAR_CLOSURE',
              stopId: result.stop.id,
              placeId: place.id,
              headline: gap.headline ?? '2027 lunar-holiday closure is not published yet',
              message: `${place.name}: ${gap.message}`.trim(),
            });
          }
        } else if (gap.type === 'monthly-closure-notice') {
          dataWarnings.push({
            id: `data:monthly:${result.stop.id}`,
            code: 'MONTHLY_CLOSURE_NOTICE',
            stopId: result.stop.id,
            placeId: place.id,
            headline: gap.headline ?? 'Monthly closure day is posted one month at a time',
            message: `${place.name}: ${gap.message}`.trim(),
          });
        } else if (gap.type === 'seasonal-feature-notice') {
          dataWarnings.push({
            id: `data:seasonal:${result.stop.id}`,
            code: 'SEASONAL_FEATURE_NOTICE',
            stopId: result.stop.id,
            placeId: place.id,
            headline: gap.headline ?? 'Seasonal feature — check the dates before you go',
            message: `${place.name}: ${gap.message}`.trim(),
          });
        } else if (gap.type === 'calendar-not-published') {
          if (!gap.publishedThrough || date > gap.publishedThrough) {
            dataWarnings.push({
              id: `data:calendar:${result.stop.id}`,
              code: 'CALENDAR_NOT_PUBLISHED',
              stopId: result.stop.id,
              placeId: place.id,
              headline: gap.headline ?? 'Official hours calendar is not published for this date yet',
              message: `${place.name}: ${gap.message}`.trim(),
            });
          }
        }
      }
    }
  }

  const conflicts: ItineraryConflict[] = [...stopConflicts, ...overlaps, ...transferConflicts];

  const present = new Set<IssueType>();
  for (const conflict of stopConflicts) present.add(conflict.issueType);
  if (overlaps.length > 0) present.add('overlap');
  if (transferConflicts.length > 0) present.add('transfer');
  if (failedBackups.length > 0) present.add('backup');
  if (dataWarnings.length > 0) present.add('data-gap');
  const issueTypes = ISSUE_ORDER.filter((type) => present.has(type));

  return {
    date,
    results,
    counts,
    failedBackups,
    overlaps,
    transferConflicts,
    dataWarnings,
    conflicts,
    issueTypes,
  };
}
