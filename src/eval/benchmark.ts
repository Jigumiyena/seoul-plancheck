/**
 * Evaluation benchmark — compares
 *   v1  single-place check (checkStop per stop: closure, hours, visitor window)
 *   v2  whole-day check (checkStop + overlap + estimated transfer buffer +
 *       backup-plan re-validation + data warnings)
 * against the 40 human-verified itineraries in src/data/evalItineraries.ts.
 *
 * All numbers shown in the app's Evaluation panel come from running this
 * function on the actual engine — nothing is hard-coded.
 */

import type { IssueType, ItineraryCheckResult } from '../engine/types';
import { checkItinerary, checkStop, issueTypeForCode } from '../engine';
import { nowInSeoul } from '../engine/time';
import { PLACE_MAP } from '../data/places';
import { buildHolidaySet } from '../data/holidays2027';
import {
  EVAL_ITINERARIES,
  EVAL_GROUP_LABELS,
  type EvalGroup,
  type EvalItinerary,
} from '../data/evalItineraries';

const ISSUE_ORDER: IssueType[] = ['closed', 'hours', 'window', 'overlap', 'transfer', 'backup', 'data-gap'];

export interface PredictedOutcome {
  verdict: 'valid' | 'invalid';
  issues: IssueType[];
}

export interface EvalCaseResult {
  id: string;
  group: EvalGroup;
  title: string;
  date: string;
  expected: { verdict: 'valid' | 'invalid'; issues: IssueType[]; note: string };
  v1: PredictedOutcome & { correct: boolean; missedIssues: IssueType[]; extraIssues: IssueType[] };
  v2: PredictedOutcome & { correct: boolean; missedIssues: IssueType[]; extraIssues: IssueType[] };
}

export interface MethodMetrics {
  verdictCorrect: number;
  verdictAccuracy: number; // 0–1
  /** Itineraries expected to have a conflict but predicted as valid (false negatives). */
  missedConflictCases: number;
  /** Expected conflict units the method did not flag. */
  missedIssueCount: number;
  expectedIssueCount: number;
  caughtIssueCount: number;
  /** Itineraries expected valid but predicted as invalid (false alarms). */
  falseAlarmCases: number;
  /** Predicted issue units that were not in the ground truth. */
  extraIssueCount: number;
}

export interface GroupMetrics {
  group: EvalGroup;
  label: string;
  count: number;
  v1Correct: number;
  v2Correct: number;
  v1MissedIssueCount: number;
  v2MissedIssueCount: number;
}

export interface EvaluationResult {
  total: number;
  evaluatedOn: string; // ISO date from EVAL_VERIFIED_ON is in the data file; here the run date (Asia/Seoul)
  v1: MethodMetrics;
  v2: MethodMetrics;
  byGroup: GroupMetrics[];
  cases: EvalCaseResult[];
  /** "We tested 40 Seoul itineraries. X problems were missed by single-place checks. Seoul PlanCheck caught Y of them." */
  headline: {
    missedByV1: number;
    caughtByV2: number;
    expectedIssues: number;
    v2Missed: number;
  };
}

function orderIssues(set: Set<IssueType>): IssueType[] {
  return ISSUE_ORDER.filter((type) => set.has(type));
}

/** v1 baseline: check each stop on its own (closure, hours, visitor window — no data-gap check). */
export function predictV1(itinerary: EvalItinerary): PredictedOutcome {
  const holidays = buildHolidaySet(itinerary.date);
  const issues = new Set<IssueType>();
  for (const stop of itinerary.stops) {
    const place = PLACE_MAP[stop.placeId];
    if (!place) continue;
    const check = checkStop(place, itinerary.date, stop.start, stop.durationMin, holidays);
    const type = issueTypeForCode(check.code);
    // The baseline does not check data gaps or unpublished-calendar notices (that is a
    // whole-day/data feature added by the current engine) — keep its definition stable.
    if (check.verdict !== 'GO' && type && type !== 'data-gap') issues.add(type);
  }
  return { verdict: issues.size === 0 ? 'valid' : 'invalid', issues: orderIssues(issues) };
}

