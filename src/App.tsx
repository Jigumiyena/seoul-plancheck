import { useMemo, useRef, useState } from 'react';
import type { ItineraryStop, Place, SwapSuggestion } from './engine/types';
import { BACKUP_FAILURE_MESSAGE, RECHECK_MESSAGE, checkItinerary } from './engine/checkItinerary';
import { checkStop } from './engine/checkPlace';
import {
  addDays,
  formatDateLong,
  formatMonthDayWithWeekday,
  fromMinutes,
  isValidDateString,
  toMinutes,
  weekdayOf,
} from './engine/time';
import { getPlace, PLACES } from './data/places';
import { DEMO_DATE, DEMO_STOPS, SAMPLE_DATE, SAMPLE_STOPS, buildHolidaySet } from './data/itinerary';
import { StopCard } from './components/StopCard';
import { BeforeAfter } from './components/BeforeAfter';
import { PlacePicker } from './components/PlacePicker';
import { HowItWorks } from './components/HowItWorks';
import type { FixRecord } from './uiTypes';
import './App.css';

const REPO_URL = 'https://github.com/Jigumiyena/seoul-plancheck';

function nextDefaultStart(stops: ItineraryStop[]): string {
  if (stops.length === 0) return '10:00';
  const ordered = [...stops].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  const last = ordered[ordered.length - 1];
  const end = toMinutes(last.start) + last.durationMin + 30;
  if (end > 22 * 60) return '10:00';
  return fromMinutes(Math.ceil(end / 15) * 15);
}

