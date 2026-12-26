import { useEffect, useMemo, useRef, useState } from 'react';
import type { ItineraryCheckResult, ItineraryStop, Place, SwapSuggestion } from './engine/types';
import { BACKUP_FAILURE_MESSAGE, RECHECK_MESSAGE, checkItinerary } from './engine/checkItinerary';
import { checkStop } from './engine/checkPlace';
import { fixMyDay } from './engine/fixMyDay';
import { buildShareUrl, parsePlanFromHash } from './engine/sharePlan';
import { toItineraryStops, parsePasteItinerary } from './engine/pasteItinerary';
import type { PasteParseResult } from './engine/pasteItinerary';
import {
  addDays,
  formatDateISO,
  formatDateLong,
  formatDateShort,
  formatMonthDayWithWeekday,
  fromMinutes,
  isValidDateString,
  toMinutes,
} from './engine/time';
import { getPlace, PLACES } from './data/places';
import {
  CONCIERGE_DEMO_DATE,
  CONCIERGE_DEMO_STOPS,
  DEMO_DATE,
  DEMO_STOPS,
  HOLIDAY_DEMO_DATE,
  HOLIDAY_DEMO_STOPS,
  SAMPLE_DATE,
  SAMPLE_STOPS,
} from './data/itinerary';
import { DEFAULT_CITY_ID } from './data/cities';
import type { CityId } from './data/cities';
import {
  HOLIDAYS_VERIFIED_ON,
  buildHolidaySet,
  getOfficialHoliday,
  isHolidayDataCovered,
} from './data/holidays2027';
import { Timeline } from './components/Timeline';
import { DayTrio } from './components/DayTrio';
import type { TrioCheckTone } from './components/DayTrio';
import { EvidenceCard } from './components/EvidenceCard';
import { BookingCard } from './components/BookingCard';
import { BeforeAfter } from './components/BeforeAfter';
import { PlacePicker } from './components/PlacePicker';
import { HowItWorks } from './components/HowItWorks';
import { EvaluationPanel } from './components/EvaluationPanel';
import { Composer } from './components/Composer';
import type { PresetKind } from './components/Composer';
import { ForHotels } from './components/ForHotels';
import { About } from './components/About';
import {
  applyTheme,
  nextTheme,
  readStoredTheme,
  resolveInitialTheme,
  storeTheme,
} from './theme';
import type { Theme } from './theme';
import type { FixChange, FixChangeStatus, FixRecord } from './uiTypes';
import './App.css';
import './v34.css';

const REPO_URL = 'https://github.com/Jigumiyena/seoul-plancheck';
const YOUTUBE_GUIDE_URL = 'https://www.youtube.com/watch?v=2NelyIpkc4c';

type DemoKind = 'sample' | 'tuesday' | 'holiday' | 'concierge' | 'custom' | 'shared';

function nextDefaultStart(stops: ItineraryStop[]): string {
  if (stops.length === 0) return '10:00';
  const ordered = [...stops].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const last = ordered[ordered.length - 1];
  const end = toMinutes(last.start) + last.durationMin + 30;
  if (end > 22 * 60) return '10:00';
  return fromMinutes(Math.ceil(end / 15) * 15);
}

function cloneStops(stops: ItineraryStop[]): ItineraryStop[] {
  return stops.map((stop) => ({ ...stop }));
}

function scrollToId(id: string) {
  try {
    const el = typeof document === 'undefined' ? null : document.getElementById(id);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch {
    // jsdom or reduced environments: navigation is optional
  }
}

function ThemeIcon({ theme }: { theme: Theme }) {
  return theme === 'dark' ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M20.5 14.4A8.3 8.3 0 0 1 9.6 3.5a8.4 8.4 0 1 0 10.9 10.9Z" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M13.2 2 4.8 13.1h5.5L9.6 22l9.6-11.9h-5.7L13.2 2Z" />
    </svg>
  );
}

function computeFixStatuses(
  records: FixRecord[],
  itinerary: ItineraryCheckResult,
): Record<string, FixChangeStatus> {
  const out: Record<string, FixChangeStatus> = {};
  const conflictStops = new Set<string>();
  for (const conflict of itinerary.conflicts) {
    if (conflict.kind === 'stop') conflictStops.add(conflict.stopId);
    else {
      conflictStops.add(conflict.aStopId);
      conflictStops.add(conflict.bStopId);
    }
  }
  const byStop = new Map(itinerary.results.map((result) => [result.stop.id, result]));
  for (const record of records) {
    record.changes.forEach((change, index) => {
      const key = `${record.id}:${index}`;
      const live = byStop.get(change.stopId);
      if (!live) {
        out[key] = 'removed';
        return;
      }
      if (live.stop.placeId !== change.after.placeId || live.stop.start !== change.after.start) {
        out[key] = 'superseded';
        return;
      }
      if (live.check.verdict === 'GO' && !conflictStops.has(change.stopId)) {
        out[key] = 'resolved';
      } else {
        out[key] = 'invalidated';
      }
    });
  }
  return out;
}

