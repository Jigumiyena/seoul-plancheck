/**
 * Core types for the Seoul PlanCheck deterministic rule engine.
 * Everything here is plain data — no network, no LLM, no external API.
 */

export type Verdict = 'GO' | 'CAUTION' | 'CLOSED';

export type BadgeKind = 'Changing soon' | 'Check before you go';

export type PlaceCategory =
  | 'palace'
  | 'heritage'
  | 'museum'
  | 'area'
  | 'cafe'
  | 'attraction'
  | 'transport';

export interface SeasonWindow {
  months: number[];
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
}

export interface DayWindow {
  days: number[];
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
}

export interface TimeWindow {
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
}

export interface OperatingHours {
  kind: 'seasonal' | 'fixed' | 'byWeekday' | 'weekdayWeekend' | 'window' | 'always';
  seasons?: SeasonWindow[];
  fixed?: TimeWindow;
  byWeekday?: DayWindow[];
  weekday?: TimeWindow;
  weekend?: TimeWindow;
  window?: { start: string; end: string };
  note?: string;
}

/**
 * How a place's regular weekly closure interacts with public holidays.
 * - strict:        closed on the regular weekday, even if it is a public holiday
 * - holidayOpen:   opens on the public holiday, no closure is moved afterwards
 * - holidayShift:  Korea Heritage Service palace rule. If a regular closure day
 *                  is a public holiday the site opens that day and the next
 *                  non-holiday becomes its regular closure day.
 */
export type ClosedRule = 'strict' | 'holidayOpen' | 'holidayShift';

export interface SpecialClosure {
  from: string;
  to: string;
  badge: BadgeKind;
  headline: string;
  note: string;
}

export interface FirstMondayClosure {
  months: number[];
  badge: BadgeKind;
  headline: string;
  note: string;
}

export interface TemporaryHours {
  from: string;
  to: string;
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
  note: string;
  badge: BadgeKind;
}

export interface Place {
  id: string;
  name: string;
  koreanName: string;
  category: PlaceCategory;
  area: string;
  summary: string;
  /** Adult foreign-visitor admission in KRW; 0 = free; null = varies / not listed. */
  admissionKrw: number | null;
  admissionNote: string;
  hours: OperatingHours;
  /** 0 = Sunday ... 6 = Saturday */
  closedWeekdays: number[];
  closedRule: ClosedRule;
  specialClosures: SpecialClosure[];
  firstMondayClosures?: FirstMondayClosure;
  temporaryHours?: TemporaryHours[];
  fineKrw?: number;
  sourceUrl: string;
  sourceLabel: string;
  extraSources?: { label: string; url: string }[];
  /** ISO date (Asia/Seoul) on which the official source was checked. */
  verifiedOn: string;
  /** ISO date after which the rule or temporary window no longer applies. */
  validUntil?: string;
  caveat: string;
  badge?: BadgeKind;
  /** Purpose tags used by Smart Swap to preserve the traveller's intention. */
  intentTags: string[];
  /** Curated alternatives, in preference order. Each is re-validated on the date. */
  alternatives: string[];
  suggestedMinutes: number;
  /** Text query for a plain NAVER Map search link — no map SDK, no API key. */
  mapQuery: string;
}

export interface EffectiveHours {
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
  note?: string;
  badge?: BadgeKind;
}

export type CheckCode =
  | 'OPEN'
  | 'OPEN_HOLIDAY_EXCEPTION'
  | 'CLOSED_WEEKDAY'
  | 'CLOSED_SHIFTED_HOLIDAY'
  | 'CLOSED_SPECIAL'
  | 'CLOSED_FIRST_MONDAY'
  | 'TOO_EARLY'
  | 'TOO_LATE_FOR_LAST_ENTRY'
  | 'CLOSES_SOON'
  | 'RESTRICTED_OUTSIDE_WINDOW'
  | 'RESTRICTED_OVERRUN';

export interface StopCheck {
  placeId: string;
  date: string;
  weekday: number;
  start: string;
  durationMin: number;
  verdict: Verdict;
  code: CheckCode;
  headline: string;
  reason: string;
  details: string[];
  effectiveHours: EffectiveHours | null;
  window?: { start: string; end: string };
  badge?: BadgeKind;
  isHoliday: boolean;
  shiftedFrom?: string;
  fineKrw?: number;
}

export interface ItineraryStop {
  id: string;
  placeId: string;
  /** Arrival time in Seoul local time, "HH:MM" (24h). */
  start: string;
  durationMin: number;
}

export interface SwapSuggestion {
  kind: 'place' | 'time' | 'day';
  placeId?: string;
  newStart?: string;
  newDate?: string;
  headline: string;
  reason: string;
  check?: StopCheck;
}

export interface RejectedAlternative {
  place: Place;
  check: StopCheck;
}

export interface NextOpenDay {
  date: string;
  start: string;
  check: StopCheck;
}

export interface SwapRecommendation {
  suggestions: SwapSuggestion[];
  rejected: RejectedAlternative[];
  nextOpenDay?: NextOpenDay;
}

export interface BackupFailure {
  rejectedPlaceId: string;
  rejectedName: string;
  rejectedReason: string;
  holidayDate: string;
  message: string;
}

export interface StopResult {
  stop: ItineraryStop;
  place: Place;
  check: StopCheck;
  recommendation: SwapRecommendation;
  backupFailure?: BackupFailure;
}

export interface ItineraryCounts {
  go: number;
  caution: number;
  closed: number;
}

export interface ItineraryCheckResult {
  date: string;
  results: StopResult[];
  counts: ItineraryCounts;
  failedBackups: BackupFailure[];
}
