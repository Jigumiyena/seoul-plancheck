import type { ItineraryStop, Verdict } from './engine/types';

export interface FixSnapshot {
  date: string;
  start: string;
  placeId: string;
  verdict: Verdict;
  headline: string;
}

export interface FixChange {
  stopId: string;
  kind: 'place' | 'time' | 'place+time' | 'day';
  before: FixSnapshot;
  after: FixSnapshot;
  reason?: string;
}

export interface FixSummary {
  keptPlaceCount: number;
  keptTimeCount: number;
  lockedTotal: number;
  lockedKeptCount: number;
  totalShiftMin: number;
  addedCostKrw: number;
  unresolvedCount: number;
  stopCount: number;
}

export interface FixSuggestion {
  kind: 'time' | 'check-calendar' | 'check-notice';
  headline: string;
  detail: string;
  start?: string;
}

export interface FixUnresolved {
  conflictId: string;
  kind: 'stop' | 'overlap' | 'transfer';
  stopId?: string;
  headline: string;
  reason: string;
  dayMove?: { date: string; start: string; headline: string };
  suggestion?: FixSuggestion;
}

/** One user action (a single Smart Swap apply, a day move, or one Fix my day click). */
export interface FixRecord {
  id: string;
  label: string;
  changes: FixChange[];
  unresolved?: FixUnresolved[];
  summary?: FixSummary;
  undo: {
    stops: ItineraryStop[];
    date: string;
    simulatePrevHoliday: boolean;
  };
}

export type FixChangeStatus = 'resolved' | 'invalidated' | 'superseded' | 'removed';
