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

export interface DayWindow {
  days: number[];
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
  /** Optional ISO date range (inclusive) when a window applies only to certain dates. */
  from?: string;
  to?: string;
}

export interface SeasonWindow {
  months: number[];
  opens: string;
  lastEntry: string;
  closes: string;
  label: string;
  /** Weekday-specific hours inside this season (e.g. Wednesday evening opening). */
  weekdayOverrides?: DayWindow[];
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
  /** True when the closure comes from a planned / announced notice that may change. */
  planned?: boolean;
}

export type PlaceDataGapType =
  | 'lunar-holiday-closure'
  | 'monthly-closure-notice'
  | 'seasonal-feature-notice'
  | 'calendar-not-published';

export interface PlaceDataGap {
  type: PlaceDataGapType;
  message: string;
  /** Short headline shown in the data notes list (a sensible default exists per type). */
  headline?: string;
  /** For calendar-not-published: last date the official calendar currently covers. */
  publishedThrough?: string;
  /**
   * For monthly-closure-notice: the weekday (0 = Sunday … 6 = Saturday) on which
   * the monthly closure can fall. On that weekday the stop can only be marked
   * "Check first" — the app never guesses the date.
   */
  closureWeekday?: number;
  /**
   * For seasonal-feature-notice: months (1–12) in which the official page says the
   * feature runs. Used only to word the "Check first" note — never to guess dates.
   */
  featureMonths?: number[];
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

export type PlaceSetting = 'indoor' | 'outdoor' | 'mixed';

export interface Place {
  id: string;
  name: string;
  koreanName: string;
  category: PlaceCategory;
  area: string;
  /** Indoor / outdoor / mixed — used to explain what kind of stop it is (e.g. indoor backup). */
  setting: PlaceSetting;
  summary: string;
  /** Adult foreign-visitor admission in KRW; 0 = free; null = varies / not listed. */
  admissionKrw: number | null;
  admissionNote: string;
  hours: OperatingHours;
  /** 0 = Sunday ... 6 = Saturday */
  closedWeekdays: number[];
  closedRule: ClosedRule;
  specialClosures: SpecialClosure[];
  /** Facts the official page does not publish yet (shown as a data note, never guessed). */
  dataGaps?: PlaceDataGap[];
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
  /** Text query for a plain map-search link ("Open map ↗") — no map SDK, no API key. */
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
  | 'RESTRICTED_OVERRUN'
  /** Unpublished calendar date — the projected schedule says the visit may work (Check first, never Looks good). */
  | 'HOURS_NOT_PUBLISHED'
  /** Unpublished calendar date — the projected schedule says the visit may be too late (Possible late arrival, never Can't visit). */
  | 'HOURS_NOT_PUBLISHED_LATE'
  /** Monthly closure day posted one month at a time — this weekday can only be Check first. */
  | 'MONTHLY_CLOSURE_NOT_CHECKED'
  /** Seasonal feature (e.g. the Rainbow Fountain) whose season dates are not announced yet — Check first. */
  | 'SEASONAL_FEATURE_NOT_CHECKED';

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
  /**
   * True when the "Check first" verdict comes from unpublished or notice-based data
   * (calendar not published, monthly closure notice, seasonal feature notice) rather
   * than a confirmed rule. Fix my day never auto-changes an uncertain stop — it only
   * offers a suggestion.
   */
  uncertain?: boolean;
}

export interface ItineraryStop {
  id: string;
  placeId: string;
  /** Arrival time in Seoul local time, "HH:MM" (24h). */
  start: string;
  durationMin: number;
  /** Fix my day must not change this stop's place. */
  lockPlace?: boolean;
  /** Fix my day must not change this stop's date or arrival time (e.g. a booked tour). */
  lockTime?: boolean;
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

/** Broad issue categories shared by the UI summaries and the 55-itinerary evaluation. */
export type IssueType = 'closed' | 'hours' | 'window' | 'overlap' | 'transfer' | 'backup' | 'data-gap';

export interface StopConflict {
  id: string; // `stop:${stopId}`
  kind: 'stop';
  issueType: 'closed' | 'hours' | 'window' | 'data-gap';
  stopId: string;
  placeId: string;
  verdict: 'CAUTION' | 'CLOSED';
  headline: string;
  reason: string;
  /** Unpublished / notice-based "Check first" — never auto-mutated by Fix my day. */
  uncertain?: boolean;
}

export interface OverlapConflict {
  id: string; // `overlap:${aStopId}:${bStopId}`
  kind: 'overlap';
  aStopId: string;
  bStopId: string;
  aPlaceId: string;
  bPlaceId: string;
  overlapMin: number;
  aEnd: string;
  bStart: string;
  headline: string;
  reason: string;
}

export interface TransferConflict {
  id: string; // `transfer:${aStopId}:${bStopId}`
  kind: 'transfer';
  aStopId: string;
  bStopId: string;
  aPlaceId: string;
  bPlaceId: string;
  gapMin: number;
  requiredMin: number;
  shortfallMin: number;
  rangeLabel: string;
  estimated: true;
  /** Provenance of the buffer (verified pair lookup, pair override or zone fallback). */
  transferSource: string;
  headline: string;
  reason: string;
}

export type ItineraryConflict = StopConflict | OverlapConflict | TransferConflict;

export type TransferSourceKind =
  | 'verified-pair'
  | 'pair-override'
  | 'zone-fallback'
  | 'same-zone-fallback'
  | 'unknown-fallback'
  | 'same-place';

export interface TransferEstimate {
  /** Conservative minimum buffer (minutes) the schedule must leave between the two places. */
  minutes: number;
  /** Human-readable estimated range, e.g. "25–35 min". */
  rangeLabel: string;
  estimated: true;
  basis: string;
  /** Provenance: verified high-risk lookup table or a planning-zone fallback. */
  transferSource: TransferSourceKind;
  /** Short human-readable provenance note (source, date and measured minutes). */
  transferSourceNote: string;
}

export type DataWarningCode =
  | 'HOLIDAY_DATA_UNAVAILABLE'
  | 'PLANNED_CLOSURE_NOTICE'
  | 'UNPUBLISHED_LUNAR_CLOSURE'
  | 'MONTHLY_CLOSURE_NOTICE'
  | 'SEASONAL_FEATURE_NOTICE'
  | 'CALENDAR_NOT_PUBLISHED';

export interface DataWarning {
  id: string;
  code: DataWarningCode;
  stopId?: string;
  placeId?: string;
  headline: string;
  message: string;
}

export interface ItineraryCheckOptions {
  /** Set false during Fix my day search to skip Smart Swap suggestions. */
  includeRecommendations?: boolean;
  /** Set false to skip itinerary-level data warnings during search. */
  includeDataWarnings?: boolean;
}

export interface ItineraryCheckResult {
  date: string;
  results: StopResult[];
  counts: ItineraryCounts;
  failedBackups: BackupFailure[];
  overlaps: OverlapConflict[];
  transferConflicts: TransferConflict[];
  dataWarnings: DataWarning[];
  /** Stop-level conflicts + overlaps + transfer shortfalls (everything a schedule must fix). */
  conflicts: ItineraryConflict[];
  /** Set of issue categories present in this itinerary (used by the evaluation). */
  issueTypes: IssueType[];
}
