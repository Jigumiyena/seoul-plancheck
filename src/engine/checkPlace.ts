/**
 * checkStop — the deterministic "can I do this stop on this date at this time?"
 * rule engine. No randomness, no network, no LLM.
 */

import type {
  BadgeKind,
  CheckCode,
  EffectiveHours,
  Place,
  PlaceDataGap,
  StopCheck,
  Verdict,
} from './types';
import {
  addDays,
  formatDateLong,
  formatTime12,
  fromMinutes,
  parseDateParts,
  toMinutes,
  weekdayName,
  weekdayOf,
} from './time';

export interface ClosureEvaluation {
  closed: boolean;
  code: CheckCode | null;
  headline: string;
  reason: string;
  details: string[];
  isHoliday: boolean;
  shiftedFrom?: string;
  badge?: BadgeKind;
  effectiveHours: EffectiveHours | null;
}

export function isFirstMondayOfMonth(date: string, months: number[]): boolean {
  const { m, d } = parseDateParts(date);
  return months.includes(m) && weekdayOf(date) === 1 && d <= 7;
}

/**
 * Resolve the operating hours that apply on `date`.
 * Temporary extensions (e.g. Namsangol until Dec 31, 2026) win over seasonal rules.
 */
export function getEffectiveHours(
  place: Place,
  date: string,
  isHoliday: boolean,
): EffectiveHours | null {
  const temporary = place.temporaryHours?.find((t) => date >= t.from && date <= t.to);
  if (temporary) {
    return {
      opens: temporary.opens,
      lastEntry: temporary.lastEntry,
      closes: temporary.closes,
      label: temporary.label,
      note: temporary.note,
      badge: temporary.badge,
    };
  }

  const hours = place.hours;
  if (hours.kind === 'always' || hours.kind === 'window') {
    return null;
  }
  if (hours.kind === 'seasonal' && hours.seasons) {
    const { m } = parseDateParts(date);
    const season = hours.seasons.find((s) => s.months.includes(m));
    if (!season) return null;
    const wd = weekdayOf(date);
    const override = season.weekdayOverrides?.find(
      (w) => w.days.includes(wd) && (!w.from || date >= w.from) && (!w.to || date <= w.to),
    );
    const window = override ?? season;
    return {
      opens: window.opens,
      lastEntry: window.lastEntry,
      closes: window.closes,
      label: window.label,
      note: hours.note,
    };
  }
  if (hours.kind === 'fixed' && hours.fixed) {
    return { ...hours.fixed, note: hours.note };
  }
  if (hours.kind === 'byWeekday' && hours.byWeekday) {
    const wd = weekdayOf(date);
    const window = hours.byWeekday.find(
      (w) => w.days.includes(wd) && (!w.from || date >= w.from) && (!w.to || date <= w.to),
    );
    if (!window) return null;
    return {
      opens: window.opens,
      lastEntry: window.lastEntry,
      closes: window.closes,
      label: window.label,
      note: hours.note,
    };
  }
  if (hours.kind === 'weekdayWeekend') {
    const wd = weekdayOf(date);
    const isWeekendLike = wd === 0 || wd === 6 || isHoliday;
    const window = isWeekendLike ? hours.weekend : hours.weekday;
    if (!window) return null;
    return {
      opens: window.opens,
      lastEntry: window.lastEntry,
      closes: window.closes,
      label: window.label,
      note: hours.note,
    };
  }
  return null;
}

/**
 * Evaluate special closures, regular weekly closures and the Korea Heritage
 * Service holiday-shift rule for one date.
 */
