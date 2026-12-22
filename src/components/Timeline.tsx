import { Fragment } from 'react';
import type {
  ItineraryCheckResult,
  OverlapConflict,
  StopResult,
  SwapSuggestion,
  TransferConflict,
  Verdict,
} from '../engine/types';
import { fromMinutes, toMinutes } from '../engine/time';
import { verdictLabel, verdictSymbol } from '../engine/checkPlace';
import { getTransferEstimate } from '../data/transferTimes';
import { Receipt } from './Receipt';

const DURATIONS = [30, 45, 60, 75, 90, 120];

interface TimelineProps {
  itinerary: ItineraryCheckResult;
  onUpdateStop: (stopId: string, patch: { start?: string; durationMin?: number }) => void;
  onRemoveStop: (stopId: string) => void;
  onToggleLock: (stopId: string, lock: 'place' | 'time') => void;
  onApplySuggestion: (stopId: string, suggestion: SwapSuggestion) => void;
}

function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function suggestionKindLabel(kind: SwapSuggestion['kind']): string {
  switch (kind) {
    case 'place':
      return 'Similar experience · verified & unused';
    case 'time':
      return 'Same place · new time';
    case 'day':
      return 'Move the day';
  }
}

function verdictClass(verdict: Verdict): string {
  return `verdict-${verdict.toLowerCase()}`;
}

function findPairOverlap(
  itinerary: ItineraryCheckResult,
  prevId: string,
  nextId: string,
): OverlapConflict | undefined {
  return itinerary.overlaps.find((item) => item.aStopId === prevId && item.bStopId === nextId);
}

function findPairTransfer(
  itinerary: ItineraryCheckResult,
  prevId: string,
  nextId: string,
): TransferConflict | undefined {
  return itinerary.transferConflicts.find((item) => item.aStopId === prevId && item.bStopId === nextId);
}

function Connector({ prev, current, itinerary }: { prev: StopResult; current: StopResult; itinerary: ItineraryCheckResult }) {
  const overlap = findPairOverlap(itinerary, prev.stop.id, current.stop.id);
  if (overlap) {
    const barHeight = Math.max(14, Math.min(72, 8 + overlap.overlapMin));
    return (
      <li className="tl-connector tl-connector-overlap" data-testid={`overlap-${prev.stop.id}-${current.stop.id}`}>
        <span className="tl-connector-gutter" aria-hidden="true">
          ⚠
        </span>
        <div className="tl-connector-body">
          <div className="tl-overlap-bar" style={{ height: `${barHeight}px` }} aria-hidden="true">
            <span>{overlap.overlapMin} min overlap</span>
          </div>
          <p className="tl-connector-title">{overlap.headline}</p>
          <p className="tl-connector-text">{overlap.reason}</p>
        </div>
      </li>
    );
  }

  const transfer = findPairTransfer(itinerary, prev.stop.id, current.stop.id);
  if (transfer) {
    return (
      <li className="tl-connector tl-connector-short" data-testid={`transfer-${prev.stop.id}-${current.stop.id}`}>
        <span className="tl-connector-gutter" aria-hidden="true">
          ⚠
        </span>
        <div className="tl-connector-body">
          <div className="tl-short-bar" aria-hidden="true">
            <span>{transfer.shortfallMin} min short</span>
          </div>
          <p className="tl-connector-title">{transfer.headline}</p>
          <p className="tl-connector-text">{transfer.reason}</p>
        </div>
      </li>
    );
  }

  const gapMin =
    toMinutes(current.stop.start) - (toMinutes(prev.stop.start) + prev.stop.durationMin);
  const estimate = getTransferEstimate(prev.place.id, current.place.id);
  return (
    <li className="tl-connector tl-connector-ok">
      <span className="tl-connector-gutter" aria-hidden="true">
        ↓
      </span>
      <p className="tl-connector-line">
        {gapMin} min gap · estimated transfer {estimate.rangeLabel} <span className="est-tag">estimate</span>
        {gapMin >= estimate.minutes ? <span aria-hidden="true"> ✓</span> : null}
      </p>
    </li>
  );
}

function StopBlock({
  result,
  onUpdateStop,
  onRemoveStop,
  onToggleLock,
  onApplySuggestion,
}: {
  result: StopResult;
  onUpdateStop: TimelineProps['onUpdateStop'];
  onRemoveStop: TimelineProps['onRemoveStop'];
  onToggleLock: TimelineProps['onToggleLock'];
  onApplySuggestion: TimelineProps['onApplySuggestion'];
}) {
  const { stop, place, check, recommendation } = result;
  const endTime = fromMinutes(toMinutes(stop.start) + stop.durationMin);
  const isIssue = check.verdict !== 'GO';
  const shiftedRejections = recommendation.rejected.filter(
    (item) => item.check.code === 'CLOSED_SHIFTED_HOLIDAY',
  );
  const lockPlace = Boolean(stop.lockPlace);
  const lockTime = Boolean(stop.lockTime);

  return (
    <article
      className={`tl-stop stop-card ${verdictClass(check.verdict)}`}
      data-testid={`stop-${stop.id}`}
      data-verdict={check.verdict}
    >
      <div className="tl-gutter">
        <span className="tl-time">{stop.start}</span>
        <span className="tl-line" aria-hidden="true" />
        <span className="tl-end">{endTime}</span>
        <span className="tl-dur">{stop.durationMin} min</span>
      </div>

      <div className="tl-card">
        <div className="stop-heading">
          <div>
            <h3>
              {place.name}{' '}
              <span className="ko" lang="ko">
                {place.koreanName}
              </span>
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

        <div className="stop-controls">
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
          <div className="lock-group" role="group" aria-label={`Lock ${place.name} for Fix my day`}>
            <button
              type="button"
              className={`lock-btn ${lockPlace ? 'lock-on' : ''}`}
              aria-pressed={lockPlace}
              aria-label={`Lock place: ${place.name}`}
              data-testid={`lock-place-${stop.id}`}
              onClick={() => onToggleLock(stop.id, 'place')}
            >
              <span aria-hidden="true">{lockPlace ? '🔒' : '🔓'}</span> Lock place
            </button>
            <button
              type="button"
              className={`lock-btn ${lockTime ? 'lock-on' : ''}`}
              aria-pressed={lockTime}
              aria-label={`Lock time: ${place.name}`}
              data-testid={`lock-time-${stop.id}`}
              onClick={() => onToggleLock(stop.id, 'time')}
            >
              <span aria-hidden="true">{lockTime ? '🔒' : '🔓'}</span> Lock time
            </button>
          </div>
        </div>
        {lockPlace || lockTime ? (
          <p className="lock-note">
            🔒 Fix my day will not change{' '}
            {lockPlace && lockTime ? 'this place or time' : lockPlace ? 'this place' : 'this date & time'}.
          </p>
        ) : null}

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
      </div>
    </article>
  );
}

export function Timeline({
  itinerary,
  onUpdateStop,
  onRemoveStop,
  onToggleLock,
  onApplySuggestion,
}: TimelineProps) {
  return (
    <ol className="timeline" data-testid="timeline" aria-label="Your day, in time order">
      {itinerary.results.map((result, index) => (
        <Fragment key={result.stop.id}>
          {index > 0 ? (
            <Connector prev={itinerary.results[index - 1]} current={result} itinerary={itinerary} />
          ) : null}
          <li className="tl-item">
            <StopBlock
              result={result}
              onUpdateStop={onUpdateStop}
              onRemoveStop={onRemoveStop}
              onToggleLock={onToggleLock}
              onApplySuggestion={onApplySuggestion}
            />
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
