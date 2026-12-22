import { useMemo, useRef, useState } from 'react';
import type { ItineraryCheckResult, ItineraryStop, Place, SwapSuggestion } from './engine/types';
import { BACKUP_FAILURE_MESSAGE, RECHECK_MESSAGE, checkItinerary } from './engine/checkItinerary';
import { checkStop } from './engine/checkPlace';
import { fixMyDay } from './engine/fixMyDay';
import { buildShareUrl, parsePlanFromHash } from './engine/sharePlan';
import {
  addDays,
  formatDateLong,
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
import {
  HOLIDAYS_VERIFIED_ON,
  buildHolidaySet,
  getOfficialHoliday,
  isHolidayDataCovered,
} from './data/holidays2027';
import { Timeline } from './components/Timeline';
import { BeforeAfter } from './components/BeforeAfter';
import { PlacePicker } from './components/PlacePicker';
import { HowItWorks } from './components/HowItWorks';
import { EvaluationPanel } from './components/EvaluationPanel';
import type { FixChange, FixChangeStatus, FixRecord } from './uiTypes';
import './App.css';

const REPO_URL = 'https://github.com/Jigumiyena/seoul-plancheck';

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
  const [date, setDate] = useState(initialShared ? initialShared.date : SAMPLE_DATE);
  const [stops, setStops] = useState<ItineraryStop[]>(() =>
    initialShared ? initialShared.stops : cloneStops(SAMPLE_STOPS),
  );
  const [simulatePrevHoliday, setSimulatePrevHoliday] = useState(
    initialShared ? initialShared.simulatePreviousDay : false,
  );
  const [records, setRecords] = useState<FixRecord[]>([]);
  const [demoKind, setDemoKind] = useState<DemoKind>(initialShared ? 'shared' : 'sample');
  const [sharedNotice, setSharedNotice] = useState<string | null>(
    initialShared
      ? `Shared itinerary loaded and re-checked with the current rules for ${formatDateLong(initialShared.date)}.`
      : null,
  );
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [fixNotice, setFixNotice] = useState<string | null>(null);
  const nextStopId = useRef(1);
  const nextFixId = useRef(1);

  const prevDate = addDays(date, -1);
  const holidays = useMemo(
    () => buildHolidaySet(date, simulatePrevHoliday, prevDate),
    [date, simulatePrevHoliday, prevDate],
  );
  const itinerary = useMemo(() => checkItinerary(stops, date, holidays), [stops, date, holidays]);
  const statuses = useMemo(() => computeFixStatuses(records, itinerary), [records, itinerary]);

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

  // Zero-DB share link: the initial state above already parsed #plan=, and the
  // deterministic checker re-runs it on every render with the current rules.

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
  function loadConciergeDemo() {
    resetForLoad(CONCIERGE_DEMO_DATE, CONCIERGE_DEMO_STOPS, 'concierge');
  }
  function loadSample() {
    resetForLoad(SAMPLE_DATE, SAMPLE_STOPS, 'sample');
  }

  function clearDay() {
    setStops([]);
    setRecords([]);
    setFixNotice(null);
    setShareUrl(null);
    setShareMessage(null);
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
    const result = fixMyDay(stops, date, holidays);
    if (result.changes.length === 0 && result.unresolved.length === 0) {
      setFixNotice('No conflicts to fix — this day already works.');
      return;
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
      label: 'Fix my day',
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
      'Tuesday, Mar 2, 2027 — the real day after 삼일절 (Mar 1, a Monday public holiday). Gyeongbokgung is closed, and the usual Deoksugung backup is closed too.';
  } else if (demoKind === 'tuesday') {
    heroHint =
      'Tuesday, Jan 5, 2027 — a normal winter Tuesday. Gyeongbokgung is closed and the N Seoul Tower observatory has a planned closure notice.';
  } else if (demoKind === 'concierge') {
    heroHint =
      "A guest's last day with a locked 4:00 PM appointment. Press Fix my day — the locked stop stays put.";
  } else if (demoKind === 'sample') {
    heroHint =
      'A normal Wednesday where every stop fits. Try editing a time to see the overlap and transfer checks.';
  } else {
    heroHint =
      'Edit times, durations or places — overlaps, last entry and estimated transfer buffers are checked automatically.';
  }

  return (
    <div className="app">
      <a className="skip-link" href="#day">
        Skip to your day
      </a>

      <header className="site-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            ✓
          </span>
          <span className="brand-name">
            Seoul <em>PlanCheck</em>
          </span>
        </div>
        <span className="brand-sub">Check it. Fix it. Keep your Seoul day.</span>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow">Check it. Fix it. Keep your Seoul day.</p>
          <h1 id="hero-title">Will your Seoul day actually work?</h1>
          <p className="lede">
            Spot closed attractions, tight transfers and backup plans that may fail. Fix your day without
            moving the bookings you need to keep.
          </p>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary btn-demo"
              data-testid="holiday-demo"
              onClick={loadHolidayDemo}
            >
              Try a Tuesday after a Holiday
            </button>
            <button type="button" className="btn btn-ghost" data-testid="tuesday-demo" onClick={loadTuesdayDemo}>
              Try a Tuesday in Seoul
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              data-testid="concierge-demo"
              onClick={loadConciergeDemo}
            >
              Hotel concierge example
            </button>
          </div>

          <p className="hero-hint" data-testid="demo-hint">
            {heroHint}
          </p>
        </section>

        {failedBackup ? (
          <section className="aha" role="status" aria-live="polite" data-testid="aha-banner">
            <p className="aha-kicker">Backup plan check</p>
            <h2>{BACKUP_FAILURE_MESSAGE}</h2>
            <p className="aha-body">
              <strong>{failedBackup.rejectedName}</strong> would normally work as a backup — but it is caught
              by the same rule: {failedBackup.rejectedReason}
            </p>
            <p className="aha-sub">{RECHECK_MESSAGE}</p>
          </section>
        ) : null}

        <section className="panel day-bar" aria-label="Visit date">
          <div className="day-field">
            <label htmlFor="visit-date">Visit date</label>
            <input
              id="visit-date"
              type="date"
              value={date}
              onChange={(event) => handleDateChange(event.target.value)}
            />
          </div>
          <div className="day-meta">
            <span className="chip chip-strong" data-testid="date-label">
              {formatDateLong(date)}
            </span>
            <span className="chip">Asia/Seoul local time</span>
            {holidayToday ? (
              <span className="chip chip-holiday" data-testid="holiday-chip">
                Public holiday: {holidayToday.name} ({holidayToday.koreanName})
              </span>
            ) : null}
            {holidayPrev ? (
              <span className="chip chip-holiday" data-testid="prev-holiday-chip">
                Day before is a holiday: {holidayPrev.koreanName} ({formatMonthDayWithWeekday(prevDate)}) —
                closure shift applies
              </span>
            ) : null}
            {simulatePrevHoliday ? (
              <span className="chip chip-holiday" data-testid="simulated-holiday-chip">
                Simulated holiday: {formatMonthDayWithWeekday(prevDate)}
              </span>
            ) : null}
            {!holidayCovered ? (
              <span className="chip chip-warn" data-testid="holiday-coverage-chip">
                Holiday data: 2027 only
              </span>
            ) : null}
            <label className="switch switch-inline" htmlFor="holiday-toggle">
              <input
                id="holiday-toggle"
                type="checkbox"
                checked={simulatePrevHoliday}
                onChange={(event) => handleHolidayToggle(event.target.checked)}
              />
              <span className="switch-track" aria-hidden="true">
                <span className="switch-thumb" />
              </span>
              <span className="switch-label">Simulate: the day before is a public holiday</span>
            </label>
          </div>
          <div className="day-actions">
            <button type="button" className="btn btn-ghost btn-small" data-testid="sample-demo" onClick={loadSample}>
              Sample Wednesday
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={clearDay}>
              Clear day
            </button>
          </div>
        </section>

        <section className="summary" aria-live="polite" data-testid="summary">
          <div className="summary-counts">
            <span className="count count-go">✓ {itinerary.counts.go} look good</span>
            <span className="count count-caution">! {itinerary.counts.caution} check first</span>
            <span className="count count-closed">× {itinerary.counts.closed} can&apos;t visit</span>
            {itinerary.overlaps.length > 0 ? (
              <span className="count count-closed" data-testid="count-overlap">
                ⇄ {itinerary.overlaps.length} overlap{itinerary.overlaps.length === 1 ? '' : 's'}
              </span>
            ) : null}
            {itinerary.transferConflicts.length > 0 ? (
              <span className="count count-caution" data-testid="count-transfer">
                🚶 {itinerary.transferConflicts.length} tight transfer
                {itinerary.transferConflicts.length === 1 ? '' : 's'}
              </span>
            ) : null}
          </div>
          <p className="summary-line" data-testid="summary-line">
            {summaryLine}
          </p>

          <div className="fix-stats" data-testid="fix-stats">
            <span>
              <strong>{appliedCount}</strong> fixes applied
            </span>
            <span>
              <strong>{resolvedCount}</strong> currently resolved
            </span>
            <span className={invalidatedCount > 0 ? 'stat-warn' : ''}>
              <strong>{invalidatedCount}</strong> invalidated
            </span>
            <span>
              <strong>{remainingCount}</strong> remaining conflicts
            </span>
          </div>

          {itinerary.dataWarnings.length > 0 ? (
            <div className="data-notes" data-testid="data-notes">
              <p className="data-notes-title">
                Data notes to verify ({itinerary.dataWarnings.length})
              </p>
              <ul>
                {itinerary.dataWarnings.map((warning) => (
                  <li key={warning.id}>
                    <strong>{warning.headline}.</strong> {warning.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <div className="fix-bar" data-testid="fix-bar">
          <button
            type="button"
            className="btn btn-primary btn-fix"
            data-testid="fix-my-day"
            onClick={handleFixMyDay}
          >
            ⚡ Fix my day
          </button>
          <button type="button" className="btn btn-ghost" data-testid="share-button" onClick={handleShare}>
            Share this day
          </button>
          <p className="fix-bar-note">
            Locked stops never move. Time shift → unused verified alternative → day-move suggestion.
            Unresolved stays honest.
          </p>
          {fixNotice ? (
            <p className="fix-notice" role="status" data-testid="fix-notice">
              {fixNotice}
            </p>
          ) : null}
        </div>

        <BeforeAfter records={records} statuses={statuses} onUndoLast={undoLastFix} />

        <section className="itinerary" id="day" aria-label="Your day">
          <div className="itinerary-head">
            <div>
              <p className="section-kicker">Itinerary check + Fix my day</p>
              <h2>Your day — {formatDateLong(date)}</h2>
            </div>
            <span className="stop-count">
              {itinerary.results.length} / {PLACES.length} verified places
            </span>
          </div>

          {itinerary.results.length === 0 ? (
            <div className="empty-day">
              <p>Your day is empty. Add a verified place below, or load a real example.</p>
              <button type="button" className="btn btn-primary" onClick={loadHolidayDemo}>
                Try a Tuesday after a Holiday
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
        </section>

        <section className="panel share-panel" aria-label="Share this day" data-testid="share-panel">
          <p className="section-kicker">Zero-database share link</p>
          <h2>Send this day — the plan travels in the link</h2>
          <p className="share-text">
            The link packs only the date, place IDs, times, durations and lock flags into the URL after{' '}
            <code>#plan=</code>. No account, no database, no names, phone numbers or booking references.
            Whoever opens it gets the day <strong>re-checked with the current rules</strong>.
          </p>
          <p className="share-hotel">
            <strong>For hotels &amp; guesthouses:</strong> check a guest&apos;s day, lock their fixed booking
            with the 🔒 buttons, press <em>Fix my day</em>, then send this link. Try the{' '}
            <button type="button" className="link-btn" onClick={loadConciergeDemo}>
              hotel concierge example
            </button>
            .
          </p>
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
              Press <strong>Share this day</strong> in the bar above to generate the link for this day.
            </p>
          )}
        </section>

        <section className="panel b2b" id="for-hotels" aria-labelledby="b2b-title" data-testid="b2b-section">
          <div className="b2b-head">
            <div>
              <p className="section-kicker">For hotel &amp; guesthouse teams</p>
              <h2 id="b2b-title">Check a guest&apos;s Seoul day before they leave.</h2>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              data-testid="b2b-concierge"
              onClick={loadConciergeDemo}
            >
              Try the concierge workflow →
            </button>
          </div>
          <p className="b2b-lede">
            A guest has a fixed 4 PM booking, a museum that&apos;s closed tomorrow, and a plan with too little
            travel time. Check the conflicts, protect their booking, and share an updated itinerary in one link.
          </p>
          <ol className="b2b-steps">
            <li>
              <span className="b2b-step-num" aria-hidden="true">
                1
              </span>
              <div>
                <h3>Load the guest&apos;s draft</h3>
                <p>Start from the concierge example or add the guest&apos;s own stops — no login, no account.</p>
              </div>
            </li>
            <li>
              <span className="b2b-step-num" aria-hidden="true">
                2
              </span>
              <div>
                <h3>Lock the confirmed reservation</h3>
                <p>Press 🔒 Lock time or Lock place on anything the guest cannot move, like a 4 PM tour.</p>
              </div>
            </li>
            <li>
              <span className="b2b-step-num" aria-hidden="true">
                3
              </span>
              <div>
                <h3>One-tap Fix my day</h3>
                <p>
                  Time shift → unused verified alternative → honest Unresolved. The locked booking never moves.
                </p>
              </div>
            </li>
            <li>
              <span className="b2b-step-num" aria-hidden="true">
                4
              </span>
              <div>
                <h3>Share the #plan= link</h3>
                <p>One link with zero login and no database — opening it re-checks the day with current rules.</p>
              </div>
            </li>
          </ol>
          <p className="b2b-honesty" data-testid="b2b-honesty">
            <strong>Honest status:</strong> this is a commercial hypothesis for{' '}
            <code>#commercial-potential</code>, not a claim of revenue. The free planner and this concierge
            workflow are already built into the page. A paid pilot for hotels — guest-house templates, brand
            name, multilingual notes and managed data updates — is what we want to test with a few properties.
            No paying customers yet.
          </p>
        </section>

        <PlacePicker usedPlaceIds={usedPlaceIds} onAdd={addPlace} />

        <EvaluationPanel />

        <HowItWorks />
      </main>

      <footer className="site-footer">
        <p>
          <strong>Seoul PlanCheck</strong> · Check it. Fix it. Keep your Seoul day. · Built for the AWS
          Amplify Your Ideas competition (#commercial-potential).
        </p>
        <p>
          Place data verified 2026-12-21 to 2026-12-22 · Official 2027 Korean holidays verified{' '}
          {HOLIDAYS_VERIFIED_ON} (Asia/Seoul). Not affiliated with any venue — always check the official
          link in each receipt before you go.
        </p>
        <p>
          No AI at runtime · no external APIs · no affiliate or tracking links ·{' '}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub repository ↗
          </a>
        </p>
      </footer>
    </div>
  );
}