export function getClosureStatus(
  place: Place,
  date: string,
  holidays: Set<string>,
): ClosureEvaluation {
  const isHoliday = holidays.has(date);
  const wd = weekdayOf(date);

  // 1. Special notice (planned renovation, New Year's Day, ...)
  for (const special of place.specialClosures) {
    if (date >= special.from && date <= special.to) {
      return {
        closed: true,
        code: 'CLOSED_SPECIAL',
        headline: special.headline,
        reason: special.note,
        details: [`Special closure ${special.from} → ${special.to} (Asia/Seoul).`],
        isHoliday,
        badge: special.badge,
        effectiveHours: null,
      };
    }
  }

  // 2. Recurring gallery closure (e.g. first Monday of Mar / Jun / Sep / Dec)
  if (place.firstMondayClosures && isFirstMondayOfMonth(date, place.firstMondayClosures.months)) {
    return {
      closed: true,
      code: 'CLOSED_FIRST_MONDAY',
      headline: place.firstMondayClosures.headline,
      reason: place.firstMondayClosures.note,
      details: [`Applies on the first Monday of ${place.firstMondayClosures.months.map((m) => `month ${m}`).join(', ')}.`],
      isHoliday,
      badge: place.firstMondayClosures.badge,
      effectiveHours: null,
    };
  }

  // 3. Regular weekly closure
  if (place.closedWeekdays.includes(wd)) {
    if (isHoliday && place.closedRule !== 'strict') {
      const extra =
        place.closedRule === 'holidayShift'
          ? ` The next non-holiday becomes this place's closure day.`
          : '';
      return {
        closed: false,
        code: 'OPEN_HOLIDAY_EXCEPTION',
        headline: `Open on ${weekdayName(wd)} because it's a public holiday`,
        reason: `${weekdayName(wd)} is normally a closure day, but it opens when it falls on a public holiday or substitute holiday.${extra}`,
        details: [`${formatDateLong(date)} is a simulated public holiday.`],
        isHoliday,
        effectiveHours: null,
      };
    }
    const ruleNote =
      place.closedRule === 'holidayShift'
        ? 'If that day falls on a public holiday it opens and the next non-holiday becomes the closure day.'
        : place.closedRule === 'holidayOpen'
          ? 'It opens on Mondays that are public holidays (including temporary and substitute holidays).'
          : '';
    return {
      closed: true,
      code: 'CLOSED_WEEKDAY',
      headline: `Closed on ${weekdayName(wd)}s`,
      reason: `${place.name} is regularly closed on ${weekdayName(wd)}s. ${ruleNote}`.trim(),
      details: [`${formatDateLong(date)} is a ${weekdayName(wd)}.`],
      isHoliday,
      effectiveHours: null,
    };
  }

  // 4. Shifted closure (Korea Heritage Service rule)
  if (place.closedRule === 'holidayShift') {
    for (let i = 1; i <= 7; i += 1) {
      const candidate = addDays(date, -i);
      if (!holidays.has(candidate)) continue;
      if (!place.closedWeekdays.includes(weekdayOf(candidate))) continue;
      let nextNonHoliday = addDays(candidate, 1);
      let guard = 0;
      while (holidays.has(nextNonHoliday) && guard < 30) {
        nextNonHoliday = addDays(nextNonHoliday, 1);
        guard += 1;
      }
      if (nextNonHoliday === date) {
        return {
          closed: true,
          code: 'CLOSED_SHIFTED_HOLIDAY',
          headline: `${weekdayName(weekdayOf(candidate))}'s closure moved to ${weekdayName(wd)}`,
          reason: `${formatDateLong(candidate)} was a public holiday, so ${place.name} opened that day instead. Its regular ${weekdayName(weekdayOf(candidate))} closure moved to the next non-holiday — ${formatDateLong(date)}.`,
          details: [
            `Holiday: ${formatDateLong(candidate)}`,
            `Shifted closure: ${formatDateLong(date)}`,
          ],
          isHoliday,
          shiftedFrom: candidate,
          effectiveHours: null,
        };
      }
    }
  }

  return {
    closed: false,
    code: null,
    headline: 'Open',
    reason: '',
    details: [],
    isHoliday,
    effectiveHours: null,
  };
}

/**
 * The confirmed-rule evaluation: closures, holiday shift rule, visitor window and
 * the published (or latest-published-pattern) opening hours. Does not yet apply
 * the "unpublished / notice-based" cautious downgrades done in checkStop().
 */
