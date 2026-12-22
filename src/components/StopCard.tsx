import type { StopResult, SwapSuggestion, Verdict } from '../engine/types';
import { formatTime12, fromMinutes, toMinutes } from '../engine/time';
import { verdictLabel, verdictSymbol } from '../engine/checkPlace';
import { Receipt } from './Receipt';

const DURATIONS = [30, 45, 60, 75, 90, 120];

interface StopCardProps {
  result: StopResult;
  onUpdateStop: (stopId: string, patch: { start?: string; durationMin?: number }) => void;
  onRemoveStop: (stopId: string) => void;
  onApplySuggestion: (stopId: string, suggestion: SwapSuggestion) => void;
}

function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function suggestionKindLabel(kind: SwapSuggestion['kind']): string {
  switch (kind) {
    case 'place':
      return 'Similar experience';
    case 'time':
      return 'Same place · new time';
    case 'day':
      return 'Move the day';
  }
}

function verdictClass(verdict: Verdict): string {
  return `verdict-${verdict.toLowerCase()}`;
}

export function StopCard({ result, onUpdateStop, onRemoveStop, onApplySuggestion }: StopCardProps) {
  const { stop, place, check, recommendation } = result;
  const endTime = fromMinutes(toMinutes(stop.start) + stop.durationMin);
  const isIssue = check.verdict !== 'GO';
  const shiftedRejections = recommendation.rejected.filter(
    (item) => item.check.code === 'CLOSED_SHIFTED_HOLIDAY',
  );

  return (
    <article
      className={`stop-card ${verdictClass(check.verdict)}`}
      data-testid={`stop-${stop.id}`}
      data-verdict={check.verdict}
    >
      <div className="stop-top">
        <div className="stop-when">
          <label className="time-field">
            <span>Arrive</span>
            <input
              type="time"
              value={stop.start}
              aria-label={`Arrival time at ${place.name}`}
              onChange={(event) => {
                if (event.target.value) onUpdateStop(stop.id, { start: event.target.value });
              }}
            />
          </label>
          <label className="duration-field">
            <span>Stay</span>
            <select
              value={stop.durationMin}
              aria-label={`Duration at ${place.name}`}
              onChange={(event) => onUpdateStop(stop.id, { durationMin: Number(event.target.value) })}
            >
              {DURATIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </label>
          <span className="until">until {formatTime12(endTime)}</span>
        </div>

        <div className="stop-heading">
          <div>
            <h3>
              {place.name} <span className="ko" lang="ko">{place.koreanName}</span>
            </h3>
            <p className="stop-meta">
              {categoryLabel(place.category)} · {place.area}
            </p>
          </div>
          <div className="stop-heading-right">
            <span className={`verdict-badge ${verdictClass(check.verdict)}`}>
              {verdictSymbol(check.verdict)} {verdictLabel(check.verdict)}
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remove ${place.name} from the day`}
              onClick={() => onRemoveStop(stop.id)}
            >
              ×
            </button>
          </div>
        </div>
      </div>

      <div className="stop-verdict">
        <p className="stop-headline">{check.headline}</p>
        <p className="stop-reason">{check.reason}</p>
        <div className="stop-chips">
          {check.badge ? <span className="flag-badge">{check.badge}</span> : null}
          {place.fineKrw ? (
            <span className="fine-chip">Fine up to ₩{place.fineKrw.toLocaleString('en-US')}</span>
          ) : null}
          <a
            className="map-link"
            href={`https://map.naver.com/p/search/${encodeURIComponent(place.mapQuery)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open map for ${place.name} (opens in a new tab)`}
          >
            Open map ↗
          </a>
        </div>
      </div>

      {isIssue ? (
        <div className="swap-panel" data-testid={`swap-${stop.id}`}>
          <p className="swap-title">
            <span aria-hidden="true">↺</span> Smart Swap — fix this stop
          </p>

          {recommendation.suggestions.length > 0 ? (
            <ul className="suggestion-list">
              {recommendation.suggestions.map((suggestion, index) => (
                <li
                  key={`${suggestion.kind}-${suggestion.placeId ?? suggestion.newStart ?? suggestion.newDate ?? index}`}
                  className="suggestion"
                >
                  <div className="suggestion-body">
                    <span className="suggestion-kind">{suggestionKindLabel(suggestion.kind)}</span>
                    <p className="suggestion-headline">{suggestion.headline}</p>
                    <p className="suggestion-reason">{suggestion.reason}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-apply"
                    onClick={() => onApplySuggestion(stop.id, suggestion)}
                  >
                    {suggestion.kind === 'place'
                      ? 'Swap'
                      : suggestion.kind === 'time'
                        ? 'Apply time'
                        : 'Check that day'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="suggestion-empty">
              No verified alternative works at this time. Try another time, or add a different place.
            </p>
          )}

          {recommendation.rejected.length > 0 ? (
            shiftedRejections.length > 0 ? (
              <div className="rejected-box" data-testid={`rejected-${stop.id}`}>
                <p className="rejected-title">
                  Also checked on this date — {recommendation.rejected.length} did not work:
                </p>
                <ul className="rejected-list">
                  {recommendation.rejected.map((item) => (
                    <li key={item.place.id} className={verdictClass(item.check.verdict)}>
                      <div className="rejected-line">
                        <span className="rejected-name">{item.place.name}</span>
                        <span className={`verdict-badge small ${verdictClass(item.check.verdict)}`}>
                          {verdictSymbol(item.check.verdict)} {verdictLabel(item.check.verdict)}
                        </span>
                      </div>
                      <p className="rejected-reason">{item.check.headline}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <details className="rejected-details">
                <summary>Also checked on this date ({recommendation.rejected.length})</summary>
                <ul className="rejected-list">
                  {recommendation.rejected.map((item) => (
                    <li key={item.place.id} className={verdictClass(item.check.verdict)}>
                      <div className="rejected-line">
                        <span className="rejected-name">{item.place.name}</span>
                        <span className={`verdict-badge small ${verdictClass(item.check.verdict)}`}>
                          {verdictSymbol(item.check.verdict)} {verdictLabel(item.check.verdict)}
                        </span>
                      </div>
                      <p className="rejected-reason">{item.check.headline}</p>
                    </li>
                  ))}
                </ul>
              </details>
            )
          ) : null}
        </div>
      ) : null}

      <details className="receipt-details">
        <summary>Why this changed · Check the source</summary>
        <Receipt place={place} check={check} />
      </details>
    </article>
  );
}