export default function App() {
  const [date, setDate] = useState(SAMPLE_DATE);
  const [stops, setStops] = useState<ItineraryStop[]>(() => SAMPLE_STOPS.map((stop) => ({ ...stop })));
  const [holidayDate, setHolidayDate] = useState<string | null>(null);
  const [fixes, setFixes] = useState<FixRecord[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const nextStopId = useRef(1);
  const nextFixId = useRef(1);

  const holidays = useMemo(() => buildHolidaySet(holidayDate), [holidayDate]);
  const itinerary = useMemo(() => checkItinerary(stops, date, holidays), [stops, date, holidays]);

  const openIssues = itinerary.counts.caution + itinerary.counts.closed;
  const fixedCount = fixes.length;
  const foundCount = openIssues + fixedCount;
  const holidayActive = holidayDate !== null;
  const failedBackup = itinerary.failedBackups[0];
  const usedPlaceIds = stops.map((stop) => stop.placeId);
  const previousDay = addDays(date, -1);
  const isTuesday = weekdayOf(date) === 2;

  let summaryLine: string;
  if (itinerary.results.length === 0) {
    summaryLine = 'Add a place to start checking your day — or load the Tuesday demo.';
  } else if (foundCount === 0) {
    summaryLine =
      itinerary.results.length === 1
        ? "Your stop looks good. You're clear to go."
        : `All ${itinerary.results.length} stops look good. You're clear to go.`;
  } else if (openIssues === 0) {
    summaryLine = `${foundCount} conflict${foundCount === 1 ? '' : 's'} found. ${fixedCount} fixed. All clear.`;
  } else {
    summaryLine = `${foundCount} conflict${foundCount === 1 ? '' : 's'} found. ${fixedCount} fixed. ${openIssues} still ${openIssues === 1 ? 'needs' : 'need'} your choice.`;
  }

  function loadDemo() {
    setDate(DEMO_DATE);
    setStops(DEMO_STOPS.map((stop) => ({ ...stop })));
    setHolidayDate(null);
    setFixes([]);
    setIsDemo(true);
  }

  function loadSample() {
    setDate(SAMPLE_DATE);
    setStops(SAMPLE_STOPS.map((stop) => ({ ...stop })));
    setHolidayDate(null);
    setFixes([]);
    setIsDemo(false);
  }

  function clearDay() {
    setStops([]);
    setFixes([]);
  }

  function handleDateChange(value: string) {
    if (!isValidDateString(value)) return;
    setDate(value);
    setHolidayDate(null);
    setFixes([]);
    setIsDemo(false);
  }

  function handleHolidayToggle(checked: boolean) {
    setHolidayDate(checked ? previousDay : null);
  }

  function updateStop(stopId: string, patch: { start?: string; durationMin?: number }) {
    setStops((prev) => prev.map((stop) => (stop.id === stopId ? { ...stop, ...patch } : stop)));
  }

  function removeStop(stopId: string) {
    setStops((prev) => prev.filter((stop) => stop.id !== stopId));
  }

  function addPlace(place: Place) {
    const id = `stop-${nextStopId.current}`;
    nextStopId.current += 1;
    setStops((prev) => [
      ...prev,
      { id, placeId: place.id, start: nextDefaultStart(prev), durationMin: place.suggestedMinutes },
    ]);
  }

  function applySuggestion(stopId: string, suggestion: SwapSuggestion) {
    const result = itinerary.results.find((item) => item.stop.id === stopId);
    if (!result) return;
    const { stop, place } = result;

    const snapshot = { stops: stops.map((item) => ({ ...item })), date, holidayDate };
    let newStops = stops.map((item) => ({ ...item }));
    let newDate = date;
    let newHolidayDate = holidayDate;
    let afterPlace = place;
    let afterStart = stop.start;
    let afterCheck = result.check;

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
      newHolidayDate = null;
      if (suggestion.newStart) {
        afterStart = suggestion.newStart;
        newStops = newStops.map((item) =>
          item.id === stopId ? { ...item, start: suggestion.newStart as string } : item,
        );
      }
      afterCheck = checkStop(place, newDate, afterStart, stop.durationMin, new Set());
    } else {
      return;
    }

    const fixId = `fix-${nextFixId.current}`;
    nextFixId.current += 1;

    const nextFix: FixRecord = {
      id: fixId,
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
        date: newDate,
        start: afterStart,
        placeId: afterPlace.id,
        verdict: afterCheck.verdict,
        headline: afterCheck.headline,
      },
      undo: snapshot,
    };

    setStops(newStops);
    setDate(newDate);
    setHolidayDate(newHolidayDate);
    if (newDate !== date) {
      // Moving to another day resets the fix history to this single, clear step.
      setIsDemo(false);
      setFixes([nextFix]);
    } else {
      setFixes((prev) => [...prev, nextFix]);
    }
  }

  function undoLastFix() {
    if (fixes.length === 0) return;
    const last = fixes[fixes.length - 1];
    setStops(last.undo.stops);
    setDate(last.undo.date);
    setHolidayDate(last.undo.holidayDate);
    setFixes(fixes.slice(0, -1));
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
        <span className="brand-sub">by Korea Travel Hacks · Your Korean friend, checking your plans.</span>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <p className="eyebrow">AWS Amplify Your Ideas · #commercial-potential</p>
          <h1 id="hero-title">Catch the mistakes before they cost you a day in Seoul.</h1>
          <p className="lede">
            Before you head out, let&apos;s check your Seoul plans. Add your stops and arrival times —
            we check them against official hours, holiday rules, last-entry times and restricted
            zones. Then we re-check the backup plan too.
          </p>

          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-demo" onClick={loadDemo}>
              Try a Tuesday in Seoul
            </button>

            <label className="switch" htmlFor="holiday-toggle">
              <input
                id="holiday-toggle"
                type="checkbox"
                checked={holidayActive}
                onChange={(event) => handleHolidayToggle(event.target.checked)}
              />
              <span className="switch-track" aria-hidden="true">
                <span className="switch-thumb" />
              </span>
              <span className="switch-label">
                {isTuesday ? 'Monday before is a public holiday' : 'Day before is a public holiday'}
              </span>
            </label>
          </div>

          <p className="hero-hint" data-testid="demo-hint">
            {holidayActive
              ? `Simulated public holiday: ${formatDateLong(holidayDate)}. Palace closures shift to the next non-holiday.`
              : isDemo
                ? 'Now flip “Monday before is a public holiday” — and watch what happens to the backup plan.'
                : 'Loads Tuesday, Jan 5, 2027 — a normal winter Tuesday. Then flip the toggle and watch the backup plan break.'}
          </p>
        </section>

        {failedBackup ? (
          <section className="aha" role="status" aria-live="polite" data-testid="aha-banner">
            <p className="aha-kicker">The aha moment</p>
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
            {holidayActive ? (
              <span className="chip chip-holiday">
                Public holiday: {formatMonthDayWithWeekday(holidayDate)}
              </span>
            ) : null}
          </div>
          <div className="day-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={loadSample}>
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
          </div>
          <p className="summary-line" data-testid="summary-line">
            {summaryLine}
          </p>
        </section>

        <BeforeAfter fixes={fixes} liveResults={itinerary.results} onUndoLast={undoLastFix} />

        <section className="itinerary" id="day" aria-label="Your day">
          <div className="itinerary-head">
            <div>
              <p className="section-kicker">Itinerary check + Smart Swap</p>
              <h2>Your day — {formatDateLong(date)}</h2>
            </div>
            <span className="stop-count">
              {itinerary.results.length} / {PLACES.length} verified places
            </span>
          </div>

          {itinerary.results.length === 0 ? (
            <div className="empty-day">
              <p>Your day is empty. Add a verified place below, or load the Tuesday demo.</p>
              <button type="button" className="btn btn-primary" onClick={loadDemo}>
                Try a Tuesday in Seoul
              </button>
            </div>
          ) : (
            <div className="stop-list">
              {itinerary.results.map((result) => (
                <StopCard
                  key={result.stop.id}
                  result={result}
                  onUpdateStop={updateStop}
                  onRemoveStop={removeStop}
                  onApplySuggestion={applySuggestion}
                />
              ))}
            </div>
          )}
        </section>

        <PlacePicker usedPlaceIds={usedPlaceIds} onAdd={addPlace} />

        <HowItWorks />
      </main>

      <footer className="site-footer">
        <p>
          <strong>Seoul PlanCheck</strong> · Built for the AWS Amplify Your Ideas competition
          (#commercial-potential).
        </p>
        <p>
          Data verified 2026-12-21 to 2026-12-22 (Asia/Seoul). Not affiliated with any venue — always
          check the official link in each receipt before you go.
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