function evaluatePublishedRules(
  place: Place,
  date: string,
  start: string,
  durationMin: number,
  holidays: Set<string>,
): StopCheck {
  const wd = weekdayOf(date);
  const closure = getClosureStatus(place, date, holidays);
  const base = {
    placeId: place.id,
    date,
    weekday: wd,
    start,
    durationMin,
    isHoliday: closure.isHoliday,
  };

  if (closure.closed) {
    return {
      ...base,
      verdict: 'CLOSED',
      code: closure.code ?? 'CLOSED_WEEKDAY',
      headline: closure.headline,
      reason: closure.reason,
      details: closure.details,
      effectiveHours: null,
      badge: closure.badge ?? place.badge,
      shiftedFrom: closure.shiftedFrom,
    };
  }

  const details: string[] = [];
  if (closure.code === 'OPEN_HOLIDAY_EXCEPTION') {
    details.push(closure.reason);
  }

  // Restricted visitor window (Bukchon Red Zone)
  if (place.hours.kind === 'window' && place.hours.window) {
    const window = place.hours.window;
    const startM = toMinutes(start);
    const endM = startM + durationMin;
    const windowStartM = toMinutes(window.start);
    const windowEndM = toMinutes(window.end);
    const windowLabel = `${formatTime12(window.start)}–${formatTime12(window.end)}`;
    const fineText = place.fineKrw ? ` Fine: up to ₩${place.fineKrw.toLocaleString('en-US')}.` : '';
    details.push(`Visitor window: ${windowLabel} daily (Asia/Seoul).`);
    if (place.hours.note) details.push(place.hours.note);

    if (startM < windowStartM || startM >= windowEndM) {
      return {
        ...base,
        verdict: 'CLOSED',
        code: 'RESTRICTED_OUTSIDE_WINDOW',
        headline: `Outside the ${windowLabel} visitor window`,
        reason: `Tourist visits to the Red Zone are only allowed ${windowLabel}. Arriving at ${formatTime12(start)} is outside the visitor window.${fineText}`,
        details: [`Plan to arrive between ${formatTime12(window.start)} and ${formatTime12(window.end)}.`, ...details],
        effectiveHours: null,
        window,
        badge: place.badge,
        fineKrw: place.fineKrw,
      };
    }
    if (endM > windowEndM) {
      const overrun = endM - windowEndM;
      return {
        ...base,
        verdict: 'CAUTION',
        code: 'RESTRICTED_OVERRUN',
        headline: `Your visit would run ${overrun} min past the ${formatTime12(window.end)} cutoff`,
        reason: `Starting at ${formatTime12(start)} for ${durationMin} min keeps you in the Red Zone until ${formatTime12(fromMinutes(endM))} — tourist visits stop at ${formatTime12(window.end)}. You need to start by ${formatTime12(fromMinutes(Math.max(0, windowEndM - durationMin)))}.${fineText}`,
        details,
        effectiveHours: null,
        window,
        badge: place.badge,
        fineKrw: place.fineKrw,
      };
    }
    return {
      ...base,
      verdict: 'GO',
      code: 'OPEN',
      headline: 'Looks good',
      reason: `${formatTime12(start)}–${formatTime12(fromMinutes(endM))} is inside the ${windowLabel} visitor window for the Red Zone.`,
      details,
      effectiveHours: null,
      window,
      badge: place.badge,
    };
  }

  // Normal opening hours
  let effectiveHours = closure.effectiveHours ?? getEffectiveHours(place, date, closure.isHoliday);
  // P1-01: on a public-holiday exception day the published window label can read
  // "Tuesday–Sunday" — misleading on a Monday holiday. Use neutral wording instead.
  if (effectiveHours && closure.code === 'OPEN_HOLIDAY_EXCEPTION') {
    effectiveHours = { ...effectiveHours, label: 'Public-holiday exception — regular weekday hours' };
  }
  if (!effectiveHours) {
    return {
      ...base,
      verdict: 'GO',
      code: 'OPEN',
      headline: 'Looks good',
      reason: 'Open all day.',
      details,
      effectiveHours: null,
      badge: place.badge,
    };
  }

  const startM = toMinutes(start);
  const endM = startM + durationMin;
  const opensM = toMinutes(effectiveHours.opens);
  const lastEntryM = toMinutes(effectiveHours.lastEntry);
  const closesM = toMinutes(effectiveHours.closes);
  const hoursLine = `${effectiveHours.label}: ${formatTime12(effectiveHours.opens)}–${formatTime12(effectiveHours.closes)} · last entry ${formatTime12(effectiveHours.lastEntry)}.`;
  const lastEntryDiffers = effectiveHours.lastEntry !== effectiveHours.closes;

  details.push(hoursLine);
  if (effectiveHours.note) details.push(effectiveHours.note);
  const badge = effectiveHours.badge ?? place.badge;

  if (startM < opensM) {
    const earlyBy = opensM - startM;
    return {
      ...base,
      verdict: 'CAUTION',
      code: 'TOO_EARLY',
      headline: `Opens at ${formatTime12(effectiveHours.opens)} — you'd be ${earlyBy} min early`,
      reason: `You plan to arrive at ${formatTime12(start)}, before opening. Shift this stop to ${formatTime12(effectiveHours.opens)} (or later).`,
      details,
      effectiveHours,
      badge,
    };
  }

  if (startM > lastEntryM) {
    const lateBy = startM - lastEntryM;
    return {
      ...base,
      verdict: 'CLOSED',
      code: 'TOO_LATE_FOR_LAST_ENTRY',
      headline: `Too late for last entry (${formatTime12(effectiveHours.lastEntry)})`,
      reason:
        `Last entry is at ${formatTime12(effectiveHours.lastEntry)} — you'd arrive ${lateBy} min too late and can't go in.` +
        (lastEntryDiffers
          ? ` The gates stay open until ${formatTime12(effectiveHours.closes)}, but last entry is earlier.`
          : ` It closes at ${formatTime12(effectiveHours.closes)}.`),
      details,
      effectiveHours,
      badge,
    };
  }

  if (endM > closesM) {
    const minutesBeforeClose = closesM - startM;
    return {
      ...base,
      verdict: 'CAUTION',
      code: 'CLOSES_SOON',
      headline: `Closes at ${formatTime12(effectiveHours.closes)} — only ${minutesBeforeClose} min left`,
      reason: `You can still enter at ${formatTime12(start)}, but you'd have ${minutesBeforeClose} min before closing instead of the ${durationMin} min you planned. Start by ${formatTime12(fromMinutes(Math.max(opensM, closesM - durationMin)))} for a full visit.`,
      details,
      effectiveHours,
      badge,
    };
  }

  if (closure.code === 'OPEN_HOLIDAY_EXCEPTION') {
    return {
      ...base,
      verdict: 'GO',
      code: 'OPEN_HOLIDAY_EXCEPTION',
      headline: 'Looks good — holiday exception',
      reason: `Open today under the public-holiday exception. Regular weekday visiting hours apply. ${formatTime12(start)}–${formatTime12(fromMinutes(endM))} fits inside today's hours (${formatTime12(effectiveHours.opens)}–${formatTime12(effectiveHours.closes)}, last entry ${formatTime12(effectiveHours.lastEntry)}).`,
      details,
      effectiveHours,
      badge,
    };
  }

  return {
    ...base,
    verdict: 'GO',
    code: 'OPEN',
    headline: 'Looks good',
    reason: `${formatTime12(start)}–${formatTime12(fromMinutes(endM))} fits inside ${effectiveHours.label.toLowerCase()} hours (${formatTime12(effectiveHours.opens)}–${formatTime12(effectiveHours.closes)}).`,
    details,
    effectiveHours,
    badge,
  };
}

