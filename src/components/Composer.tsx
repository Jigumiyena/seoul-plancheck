import { useMemo, useState } from 'react';
import { CITIES, getCity, isCityLive } from '../data/cities';
import type { CityId } from '../data/cities';
import { PLACES } from '../data/places';
import { searchPlaces } from '../data/placeSearch';
import type { Place } from '../engine/types';
import { PASTE_EXAMPLE } from '../engine/pasteItinerary';
import type { PasteParseResult } from '../engine/pasteItinerary';
import { formatDateISO, formatDateShort, quickDatesInSeoul } from '../engine/time';

export type PresetKind = 'holiday' | 'tuesday' | 'concierge' | 'sample';

interface HolidayInfo {
  name: string;
  koreanName: string;
}

interface ComposerProps {
  /* Visit date (shown here with the unambiguous ISO readout + one-tap chips) */
  date: string;
  dateLabel: string;
  dateIso: string;
  prevDateLabel: string;
  onDateChange: (value: string) => void;
  holidayToday: HolidayInfo | null;
  holidayPrev: HolidayInfo | null;
  simulatePrevHoliday: boolean;
  onHolidayToggle: (checked: boolean) => void;
  holidayCovered: boolean;
  onClearDay: () => void;
  /* City + holiday test options */
  cityId: CityId;
  onCityChange: (cityId: CityId) => void;
  /* Paste box (controlled by App so the main CTA can load it) */
  text: string;
  onTextChange: (value: string) => void;
  result: PasteParseResult;
  onCheck: () => void;
  onClose: () => void;
  onLoadPreset: (preset: PresetKind) => void;
  /** Quick-add: add one verified place straight from the bilingual search. */
  onAddPlace: (place: Place) => void;
  usedPlaceIds: string[];
  /** The currently displayed example, used only for aria-pressed on the preset buttons. */
  activePreset: string;
  /** Short explanation of the current example / shared day (shown only when editing). */
  hint: string;
}

const PLACE_NAMES: Record<string, string> = Object.fromEntries(
  PLACES.map((place) => [place.id, place.name]),
);

/** Short 3-line placeholder that fits the compact paste box (full example lives in the paste engine). */
const PASTE_PLACEHOLDER = PASTE_EXAMPLE.split('\n').slice(0, 3).join('\n');

const QUICK_DATE_CHIPS: { key: 'today' | 'tomorrow' | 'thisSat'; label: string; testId: string }[] = [
  { key: 'today', label: 'Today', testId: 'date-chip-today' },
  { key: 'tomorrow', label: 'Tomorrow', testId: 'date-chip-tomorrow' },
  { key: 'thisSat', label: 'This Sat', testId: 'date-chip-this-sat' },
];

/**
 * v3.4 day editor — the only place where the day gets edited.
 * It is hidden until the visitor taps the "Stops" cell on the first screen.
 * Everything that used to crowd the hero (paste box, quick-add, examples,
 * date chips, city selector, holiday test switch, clear day) lives here.
 */