/** v2 whole-day check. */
export function checkV2(itinerary: EvalItinerary): ItineraryCheckResult {
  const holidays = buildHolidaySet(itinerary.date);
  return checkItinerary(itinerary.stops, itinerary.date, holidays);
}

export function predictV2(itinerary: EvalItinerary): PredictedOutcome {
  const result = checkV2(itinerary);
  return { verdict: result.issueTypes.length === 0 ? 'valid' : 'invalid', issues: result.issueTypes };
}

function compare(
  expected: EvalItinerary['expected'],
  predicted: PredictedOutcome,
): PredictedOutcome & { correct: boolean; missedIssues: IssueType[]; extraIssues: IssueType[] } {
  const missedIssues = expected.issues.filter((issue) => !predicted.issues.includes(issue));
  const extraIssues = predicted.issues.filter((issue) => !expected.issues.includes(issue));
  const correct = expected.verdict === predicted.verdict && missedIssues.length === 0 && extraIssues.length === 0;
  return { ...predicted, correct, missedIssues, extraIssues };
}

function aggregate(cases: EvalCaseResult[], key: 'v1' | 'v2'): MethodMetrics {
  const total = cases.length;
  let verdictCorrect = 0;
  let missedConflictCases = 0;
  let missedIssueCount = 0;
  let expectedIssueCount = 0;
  let falseAlarmCases = 0;
  let extraIssueCount = 0;
  for (const item of cases) {
    const method = item[key];
    expectedIssueCount += item.expected.issues.length;
    missedIssueCount += method.missedIssues.length;
    extraIssueCount += method.extraIssues.length;
    if (method.verdict === item.expected.verdict) verdictCorrect += 1;
    if (item.expected.verdict === 'invalid' && method.verdict === 'valid') missedConflictCases += 1;
    if (item.expected.verdict === 'valid' && method.verdict === 'invalid') falseAlarmCases += 1;
  }
  return {
    verdictCorrect,
    verdictAccuracy: total === 0 ? 0 : verdictCorrect / total,
    missedConflictCases,
    missedIssueCount,
    expectedIssueCount,
    caughtIssueCount: expectedIssueCount - missedIssueCount,
    falseAlarmCases,
    extraIssueCount,
  };
}

export function runEvaluation(): EvaluationResult {
  const cases: EvalCaseResult[] = EVAL_ITINERARIES.map((itinerary) => ({
    id: itinerary.id,
    group: itinerary.group,
    title: itinerary.title,
    date: itinerary.date,
    expected: itinerary.expected,
    v1: compare(itinerary.expected, predictV1(itinerary)),
    v2: compare(itinerary.expected, predictV2(itinerary)),
  }));

  const v1 = aggregate(cases, 'v1');
  const v2 = aggregate(cases, 'v2');

  const groups = Object.keys(EVAL_GROUP_LABELS) as EvalGroup[];
  const byGroup: GroupMetrics[] = groups.map((group) => {
    const groupCases = cases.filter((item) => item.group === group);
    return {
      group,
      label: EVAL_GROUP_LABELS[group],
      count: groupCases.length,
      v1Correct: groupCases.filter((item) => item.v1.correct).length,
      v2Correct: groupCases.filter((item) => item.v2.correct).length,
      v1MissedIssueCount: groupCases.reduce((sum, item) => sum + item.v1.missedIssues.length, 0),
      v2MissedIssueCount: groupCases.reduce((sum, item) => sum + item.v2.missedIssues.length, 0),
    };
  });

  return {
    total: cases.length,
    evaluatedOn: nowInSeoul().date,
    v1,
    v2,
    byGroup,
    cases,
    headline: {
      missedByV1: v1.missedIssueCount,
      caughtByV2: v2.caughtIssueCount,
      expectedIssues: v2.expectedIssueCount,
      v2Missed: v2.missedIssueCount,
    },
  };
}