const UNCERTAIN_CODES: ReadonlySet<CheckCode> = new Set<CheckCode>([
  'HOURS_NOT_PUBLISHED',
  'HOURS_NOT_PUBLISHED_LATE',
  'MONTHLY_CLOSURE_NOT_CHECKED',
  'SEASONAL_FEATURE_NOT_CHECKED',
]);

/** True for "Check first" codes that come from unpublished / notice-based data. */
export function isUncertainCode(code: CheckCode): boolean {
  return UNCERTAIN_CODES.has(code);
}

/** Confirmed closures and restricted-window results are published facts — never softened by a notice. */
const CONFIRMED_CODES: ReadonlySet<CheckCode> = new Set<CheckCode>([
  'CLOSED_WEEKDAY',
  'CLOSED_SHIFTED_HOLIDAY',
  'CLOSED_SPECIAL',
  'CLOSED_FIRST_MONDAY',
  'RESTRICTED_OUTSIDE_WINDOW',
  'RESTRICTED_OVERRUN',
]);

/**
 * P0-01: a date whose official calendar is not published yet can never be a hard
 * "Looks good" or a hard "Can't visit". The projected schedule is only used to say
 * "Check first" (may work) or "Possible late arrival" (projected last entry passed).
 */
function calendarNotice(
  place: Place,
  date: string,
  start: string,
  durationMin: number,
  published: StopCheck,
  gap: PlaceDataGap,
): StopCheck {
  const h = published.effectiveHours;
  if (!h) return published;
  const details = [
    ...published.details,
    `Official calendar checked on ${place.verifiedOn} listed dates only through ${gap.publishedThrough}; later dates use the latest published pattern.`,
  ];
  const base = { ...published, details };
  const opensText = formatTime12(h.opens);
  const closesText = formatTime12(h.closes);
  const lastEntryText = formatTime12(h.lastEntry);

  if (published.code === 'TOO_LATE_FOR_LAST_ENTRY') {
    return {
      ...base,
      verdict: 'CAUTION',
      code: 'HOURS_NOT_PUBLISHED_LATE',
      uncertain: true,
      headline: `Possible late arrival — the projected last entry is ${lastEntryText}`,
      reason: `Hours for ${formatDateLong(date)} have not been published yet. Based on the latest available schedule (${h.label}: ${opensText}–${closesText}, last entry ${lastEntryText}), arriving at ${formatTime12(start)} may be too late. Confirm with the official calendar before booking.`,
    };
  }
  if (published.code === 'TOO_EARLY') {
    return {
      ...base,
      verdict: 'CAUTION',
      code: 'HOURS_NOT_PUBLISHED',
      uncertain: true,
      headline: `Check first — the projected opening time is ${opensText}`,
      reason: `Hours for ${formatDateLong(date)} have not been published yet. Based on the latest available schedule (${h.label}: ${opensText}–${closesText}), you would arrive before the projected opening time. Confirm with the official calendar before booking.`,
    };
  }
  if (published.code === 'CLOSES_SOON') {
    return {
      ...base,
      verdict: 'CAUTION',
      code: 'HOURS_NOT_PUBLISHED',
      uncertain: true,
      headline: `Check first — your visit may run past the projected closing time (${closesText})`,
      reason: `Hours for ${formatDateLong(date)} have not been published yet. Based on the latest available schedule (${h.label}: ${opensText}–${closesText}), a ${durationMin} min visit from ${formatTime12(start)} may run short. Confirm with the official calendar before booking.`,
    };
  }

  // Within the projected hours → Check first, never a hard "Looks good".
  return {
    ...base,
    verdict: 'CAUTION',
    code: 'HOURS_NOT_PUBLISHED',
    uncertain: true,
    headline: "Check first — hours for this date aren't published yet",
    reason: `Hours for ${formatDateLong(date)} have not been published yet. Based on the latest available schedule (${h.label}: ${opensText}–${closesText}, last entry ${lastEntryText}), this visit may work. Confirm with the official calendar before booking.`,
  };
}