export function Composer({
  date,
  dateLabel,
  dateIso,
  prevDateLabel,
  onDateChange,
  holidayToday,
  holidayPrev,
  simulatePrevHoliday,
  onHolidayToggle,
  holidayCovered,
  onClearDay,
  cityId,
  onCityChange,
  text,
  onTextChange,
  result,
  onCheck,
  onClose,
  onLoadPreset,
  onAddPlace,
  usedPlaceIds,
  activePreset,
  hint,
}: ComposerProps) {
  const [quickQuery, setQuickQuery] = useState('');
  const [quickStatus, setQuickStatus] = useState<string | null>(null);
  const city = getCity(cityId) ?? CITIES[0];
  const hasText = text.trim().length > 0;
  const canCheck = !hasText || result.matchedCount > 0;

  // "Today / Tomorrow / This Sat" are always the Asia/Seoul calendar dates.
  const quickDates = quickDatesInSeoul();

  // v3.3.1 bilingual quick-add: 1 compact search over the 32 verified places.
  const quickMatches = useMemo(
    () => (quickQuery.trim() ? searchPlaces(quickQuery, { limit: 6 }) : []),
    [quickQuery],
  );

  function handleQuickAdd(place: Place) {
    onAddPlace(place);
    setQuickQuery('');
    setQuickStatus(`${place.name} added to your day.`);
  }

  return (
    <div className="composer" data-testid="composer">
      <div className="editor-head">
        <div>
          <h2 className="editor-title" id="editor-title">
            Edit your day
          </h2>
          <p className="editor-sub">
            <span className="date-iso" data-testid="date-iso">
              {dateIso}
            </span>{' '}
            <span className="date-long" data-testid="date-label">
              {dateLabel}
            </span>
          </p>
        </div>
        <button type="button" className="editor-done" data-testid="editor-done" onClick={onClose}>
          Done
        </button>
      </div>

      <p className="editor-hint-line" data-testid="demo-hint">
        {hint}
      </p>

      {/* When */}
      <section className="editor-block" aria-label="When you go">
        <div className="date-chips" role="group" aria-label="Quick date picks (Asia/Seoul)">
          {QUICK_DATE_CHIPS.map((chip) => {
            const value = quickDates[chip.key];
            return (
              <button
                key={chip.key}
                type="button"
                className="date-chip"
                data-testid={chip.testId}
                aria-pressed={date === value}
                onClick={() => onDateChange(value)}
              >
                {chip.label}
                <span className="date-chip-day"> {formatDateShort(value)}</span>
              </button>
            );
          })}
        </div>
        <span id="date-iso-readout" className="sr-only">
          Selected date {formatDateISO(date)}
        </span>
        {holidayToday || holidayPrev || simulatePrevHoliday || !holidayCovered ? (
          <div className="day-chips">
            {holidayToday ? (
              <span className="chip chip-holiday" data-testid="holiday-chip">
                Public holiday: {holidayToday.name} ({holidayToday.koreanName})
              </span>
            ) : null}
            {holidayPrev ? (
              <span className="chip chip-holiday" data-testid="prev-holiday-chip">
                Day before is a holiday: {holidayPrev.koreanName} ({prevDateLabel}) — closure shift
                applies
              </span>
            ) : null}
            {simulatePrevHoliday ? (
              <span className="chip chip-holiday" data-testid="simulated-holiday-chip">
                Simulated holiday: {prevDateLabel}
              </span>
            ) : null}
            {!holidayCovered ? (
              <span className="chip chip-warn" data-testid="holiday-coverage-chip">
                Holiday data: 2027 only
              </span>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Paste */}
      <section className="editor-block" aria-label="Paste your day">
        <label htmlFor="paste-day" className="editor-label">
          Paste your day <span className="editor-label-hint">one stop per line, with a time</span>
        </label>
        <textarea
          id="paste-day"
          className="paste-input"
          data-testid="paste-input"
          rows={3}
          spellCheck={false}
          value={text}
          placeholder={PASTE_PLACEHOLDER}
          aria-describedby={hasText ? 'match-summary-line' : undefined}
          onChange={(event) => onTextChange(event.target.value)}
        />

        {hasText ? (
          <div className="match-block" data-testid="match-block" role="status" aria-live="polite">
            <p className="match-line" data-testid="match-summary" id="match-summary-line">
              {result.matchedCount > 0 ? (
                <span className="match-ok" data-testid="match-count">
                  {result.matchedCount} of {result.totalCandidates} matched
                </span>
              ) : (
                <span className="match-warn">0 of {result.totalCandidates} matched</span>
              )}
              {result.uncovered.length > 0 ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="match-warn" data-testid="uncovered-count">
                    {result.uncovered.length} not covered
                  </span>
                </>
              ) : null}
              {result.matchedCount > 0 ? (
                <span className="match-hint"> — press Check my day to load it</span>
              ) : null}
            </p>

            {result.stops.length > 0 ? (
              <ul className="match-list" aria-label="Matched verified stops">
                {result.stops.map((stop) => (
                  <li key={stop.placeId} className="match-item">
                    <span className="match-time">{stop.timeGiven ? stop.start : `${stop.start} ~`}</span>
                    <span className="match-name">{PLACE_NAMES[stop.placeId] ?? stop.placeId}</span>
                    <span className="match-dur">{stop.durationMin} min</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {result.uncovered.length > 0 ? (
              <div className="not-covered" data-testid="not-covered">
                <p>
                  <strong>Not covered ({result.uncovered.length}):</strong> kept as notes and not checked.
                  Our verified dataset has 32 Seoul places — no restaurants, cafés, shops or hotels yet.
                </p>
                <ul>
                  {result.uncovered.map((line) => (
                    <li key={`u-${line.lineNo}`}>{line.raw}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Quick add */}
      <section className="editor-block" aria-label="Add a place">
        <label className="quick-add-label" htmlFor="quick-add-input">
          Add a place <span className="quick-add-hint">English or 한국어</span>
        </label>
        <div className="quick-add-field">
          <input
            id="quick-add-input"
            type="search"
            data-testid="quick-add-input"
            className="quick-add-input"
            autoComplete="off"
            spellCheck={false}
            placeholder="경복궁 · Gyeongbokgung · N tower · 명동 · bukchon"
            value={quickQuery}
            onChange={(event) => {
              setQuickQuery(event.target.value);
              if (quickStatus) setQuickStatus(null);
            }}
          />
        </div>
        {quickQuery.trim() ? (
          <div className="quick-add-panel" data-testid="quick-add-panel">
            {quickMatches.length > 0 ? (
              <ul
                className="quick-add-results"
                data-testid="quick-add-results"
                aria-label="Matching verified places"
              >
                {quickMatches.map((place) => {
                  const inDay = usedPlaceIds.includes(place.id);
                  const body = (
                    <>
                      <span className="quick-add-text">
                        <span className="quick-add-name">
                          {place.name}{' '}
                          <span className="ko" lang="ko">
                            {place.koreanName}
                          </span>
                        </span>
                        <span className="quick-add-meta">{place.area}</span>
                      </span>
                      {inDay ? (
                        <span className="quick-add-btn quick-add-btn-used">In your day</span>
                      ) : (
                        <span className="quick-add-btn" aria-hidden="true">
                          + Add
                        </span>
                      )}
                    </>
                  );
                  return (
                    <li key={place.id}>
                      {inDay ? (
                        <div className="quick-add-item is-used" data-testid={`quick-add-${place.id}`}>
                          {body}
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="quick-add-item"
                          data-testid={`quick-add-${place.id}`}
                          onClick={() => handleQuickAdd(place)}
                        >
                          {body}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="quick-add-empty" data-testid="quick-add-empty">
                No verified place matches “{quickQuery.trim()}”. Not covered: restaurants, cafés, shops
                and hotels.
              </p>
            )}
          </div>
        ) : null}
        {quickStatus ? (
          <p className="quick-add-status" role="status" data-testid="quick-add-status">
            {quickStatus}
          </p>
        ) : null}
      </section>

      {/* Examples */}
      <section className="editor-block" aria-label="Example days">
        <p className="preset-label">Or load an example day</p>
        <div className="preset-links">
          <button
            type="button"
            className="preset-chip preset-chip-primary"
            data-testid="holiday-demo"
            aria-pressed={activePreset === 'holiday'}
            onClick={() => onLoadPreset('holiday')}
          >
            Holiday trap · Mar 2
          </button>
          <details className="more-examples" data-testid="more-examples">
            <summary className="preset-chip preset-more">More examples</summary>
            <div className="more-examples-list">
              <button
                type="button"
                className="preset-chip"
                data-testid="tuesday-demo"
                aria-pressed={activePreset === 'tuesday'}
                onClick={() => onLoadPreset('tuesday')}
              >
                Winter Tuesday · Jan 5
              </button>
              <button
                type="button"
                className="preset-chip"
                data-testid="sample-demo"
                aria-pressed={activePreset === 'sample'}
                onClick={() => onLoadPreset('sample')}
              >
                Clean Wednesday · Jan 6
              </button>
              <button
                type="button"
                className="preset-chip"
                data-testid="concierge-demo"
                aria-pressed={activePreset === 'concierge'}
                onClick={() => onLoadPreset('concierge')}
              >
                Hotel guest · 4 PM lock
              </button>
            </div>
          </details>
        </div>
      </section>

      <div className="editor-actions">
        <button
          type="button"
          className="v34-cta v34-cta-small"
          data-testid="check-my-day-editor"
          disabled={!canCheck}
          onClick={onCheck}
        >
          Check my day
        </button>
      </div>

      <div className="composer-foot">
        <details className="more-options">
          <summary>More options · city &amp; holiday test</summary>
          <div className="more-panel">
            <label className="city-field">
              <span className="more-field-label">City</span>
              <select
                className="city-select"
                data-testid="city-select"
                value={cityId}
                onChange={(event) => {
                  const next = event.target.value;
                  if (isCityLive(next)) onCityChange(next as CityId);
                }}
              >
                {CITIES.map((item) => (
                  <option key={item.id} value={item.id} disabled={item.status !== 'live'}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="city-caption" data-testid="city-caption">
              {city.status === 'live'
                ? `${city.name} only today: ${city.note}. Also coming soon: Busan · Gyeongju · Jeju (no verified data yet).`
                : `${city.name}: ${city.note}.`}
            </p>
            <label className="switch switch-inline" htmlFor="holiday-toggle">
              <input
                id="holiday-toggle"
                type="checkbox"
                checked={simulatePrevHoliday}
                onChange={(event) => onHolidayToggle(event.target.checked)}
              />
              <span className="switch-track" aria-hidden="true">
                <span className="switch-thumb" />
              </span>
              <span className="switch-label">Simulate: the day before is a public holiday</span>
            </label>
            <p className="more-note">
              Test option only: pretends the previous day is a public holiday to show the closure shift
              rule. It is not a real holiday.
            </p>
          </div>
        </details>
        <button type="button" className="text-link danger-link clear-day" onClick={onClearDay}>
          Clear day
        </button>
      </div>
    </div>
  );
}