export default function App() {
  // Zero-DB share link: read #plan= once when the app opens and re-validate it
  // with the current rules (no effect, no server round-trip).
  const initialShared = useMemo(
    () => (typeof window === 'undefined' ? null : parsePlanFromHash(window.location.hash)),
    [],
  );
  // v3.2 first impression: open on the real failing day — Tue, Mar 2, 2027,
  // the day after 삼일절 — so the "aha" is visible without pressing anything.
  const [date, setDate] = useState(initialShared ? initialShared.date : HOLIDAY_DEMO_DATE);
  const [stops, setStops] = useState<ItineraryStop[]>(() =>
    initialShared ? initialShared.stops : cloneStops(HOLIDAY_DEMO_STOPS),
  );
  const [simulatePrevHoliday, setSimulatePrevHoliday] = useState(
    initialShared ? initialShared.simulatePreviousDay : false,
  );
  const [records, setRecords] = useState<FixRecord[]>([]);
  const [demoKind, setDemoKind] = useState<DemoKind>(initialShared ? 'shared' : 'holiday');
  const [sharedNotice, setSharedNotice] = useState<string | null>(
    initialShared
      ? `Shared itinerary loaded and re-checked with the current rules for ${formatDateLong(initialShared.date)}.`
      : null,
  );
  const [dayNotice, setDayNotice] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [fixNotice, setFixNotice] = useState<string | null>(null);
  const [cityId, setCityId] = useState<CityId>(DEFAULT_CITY_ID);
  const [theme, setTheme] = useState<Theme>(() => resolveInitialTheme());
  // v3.4: the day editor stays closed on arrival — the first fold is only 3 blocks.
  const [editorOpen, setEditorOpen] = useState(false);
  // v3.4: the result band appears after "Check my day" (or straight away for a #plan= link).
  const [checked, setChecked] = useState(Boolean(initialShared));
  const [pasteText, setPasteText] = useState('');
  const pasteResult = useMemo(() => parsePasteItinerary(pasteText), [pasteText]);
  // v3.4: share / hotels / evaluation / how / about live in one closed "More" block.
  const [toolsOpen, setToolsOpen] = useState(false);
  const nextStopId = useRef(1);
  const nextFixId = useRef(1);
  // v3.4: a #plan= link lands straight on the result; every other jump scrolls AFTER React paints.
  const pendingScroll = useRef<string | null>(initialShared ? 'your-day' : null);
  useEffect(() => {
    if (!pendingScroll.current) return;
    const target = pendingScroll.current;
    pendingScroll.current = null;
    scrollToId(target);
  }, [stops, date, editorOpen, toolsOpen, checked]);

  // ---- Theme: follows prefers-color-scheme until the visitor toggles ----
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (!readStoredTheme()) setTheme(query.matches ? 'dark' : 'light');
    };
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);
  function toggleTheme() {
    const next = nextTheme(theme);
    setTheme(next);
    storeTheme(next);
  }

  const prevDate = addDays(date, -1);
  const holidays = useMemo(
    () => buildHolidaySet(date, simulatePrevHoliday, prevDate),
    [date, simulatePrevHoliday, prevDate],
  );
  const itinerary = useMemo(() => checkItinerary(stops, date, holidays), [stops, date, holidays]);
  const statuses = useMemo(() => computeFixStatuses(records, itinerary), [records, itinerary]);

  // The day's #plan= link is always available for the hotel kit; pressing
  // "Share this day" additionally reveals it in the share box and copies it.
  const liveShareUrl = useMemo(
    () =>
      typeof window === 'undefined'
        ? ''
        : buildShareUrl(stops, date, simulatePrevHoliday, window.location.href),
    [stops, date, simulatePrevHoliday],
  );

  const resolvedCount = Object.values(statuses).filter((status) => status === 'resolved').length;
  const invalidatedCount = Object.values(statuses).filter((status) => status === 'invalidated').length;
  const appliedCount = records.reduce((sum, record) => sum + record.changes.length, 0);
  const remainingCount = itinerary.conflicts.length;
  const dataWarningCount = itinerary.dataWarnings.length;
  const foundCount = remainingCount + resolvedCount;
  const usedPlaceIds = stops.map((stop) => stop.placeId);
  const failedBackup = itinerary.failedBackups[0];

  const holidayToday = getOfficialHoliday(date);
  const holidayPrev = getOfficialHoliday(prevDate);
  const holidayCovered = isHolidayDataCovered(date);

  // Which official source the quiet inline badge points at: the first conflict,
  // otherwise the first stop.
  const firstConflict = itinerary.conflicts[0];
  const firstConflictStopId = firstConflict
    ? firstConflict.kind === 'stop'
      ? firstConflict.stopId
      : firstConflict.aStopId
    : null;
  const sourceResult =
    (firstConflictStopId
      ? itinerary.results.find((item) => item.stop.id === firstConflictStopId)
      : undefined) ?? itinerary.results[0];
  const sourcePlace = sourceResult?.place ?? null;

  function clearSharedHash() {
    try {
      if (typeof window !== 'undefined' && window.location.hash.startsWith('#plan=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore — the hash simply stays in the address bar
    }
  }

  function resetForLoad(nextDate: string, nextStops: ItineraryStop[], kind: DemoKind) {
    clearSharedHash();
    setDate(nextDate);
    setStops(cloneStops(nextStops));
    setSimulatePrevHoliday(false);
    setRecords([]);
    setSharedNotice(null);
    setDayNotice(null);
    setShareUrl(null);
    setShareMessage(null);
    setFixNotice(null);
    setDemoKind(kind);
  }

  function loadHolidayDemo() {
    resetForLoad(HOLIDAY_DEMO_DATE, HOLIDAY_DEMO_STOPS, 'holiday');
  }
  function loadTuesdayDemo() {
    resetForLoad(DEMO_DATE, DEMO_STOPS, 'tuesday');
  }
  function loadConciergeDemo(options?: { scroll?: boolean }) {
    resetForLoad(CONCIERGE_DEMO_DATE, CONCIERGE_DEMO_STOPS, 'concierge');
    if (options?.scroll) {
      setChecked(true);
      pendingScroll.current = 'day';
    }
  }
  function loadSample() {
    resetForLoad(SAMPLE_DATE, SAMPLE_STOPS, 'sample');
  }
  function loadPreset(kind: PresetKind) {
    if (kind === 'holiday') loadHolidayDemo();
    else if (kind === 'tuesday') loadTuesdayDemo();
    else if (kind === 'concierge') loadConciergeDemo();
    else loadSample();
    // v3.4: picking an example closes the editor and lands on the result.
    setEditorOpen(false);
    setChecked(true);
    pendingScroll.current = 'your-day';
  }

  /** v3.4: the "Stops" cell of the first-fold row opens the day editor. */
  function openEditor() {
    if (editorOpen) {
      scrollToId('edit-day');
      return;
    }
    setEditorOpen(true);
    pendingScroll.current = 'edit-day';
  }

  function closeEditor() {
    setEditorOpen(false);
  }

  /**
   * v3.4 main CTA "Check my day" (first fold) and the editor's copy of it:
   *  - a paste with at least one matched stop → load it on the current date and show the result
   *  - otherwise → glide to the result of the day that is already loaded
   */
  function handleCheckMyDay() {
    if (pasteResult.matchedCount > 0) {
      handleUsePasted(pasteResult);
      setPasteText('');
      setEditorOpen(false);
      return;
    }
    if (checked) {
      if (editorOpen) setEditorOpen(false);
      scrollToId('your-day');
      return;
    }
    setEditorOpen(false);
    setChecked(true);
    pendingScroll.current = 'your-day';
  }

  /** v3.4 evidence card: load the real example day the card was computed from. */
  function handleEvidenceTry() {
    resetForLoad(HOLIDAY_DEMO_DATE, HOLIDAY_DEMO_STOPS, 'holiday');
    setEditorOpen(false);
    setChecked(true);
    pendingScroll.current = 'your-day';
  }

  /** v3.4 header "More" menu: open the collapsed info block, then scroll to a section inside it. */
  function openTools(id: string) {
    setToolsOpen(true);
    pendingScroll.current = id;
  }

  function handleUsePasted(result: PasteParseResult) {
    if (result.stops.length === 0) return;
    const nextStops = toItineraryStops(result.stops, 'paste');
    clearSharedHash();
    setStops(nextStops);
    setRecords([]);
    setSimulatePrevHoliday(false);
    setDemoKind('custom');
    setSharedNotice(null);
    setShareUrl(null);
    setShareMessage(null);
    setFixNotice(null);
    const uncoveredPart =
      result.uncovered.length > 0
        ? ` ${result.uncovered.length} line${result.uncovered.length === 1 ? '' : 's'} not covered — kept as notes, not checked.`
        : '';
    setDayNotice(
      `Loaded ${result.matchedCount} matched stop${result.matchedCount === 1 ? '' : 's'} from your paste.${uncoveredPart} Checked on ${formatDateLong(date)} — change the visit date if your day is a different date.`,
    );
    // v3.4: reveal the result band, then glide down to the result summary.
    setChecked(true);
    pendingScroll.current = 'your-day';
  }

  function clearDay() {
    setStops([]);
    setRecords([]);
    setFixNotice(null);
    setShareUrl(null);
    setShareMessage(null);
    setDayNotice(null);
    setDemoKind('custom');
  }

  function invalidateShare() {
    setShareUrl(null);
    setShareMessage(null);
  }

  function handleDateChange(value: string) {
    if (!isValidDateString(value)) return;
    setDate(value);
    setSimulatePrevHoliday(false);
    setDemoKind('custom');
    setSharedNotice(null);
    setFixNotice(null);
    setDayNotice(null);
    invalidateShare();
    // Fixes are kept on purpose: if a swap is invalidated by the new date,
    // it moves from "fixed" to "invalidated" instead of being counted as fixed.
  }

  function handleHolidayToggle(checked: boolean) {
    setSimulatePrevHoliday(checked);
    setFixNotice(null);
    invalidateShare();
  }

  function updateStop(stopId: string, patch: { start?: string; durationMin?: number }) {
    setStops((prev) => prev.map((stop) => (stop.id === stopId ? { ...stop, ...patch } : stop)));
    setDemoKind('custom');
    setFixNotice(null);
    invalidateShare();
  }

  function removeStop(stopId: string) {
    setStops((prev) => prev.filter((stop) => stop.id !== stopId));
    setDemoKind('custom');
    setFixNotice(null);
    invalidateShare();
  }

  function toggleLock(stopId: string, lock: 'place' | 'time') {
    setStops((prev) =>
      prev.map((stop) =>
        stop.id === stopId
          ? lock === 'place'
            ? { ...stop, lockPlace: !stop.lockPlace }
            : { ...stop, lockTime: !stop.lockTime }
          : stop,
      ),
    );
    setFixNotice(null);
    invalidateShare();
  }

  function addPlace(place: Place) {
    const id = `stop-${nextStopId.current}`;
    nextStopId.current += 1;
    setStops((prev) => [
      ...prev,
      { id, placeId: place.id, start: nextDefaultStart(prev), durationMin: place.suggestedMinutes },
    ]);
    setDemoKind('custom');
    setFixNotice(null);
    invalidateShare();
  }
  function applySuggestion(stopId: string, suggestion: SwapSuggestion) {
    const result = itinerary.results.find((item) => item.stop.id === stopId);
    if (!result) return;
    const { stop, place } = result;

    const undo = { stops: cloneStops(stops), date, simulatePrevHoliday };
    let newStops = cloneStops(stops);
    let newDate = date;
    let newSimulate = simulatePrevHoliday;
    let afterPlace = place;
    let afterStart = stop.start;
    let afterCheck = result.check;
    let afterDate = date;

    if (suggestion.kind === 'place' && suggestion.placeId) {
      const alternative = getPlace(suggestion.placeId);
      newStops = newStops.map((item) =>
        item.id === stopId ? { ...item, placeId: alternative.id } : item,
      );
      afterPlace = alternative;
      afterCheck = checkStop(alternative, date, stop.start, stop.durationMin, holidays);
    } else if (suggestion.kind === 'time' && suggestion.newStart) {
      const newStart = suggestion.newStart;
      newStops = newStops.map((item) => (item.id === stopId ? { ...item, start: newStart } : item));
      afterStart = newStart;
      afterCheck = checkStop(place, date, newStart, stop.durationMin, holidays);
    } else if (suggestion.kind === 'day' && suggestion.newDate) {
      newDate = suggestion.newDate;
      newSimulate = false;
      afterDate = newDate;
      if (suggestion.newStart) {
        afterStart = suggestion.newStart;
        newStops = newStops.map((item) =>
          item.id === stopId ? { ...item, start: suggestion.newStart as string } : item,
        );
      }
      afterCheck = checkStop(
        place,
        newDate,
        afterStart,
        stop.durationMin,
        buildHolidaySet(newDate, false, addDays(newDate, -1)),
      );
    } else {
      return;
    }

    const change: FixChange = {
      stopId,
      kind: suggestion.kind,
      before: {
        date,
        start: stop.start,
        placeId: place.id,
        verdict: result.check.verdict,
        headline: result.check.headline,
      },
      after: {
        date: afterDate,
        start: afterStart,
        placeId: afterPlace.id,
        verdict: afterCheck.verdict,
        headline: afterCheck.headline,
      },
      reason: suggestion.reason,
    };
    const fixId = `fix-${nextFixId.current}`;
    nextFixId.current += 1;
    const record: FixRecord = {
      id: fixId,
      label: suggestion.kind === 'day' ? 'Day move' : 'Smart Swap',
      changes: [change],
      undo,
    };

    setStops(newStops);
    setDate(newDate);
    setSimulatePrevHoliday(newSimulate);
    setFixNotice(null);
    invalidateShare();
    if (newDate !== date) {
      setDemoKind('custom');
      setRecords([record]);
    } else {
      setRecords((prev) => [...prev, record]);
    }
  }

  function handleFixMyDay() {
    const result = runFix('Fix my day');
    if (!result) return;
    const suggestionOnly =
      result.changes.length === 0 &&
      result.unresolved.length > 0 &&
      result.unresolved.every((item) => Boolean(item.suggestion));
    setFixNotice(
      result.unresolved.length === 0
        ? 'Fixed in one click — every change was re-checked with the same date and holiday rules.'
        : suggestionOnly
          ? `Nothing changed automatically — ${result.unresolved.length === 1 ? '1 stop needs' : `${result.unresolved.length} stops need`} a check before booking. See the suggestion below.`
          : null,
    );
  }

  /**
   * v3.3.1 `Fix all` on the summary bar: one tap applies the first safe swap /
   * time-shift for every fixable conflict. Stops that can only move to another
   * day (or whose hours are unpublished) stay untouched and are reported honestly.
   */
  function handleFixAll() {
    const result = runFix('Fix all');
    if (!result) return;
    const fixed = result.changes.length;
    const left = result.unresolved.length;
    const total = fixed + left;
    const conflictWord = (n: number) => (n === 1 ? 'conflict' : 'conflicts');
    let notice: string;
    if (left === 0) {
      notice = `Fixed all ${fixed} ${conflictWord(fixed)} in one tap — re-checked with the same date and holiday rules.`;
    } else if (fixed === 0) {
      notice = `Nothing changed automatically — ${left === 1 ? '1 conflict needs' : `${left} conflicts need`} your choice (day-move only or unpublished hours). See below.`;
    } else {
      notice = `Fixed ${fixed} of ${total} ${conflictWord(total)} — ${left === 1 ? '1 still needs' : `${left} still need`} your choice (day-move only or unpublished hours). See below.`;
    }
    setFixNotice(notice);
  }

  function runFix(recordLabel: 'Fix my day' | 'Fix all') {
    const result = fixMyDay(stops, date, holidays);
    if (result.changes.length === 0 && result.unresolved.length === 0) {
      setFixNotice('No conflicts to fix — this day already works.');
      return null;
    }
    const beforeByStop = new Map(result.before.results.map((item) => [item.stop.id, item]));
    const afterByStop = new Map(result.after.results.map((item) => [item.stop.id, item]));
    const changes: FixChange[] = result.changes.map((change) => {
      const beforeRes = beforeByStop.get(change.stopId);
      const afterRes = afterByStop.get(change.stopId);
      return {
        stopId: change.stopId,
        kind: change.kind,
        before: {
          date,
          start: change.before.start,
          placeId: change.before.placeId,
          verdict: beforeRes?.check.verdict ?? 'CLOSED',
          headline: beforeRes?.check.headline ?? '',
        },
        after: {
          date,
          start: change.after.start,
          placeId: change.after.placeId,
          verdict: afterRes?.check.verdict ?? 'GO',
          headline: afterRes?.check.headline ?? '',
        },
        reason: change.reason,
      };
    });

    const fixId = `fix-${nextFixId.current}`;
    nextFixId.current += 1;
    const record: FixRecord = {
      id: fixId,
      label: recordLabel,
      changes,
      unresolved: result.unresolved.map((item) => ({
        conflictId: item.conflictId,
        kind: item.kind,
        stopId: item.stopId,
        headline: item.headline,
        reason: item.reason,
        dayMove: item.dayMove,
        suggestion: item.suggestion,
      })),
      summary: {
        keptPlaceCount: result.keptPlaceCount,
        keptTimeCount: result.keptTimeCount,
        lockedTotal: result.lockedTotal,
        lockedKeptCount: result.lockedKeptCount,
        totalShiftMin: result.totalShiftMin,
        addedCostKrw: result.addedCostKrw,
        unresolvedCount: result.unresolved.length,
        stopCount: result.beforeStops.length,
      },
      undo: { stops: cloneStops(stops), date, simulatePrevHoliday },
    };

    setStops(result.afterStops);
    setRecords((prev) => [...prev, record]);
    setDemoKind('custom');
    invalidateShare();
    return result;
  }

  function undoLastFix() {
    if (records.length === 0) return;
    const last = records[records.length - 1];
    setStops(cloneStops(last.undo.stops));
    setDate(last.undo.date);
    setSimulatePrevHoliday(last.undo.simulatePrevHoliday);
    setRecords(records.slice(0, -1));
    setFixNotice(null);
    invalidateShare();
  }

  async function handleShare() {
    const url = buildShareUrl(stops, date, simulatePrevHoliday, window.location.href);
    setShareUrl(url);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareMessage('Link copied. Opening it re-checks the day with the current rules.');
      } else {
        setShareMessage('Link ready — copy it from the box below.');
      }
    } catch {
      setShareMessage('Link ready — copy it from the box below.');
    }
  }

  let summaryLine: string;
  const stopCount = itinerary.results.length;
  if (stopCount === 0) {
    summaryLine = 'Add a place to start checking your day — or load a real example.';
  } else if (remainingCount === 0 && dataWarningCount === 0) {
    if (resolvedCount > 0) {
      summaryLine = `All clear after ${resolvedCount} fix${resolvedCount === 1 ? '' : 'es'}. ${stopCount} stops checked, no conflicts left.`;
    } else if (stopCount === 1) {
      summaryLine = 'Your stop fits the published hours.';
    } else {
      summaryLine = `All ${stopCount} stops fit the published hours, with no overlapping visits or tight transfers (transfer times are estimates).`;
    }
  } else if (remainingCount === 0) {
    summaryLine = `No schedule conflicts, but ${dataWarningCount} data note${dataWarningCount === 1 ? '' : 's'} need${dataWarningCount === 1 ? 's' : ''} a check before you go.`;
  } else {
    const invalidatedPart = invalidatedCount > 0 ? ` · ${invalidatedCount} invalidated` : '';
    const dataPart =
      dataWarningCount > 0
        ? ` Plus ${dataWarningCount} data note${dataWarningCount === 1 ? '' : 's'} to verify.`
        : '';
    summaryLine = `${foundCount} conflict${foundCount === 1 ? '' : 's'} found. ${resolvedCount} fixed${invalidatedPart}. ${remainingCount} still need${remainingCount === 1 ? 's' : ''} your choice.${dataPart}`;
  }

  let heroHint: string;
  if (sharedNotice) {
    heroHint = sharedNotice;
  } else if (demoKind === 'holiday') {
    heroHint =
      'Example · Tue, Mar 2, 2027 — the real day after 삼일절 (Mar 1, a Monday public holiday). Gyeongbokgung is closed, and its usual Deoksugung backup is closed too. Planning winter? Try Winter Tuesday · Jan 5.';
  } else if (demoKind === 'tuesday') {
    heroHint =
      'Winter example · Tue, Jan 5, 2027 — Gyeongbokgung is closed on Tuesdays, the N Seoul Tower observatory has a planned closure notice (Jan–Mar 2027), and Cafe Dalgang at 19:30 runs past its 20:00 winter closing.';
  } else if (demoKind === 'concierge') {
    heroHint =
      "A guest's last day with a locked 4:00 PM appointment. Press Fix my day — the locked stop stays put.";
  } else if (demoKind === 'sample') {
    heroHint =
      'Example · Wed, Jan 6, 2027 — a clean winter day where every stop fits. Edit a time to see the overlap and transfer checks.';
  } else {
    heroHint =
      'Edit times, durations or places — overlaps, last entry and estimated transfer buffers are checked automatically.';
  }

  const cleanDay = stopCount > 0 && remainingCount === 0 && dataWarningCount === 0;
  const themeTarget = nextTheme(theme);
  const closedCount = itinerary.counts.closed;
  const cautionCount = itinerary.counts.caution;
  const goCount = itinerary.counts.go;

  // v3.4 — third cell of the first-fold row: one short live word from the rule engine.
  let trioCheckText: string;
  let trioCheckTone: TrioCheckTone;
  if (stopCount === 0) {
    trioCheckText = '—';
    trioCheckTone = 'idle';
  } else if (closedCount > 0) {
    trioCheckText = `${closedCount} closed`;
    trioCheckTone = 'bad';
  } else if (cautionCount > 0) {
    trioCheckText = `${cautionCount} to check`;
    trioCheckTone = 'warn';
  } else if (itinerary.overlaps.length > 0) {
    trioCheckText = `${itinerary.overlaps.length} overlap${itinerary.overlaps.length === 1 ? '' : 's'}`;
    trioCheckTone = 'bad';
  } else if (itinerary.transferConflicts.length > 0) {
    trioCheckText = `${itinerary.transferConflicts.length} tight`;
    trioCheckTone = 'warn';
  } else if (dataWarningCount > 0) {
    trioCheckText = `${dataWarningCount} to verify`;
    trioCheckTone = 'warn';
  } else {
    trioCheckText = 'All clear';
    trioCheckTone = 'good';
  }

  // v3.3.1 `Fix all` only appears when something can be repaired safely:
  // a schedule conflict (overlap / tight transfer) or a non-uncertain stop conflict
  // that has a verified place / time alternative. A stop that can only move to another
  // day (or whose hours are unpublished) stays honest and is never touched.
  const fixableStopIds = new Set<string>();
  for (const conflict of itinerary.conflicts) {
    if (conflict.kind !== 'stop' || conflict.uncertain) continue;
    const stopResult = itinerary.results.find((item) => item.stop.id === conflict.stopId);
    if (
      stopResult?.recommendation.suggestions.some(
        (suggestion) => suggestion.kind === 'place' || suggestion.kind === 'time',
      )
    ) {
      fixableStopIds.add(conflict.stopId);
    }
  }
  const canFixAll =
    fixableStopIds.size > 0 || itinerary.overlaps.length > 0 || itinerary.transferConflicts.length > 0;
  const dayMoveOnlyCount = itinerary.results.filter(
    (item) =>
      item.check.verdict !== 'GO' &&
      item.recommendation.suggestions.length > 0 &&
      item.recommendation.suggestions.every((suggestion) => suggestion.kind === 'day'),
  ).length;

  return (
    <div className="app v34" id="top" data-checked={checked ? 'true' : 'false'}>
      <a className="skip-link" href="#your-day">
        Skip to your day
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" title="Back to top">
            <span className="brand-name">
              Korea <em>PlanCheck</em>
            </span>
          </a>

          <details className="more-menu" data-testid="more-menu">
            <summary>More</summary>
            <div className="more-menu-panel">
              <button
                type="button"
                className="theme-toggle"
                data-testid="theme-toggle"
                aria-label={`Switch to ${themeTarget} theme`}
                title={`Switch to ${themeTarget} theme`}
                onClick={toggleTheme}
              >
                <ThemeIcon theme={theme} />
              </button>
              <nav className="more-nav" aria-label="More">
                <a
                  href="#for-hotels"
                  onClick={(event) => {
                    event.preventDefault();
                    openTools('for-hotels');
                  }}
                >
                  For hotels
                </a>
                <a
                  href="#how-it-works"
                  onClick={(event) => {
                    event.preventDefault();
                    openTools('how-it-works');
                  }}
                >
                  How it works
                </a>
                <a
                  href="#about"
                  onClick={(event) => {
                    event.preventDefault();
                    openTools('about');
                  }}
                >
                  About
                </a>
                <a
                  href="#share"
                  onClick={(event) => {
                    event.preventDefault();
                    openTools('share');
                  }}
                >
                  Share this day
                </a>
              </nav>
            </div>
          </details>
        </div>
      </header>

      <main>
        {/* v3.4 first fold — three blocks only: headline + 3-cell row, black CTA + one line, evidence. */}
        <section className="hero" id="check" aria-labelledby="hero-title">
          <div className="container hero-inner">
            <h1 id="hero-title">Is your Seoul day open?</h1>

            <DayTrio
              date={date}
              stopCount={stopCount}
              checkText={trioCheckText}
              checkTone={trioCheckTone}
              editorOpen={editorOpen}
              onDateChange={handleDateChange}
              onOpenEditor={openEditor}
              onCheck={handleCheckMyDay}
            />

            <button
              type="button"
              className="v34-cta"
              data-testid="check-my-day"
              onClick={handleCheckMyDay}
            >
              Check my day
            </button>
            <p className="v34-micro">Free · No sign-up · Opens right away</p>
          </div>
        </section>

        <section className="evidence container" aria-labelledby="evidence-title" data-testid="evidence">
          <EvidenceCard onTry={handleEvidenceTry} />
        </section>

        <section
          className="editor-shell container"
          id="edit-day"
          data-testid="editor"
          aria-labelledby="editor-title"
          hidden={!editorOpen}
        >
          <Composer
            date={date}
            dateLabel={formatDateLong(date)}
            dateIso={formatDateISO(date)}
            prevDateLabel={formatMonthDayWithWeekday(prevDate)}
            onDateChange={handleDateChange}
            holidayToday={holidayToday ?? null}
            holidayPrev={holidayPrev ?? null}
            simulatePrevHoliday={simulatePrevHoliday}
            onHolidayToggle={handleHolidayToggle}
            holidayCovered={holidayCovered}
            onClearDay={clearDay}
            cityId={cityId}
            onCityChange={setCityId}
            text={pasteText}
            onTextChange={setPasteText}
            result={pasteResult}
            onCheck={handleCheckMyDay}
            onClose={closeEditor}
            onLoadPreset={loadPreset}
            onAddPlace={addPlace}
            usedPlaceIds={usedPlaceIds}
            activePreset={demoKind}
            hint={heroHint}
          />
          <PlacePicker usedPlaceIds={usedPlaceIds} onAdd={addPlace} />
        </section>

        <section className="check-band" id="your-day" aria-label="Verdict and your day" hidden={!checked}>
          {stopCount > 0 ? (
            <div className="summary-bar-wrap">
              <div className="container">
                <div className="summary-bar" data-testid="summary-bar">
                  <div className="summary-pills" role="group" aria-label="Result counts" tabIndex={0}>
                    {closedCount > 0 ? (
                      <span className="sum-pill sum-closed" data-testid="bar-closed">
                        <span aria-hidden="true">🔴</span> {closedCount} closed
                      </span>
                    ) : null}
                    {cautionCount > 0 ? (
                      <span className="sum-pill sum-caution" data-testid="bar-caution">
                        <span aria-hidden="true">🟡</span> {cautionCount} check first
                      </span>
                    ) : null}
                    {itinerary.overlaps.length > 0 ? (
                      <span className="sum-pill sum-closed" data-testid="bar-overlap">
                        <span aria-hidden="true">⇄</span> {itinerary.overlaps.length} overlap
                        {itinerary.overlaps.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                    {itinerary.transferConflicts.length > 0 ? (
                      <span className="sum-pill sum-caution" data-testid="bar-transfer">
                        <span aria-hidden="true">→</span> {itinerary.transferConflicts.length} tight
                        transfer{itinerary.transferConflicts.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                    {goCount > 0 ? (
                      <span className="sum-pill sum-go" data-testid="bar-go">
                        <span aria-hidden="true">🟢</span> {goCount} open
                      </span>
                    ) : null}
                    {remainingCount === 0 ? (
                      <span className="sum-pill sum-go" data-testid="bar-clear">
                        <span aria-hidden="true">✓</span> All clear
                      </span>
                    ) : null}
                    {!canFixAll && dayMoveOnlyCount > 0 ? (
                      <span className="sum-pill sum-caution" data-testid="bar-daymove">
                        <span aria-hidden="true">↪</span> {dayMoveOnlyCount} day move
                        {dayMoveOnlyCount === 1 ? '' : 's'} only
                      </span>
                    ) : null}
                  </div>
                  {remainingCount > 0 && canFixAll ? (
                    <button
                      type="button"
                      className="btn btn-swap summary-fix-all"
                      data-testid="fix-all"
                      onClick={handleFixAll}
                    >
                      <BoltIcon /> Fix all
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
          <div className="container verdict-grid">
            <div className="verdict-col">
              <div className="verdict-card" data-testid="summary" aria-live="polite">
                {stopCount > 0 ? (
                  <div className="verdict-counts">
                    {closedCount > 0 ? (
                      <div className="vcount vcount-closed" data-testid="count-closed">
                        <span className="v-num">{closedCount}</span> <span className="v-label">can&apos;t visit</span>
                      </div>
                    ) : null}
                    {cautionCount > 0 ? (
                      <div className="vcount vcount-caution" data-testid="count-caution">
                        <span className="v-num">{cautionCount}</span> <span className="v-label">check first</span>
                      </div>
                    ) : null}
                    {goCount > 0 ? (
                      <div className="vcount vcount-go" data-testid="count-go">
                        <span className="v-num">{goCount}</span> <span className="v-label">look good</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {itinerary.overlaps.length > 0 || itinerary.transferConflicts.length > 0 ? (
                  <div className="verdict-extra">
                    {itinerary.overlaps.length > 0 ? (
                      <span className="v-extra v-extra-closed" data-testid="count-overlap">
                        ⇄ {itinerary.overlaps.length} overlap{itinerary.overlaps.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                    {itinerary.transferConflicts.length > 0 ? (
                      <span className="v-extra v-extra-caution" data-testid="count-transfer">
                        → {itinerary.transferConflicts.length} tight transfer
                        {itinerary.transferConflicts.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <p className="summary-line" data-testid="summary-line">
                  {summaryLine}
                </p>

                {failedBackup ? (
                  <details className="aha aha-compact" data-testid="aha-banner">
                    <summary className="aha-summary">
                      <span className="aha-kicker">Backup plan check</span>
                      <span className="aha-title">{BACKUP_FAILURE_MESSAGE}</span>
                      <span className="aha-toggle" aria-hidden="true" />
                    </summary>
                    <div className="aha-body">
                      <p>
                        <strong>{failedBackup.rejectedName}</strong> would normally work as a backup — but it is
                        caught by the same rule: {failedBackup.rejectedReason}
                      </p>
                      <p className="aha-sub">{RECHECK_MESSAGE}</p>
                    </div>
                  </details>
                ) : null}

                {itinerary.dataWarnings.length > 0 ? (
                  <details className="data-notes data-notes-compact" data-testid="data-notes">
                    <summary className="data-notes-title">
                      Data notes to verify ({itinerary.dataWarnings.length})
                    </summary>
                    <ul>
                      {itinerary.dataWarnings.map((warning) => (
                        <li key={warning.id}>
                          <strong>{warning.headline}.</strong> {warning.message}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}

                {cleanDay ? (
                  <div className="clean-banner" data-testid="clean-banner">
                    <p>
                      <strong>This day works.</strong> See the day that doesn&apos;t — Tue, Mar 2, 2027, the
                      day after 삼일절, when Gyeongbokgung and its usual backup Deoksugung are both closed.
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      data-testid="see-failing-day"
                      onClick={loadHolidayDemo}
                    >
                      See a failing day →
                    </button>
                  </div>
                ) : null}

                {appliedCount > 0 ? (
                  <div className="fix-stats" data-testid="fix-stats">
                    <span>
                      <strong>{appliedCount}</strong> fix{appliedCount === 1 ? '' : 'es'} applied
                    </span>
                    {resolvedCount > 0 ? (
                      <span>
                        <strong>{resolvedCount}</strong> currently resolved
                      </span>
                    ) : null}
                    {invalidatedCount > 0 ? (
                      <span className="stat-warn">
                        <strong>{invalidatedCount}</strong> invalidated
                      </span>
                    ) : null}
                    {remainingCount > 0 ? (
                      <span>
                        <strong>{remainingCount}</strong> remaining conflict{remainingCount === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className={`verdict-actions${remainingCount > 0 && stopCount > 0 ? ' has-fix' : ''}`}>
                  {remainingCount > 0 && stopCount > 0 ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-fix"
                      data-testid="fix-my-day"
                      onClick={handleFixMyDay}
                    >
                      <BoltIcon /> Fix my day
                    </button>
                  ) : null}
                  {stopCount > 0 ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      data-testid="share-button"
                      onClick={handleShare}
                    >
                      Share this day
                    </button>
                  ) : null}
                  {cleanDay ? (
                    <p className="clean-line" data-testid="clean-line">
                      No conflicts. Nothing to fix.
                    </p>
                  ) : null}
                  {fixNotice ? (
                    <p className="fix-notice" role="status" data-testid="fix-notice">
                      {fixNotice}
                    </p>
                  ) : null}
                </div>

                {sourcePlace ? (
                  <p className="source-line">
                    <a
                      className="source-badge"
                      data-testid="source-badge"
                      href={sourcePlace.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Source: {sourcePlace.sourceLabel} · verified {formatDateShort(sourcePlace.verifiedOn)} ↗
                    </a>
                  </p>
                ) : null}

                {cleanDay ? null : (
                  <p className="fix-bar-note">
                    Locked stops never move. Time shift → unused verified alternative → day-move suggestion.
                    Unresolved stays honest.
                  </p>
                )}
              </div>
              {/* v3.4 (GPT 79 P1-4): at most one optional partner link, only when the day passes. */}
              <BookingCard itinerary={itinerary} />
            </div>

            <div className="day-col" id="day">
              <div className="itinerary-head">
                <div>
                  <p className="section-kicker">Itinerary check</p>
                  <h2>Your day — {formatDateLong(date)}</h2>
                </div>
                <span className="stop-count">
                  {itinerary.results.length} / {PLACES.length} verified places
                </span>
              </div>

              {sharedNotice ? (
                <p className="day-notice shared-notice" role="status" data-testid="shared-notice">
                  {sharedNotice}
                </p>
              ) : null}

              {dayNotice ? (
                <p className="day-notice" role="status" data-testid="day-notice">
                  {dayNotice}
                </p>
              ) : null}

              {itinerary.results.length === 0 ? (
                <div className="empty-day">
                  <p>Your day is empty. Open the Stops cell, paste a day, add a verified place, or load a real example.</p>
                  <button type="button" className="btn btn-secondary btn-small" onClick={loadHolidayDemo}>
                    See a failing day →
                  </button>
                </div>
              ) : (
                <Timeline
                  itinerary={itinerary}
                  onUpdateStop={updateStop}
                  onRemoveStop={removeStop}
                  onToggleLock={toggleLock}
                  onApplySuggestion={applySuggestion}
                />
              )}
            </div>
          </div>

          <div className="container after-band">
            <BeforeAfter records={records} statuses={statuses} onUndoLast={undoLastFix} />
          </div>
        </section>

        {/* v3.4: everything that is not the first fold or the result is folded into this one closed block. */}
        <details
          className="more-tools"
          data-testid="more-tools"
          open={toolsOpen}
          onToggle={(event) => {
            const nowOpen = event.currentTarget.open;
            if (nowOpen !== toolsOpen) setToolsOpen(nowOpen);
          }}
        >
          <summary className="more-tools-summary">
            <span className="more-tools-title">More about this tool</span>
            <span className="more-tools-sub">Share · For hotels · How it works · Test results · About</span>
          </summary>
          <div className="more-tools-body">

        <section className="share-band" id="share" aria-label="Share this day">
          <div className="container share-inner">
            <div className="share-copy">
              <p className="section-kicker">Zero-database share link</p>
              <h2>Send this day — the plan travels in the link</h2>
              <p className="share-text">
                The link packs only the date, place IDs, times, durations and lock flags into the URL after{' '}
                <code>#plan=</code>. No account, no database, no names, phone numbers or booking references.
                Whoever opens it gets the day <strong>re-checked with the current rules</strong>.
              </p>
            </div>
            <div className="share-box" data-testid="share-panel">
              {shareUrl ? (
                <div className="share-result" data-testid="share-result">
                  <label htmlFor="share-url">Share link</label>
                  <input
                    id="share-url"
                    data-testid="share-url"
                    readOnly
                    value={shareUrl}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <p className="share-message" role="status">
                    {shareMessage}
                  </p>
                </div>
              ) : (
                <p className="share-hint">
                  Press <strong>Share this day</strong> above to generate and copy the link. The same link is
                  already built into the hotel kit below.
                </p>
              )}
            </div>
          </div>
        </section>

        <ForHotels shareUrl={liveShareUrl} onLoadConcierge={() => loadConciergeDemo({ scroll: true })} />

        <EvaluationPanel />

        <HowItWorks />

        <About />
          </div>
        </details>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            <strong>Korea PlanCheck</strong> · Check it. Fix it. Keep your Seoul day. · Built for the AWS
            Amplify Your Ideas competition (#commercial-potential).
          </p>
          <p>
            Place data verified 2026-12-21 to 2026-12-22 · Official 2027 Korean holidays verified{' '}
            {HOLIDAYS_VERIFIED_ON} (Asia/Seoul). Not affiliated with any venue — always check the official
            link in each receipt before you go.
          </p>
          <p>
            No AI at runtime · no external APIs · no analytics · one optional partner link appears only after
            your day passes, with the commission disclosed ·{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              GitHub repository ↗
            </a>
          </p>
          <p className="footer-guide">
            <a
              href={YOUTUBE_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="footer-youtube-guide"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <rect x="2.5" y="5" width="19" height="14" rx="4" />
                <path d="m10 9.2 5 2.8-5 2.8Z" fill="currentColor" stroke="none" />
              </svg>
              <span>Watch the quick walkthrough on YouTube (v2.2 preview) ↗</span>
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