/**
 * Apply "unpublished / notice-based" cautious downgrades (P0-01).
 *  - calendar-not-published (date past publishedThrough): Check first / Possible late arrival.
 *  - monthly-closure-notice (the closure weekday): Check first on that weekday.
 *  - seasonal-feature-notice: Check first — the park visit and the seasonal show are separated.
 */
function applyNoticeUncertainty(
  place: Place,
  date: string,
  start: string,
  durationMin: number,
  published: StopCheck,
): StopCheck {
  if (CONFIRMED_CODES.has(published.code)) return published;

  for (const gap of place.dataGaps ?? []) {
    if (gap.type === 'calendar-not-published' && gap.publishedThrough && date > gap.publishedThrough) {
      return calendarNotice(place, date, start, durationMin, published, gap);
    }
    if (gap.type === 'monthly-closure-notice' && published.verdict === 'GO') {
      const closureWeekday = gap.closureWeekday ?? 1;
      if (weekdayOf(date) === closureWeekday) {
        return {
          ...published,
          verdict: 'CAUTION',
          code: 'MONTHLY_CLOSURE_NOT_CHECKED',
          uncertain: true,
          headline: `Check first — ${place.name} closes one ${weekdayName(closureWeekday)} a month`,
          reason: `${place.name} closes one ${weekdayName(closureWeekday)} a month, and the date is posted only for the current month. ${formatDateLong(date)} might be the closed day — check the store's homepage before planning around it.`,
          details: [
            ...published.details,
            `Monthly closure day: posted one month at a time (not a fixed ${weekdayName(closureWeekday)}).`,
          ],
        };
      }
    }
    if (gap.type === 'seasonal-feature-notice' && published.verdict === 'GO') {
      const { m } = parseDateParts(date);
      const inSeason = gap.featureMonths ? gap.featureMonths.includes(m) : false;
      return {
        ...published,
        verdict: 'CAUTION',
        code: 'SEASONAL_FEATURE_NOT_CHECKED',
        uncertain: true,
        headline: inSeason
          ? "Check first — the 2027 Rainbow Fountain season isn't announced yet"
          : 'Check first — the Moonlight Rainbow Fountain runs April–October only',
        reason: inSeason
          ? `The park is open 24 hours year-round, but the Moonlight Rainbow Fountain runs seasonally (official park page: April–October) and the 2027 season dates and show times are not announced yet. Plan for the park; confirm the fountain schedule before you go.`
          : `The park is open 24 hours year-round, but the Moonlight Rainbow Fountain runs only in season (official park page: April–October; the 2026 season ran March 15–October 31). On ${formatDateLong(date)} the fountain is out of season — plan for the park, not the show.`,
        details: [
          ...published.details,
          'Park: open 24 hours year-round.',
          'Fountain season: April–October per the official park page; 2027 dates not announced.',
        ],
      };
    }
  }

  return published;
}

