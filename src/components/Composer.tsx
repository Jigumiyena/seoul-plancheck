import { useMemo, useState } from 'react';
import { CITIES, getCity, isCityLive } from '../data/cities';
import type { CityId } from '../data/cities';
import { PLACES } from '../data/places';
import { PASTE_EXAMPLE, parsePasteItinerary } from '../engine/pasteItinerary';
import type { PasteParseResult } from '../engine/pasteItinerary';

export type PresetKind = 'holiday' | 'tuesday' | 'concierge' | 'sample';

interface ComposerProps {
  cityId: CityId;
  onCityChange: (cityId: CityId) => void;
  onUsePasted: (result: PasteParseResult) => void;
  onLoadPreset: (preset: PresetKind) => void;
  /** The currently displayed example, used only for aria-pressed on the preset links. */
  activePreset: string;
}

const PLACE_NAMES: Record<string, string> = Object.fromEntries(
  PLACES.map((place) => [place.id, place.name]),
);

/**
 * "Paste your day" composer (v3.2) — the single input surface of the page.
 * City selector, paste box, honest match report and the one primary button
 * (`Check my day`). Example days live here as quiet text links.
 */
export function Composer({ cityId, onCityChange, onUsePasted, onLoadPreset, activePreset }: ComposerProps) {
  const [text, setText] = useState('');
  const result = useMemo(() => parsePasteItinerary(text), [text]);
  const city = getCity(cityId) ?? CITIES[0];
  const hasText = text.trim().length > 0;
  const canCheck = result.matchedCount > 0;

  return (
    <section className="composer" aria-label="Check your day" data-testid="composer">
      <div className="composer-top">
        <label className="city-field">
          <span className="sr-only">City</span>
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
        <span className="composer-hint">Paste your day from ChatGPT, Notes or a Doc</span>
        <button
          type="button"
          className="text-link composer-failing"
          data-testid="holiday-demo"
          aria-pressed={activePreset === 'holiday'}
          onClick={() => onLoadPreset('holiday')}
        >
          See a failing day →
        </button>
      </div>

      <label className="sr-only" htmlFor="paste-day">
        Paste your day — one stop per line with a time
      </label>
      <textarea
        id="paste-day"
        className="paste-input"
        data-testid="paste-input"
        rows={5}
        spellCheck={false}
        value={text}
        placeholder={PASTE_EXAMPLE}
        onChange={(event) => setText(event.target.value)}
      />

      {hasText ? (
        <div className="match-block" data-testid="match-block" role="status" aria-live="polite">
          <p className="match-line" data-testid="match-summary">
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
              <span className="match-hint"> — check below, then press Check my day</span>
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
                <strong>Not covered ({result.uncovered.length}):</strong> kept as notes and not checked. Our
                verified dataset has 32 Seoul places — no restaurants, cafés, shops or hotels yet.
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

      <div className="composer-bottom">
        <div className="preset-links" aria-label="Example days">
          <span className="preset-label">Examples:</span>
          <button
            type="button"
            className="text-link"
            data-testid="sample-demo"
            aria-pressed={activePreset === 'sample'}
            onClick={() => onLoadPreset('sample')}
          >
            Clean Wednesday
          </button>
          <button
            type="button"
            className="text-link"
            data-testid="tuesday-demo"
            aria-pressed={activePreset === 'tuesday'}
            onClick={() => onLoadPreset('tuesday')}
          >
            Normal Tuesday
          </button>
          <button
            type="button"
            className="text-link"
            data-testid="concierge-demo"
            aria-pressed={activePreset === 'concierge'}
            onClick={() => onLoadPreset('concierge')}
          >
            Hotel guest
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary composer-go"
          data-testid="check-my-day"
          disabled={!canCheck}
          onClick={() => onUsePasted(result)}
        >
          Check my day
        </button>
      </div>

      <p className="city-caption" data-testid="city-caption">
        {city.status === 'live'
          ? `${city.name} only today: ${city.note}. Also coming soon: Busan · Gyeongju · Jeju (no verified data yet).`
          : `${city.name}: ${city.note}.`}
      </p>
    </section>
  );
}