/**
 * Check one stop: place + calendar date (Asia/Seoul) + arrival time + planned duration.
 * Applies the confirmed rules first, then downgrades unpublished / notice-based dates
 * to "Check first" (never a hard Looks good, never a hard Can't visit).
 */
export function checkStop(
  place: Place,
  date: string,
  start: string,
  durationMin: number,
  holidays: Set<string>,
): StopCheck {
  const published = evaluatePublishedRules(place, date, start, durationMin, holidays);
  return applyNoticeUncertainty(place, date, start, durationMin, published);
}

export function verdictLabel(verdict: Verdict): string {
  switch (verdict) {
    case 'GO':
      return 'Looks good';
    case 'CAUTION':
      return 'Check first';
    case 'CLOSED':
      return "Can't visit";
  }
}

export function verdictSymbol(verdict: Verdict): string {
  switch (verdict) {
    case 'GO':
      return '✓';
    case 'CAUTION':
      return '!';
    case 'CLOSED':
      return '×';
  }
}

/** Map a non-GO StopCheck code to the broad issue category used by summaries and the evaluation. */
export function issueTypeForCode(code: CheckCode): 'closed' | 'hours' | 'window' | 'data-gap' | null {
  switch (code) {
    case 'RESTRICTED_OUTSIDE_WINDOW':
    case 'RESTRICTED_OVERRUN':
      return 'window';
    case 'TOO_LATE_FOR_LAST_ENTRY':
    case 'TOO_EARLY':
    case 'CLOSES_SOON':
      return 'hours';
    case 'CLOSED_WEEKDAY':
    case 'CLOSED_SHIFTED_HOLIDAY':
    case 'CLOSED_SPECIAL':
    case 'CLOSED_FIRST_MONDAY':
      return 'closed';
    case 'HOURS_NOT_PUBLISHED':
    case 'HOURS_NOT_PUBLISHED_LATE':
    case 'MONTHLY_CLOSURE_NOT_CHECKED':
    case 'SEASONAL_FEATURE_NOT_CHECKED':
      return 'data-gap';
    default:
      return null;
  }
}
