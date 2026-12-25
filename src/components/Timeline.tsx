import { Fragment, useState } from 'react';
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
import { getPlace } from '../data/places';
import { Receipt } from './Receipt';
import { splitPlaceName } from '../ui/placeName';

const DURATIONS = [30, 45, 60, 75, 90, 120];

/** v3.3 traffic-light status words for the collapsed stop row. */
const STATUS_WORD: Record<Verdict, string> = {
  GO: 'Open',
  CAUTION: 'Check first',
  CLOSED: 'Closed',
};

const STATUS_DOT: Record<Verdict, string> = {
  GO: '🟢',
  CAUTION: '🟡',
  CLOSED: '🔴',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

function quickActionLabel(kind: SwapSuggestion['kind']): string {
  switch (kind) {
    case 'place':
      return 'Swap';
    case 'time':
      return 'Apply time';
    case 'day':
      return 'Check that day';
  }
}

function verdictClass(verdict: Verdict): string {
  return `verdict-${verdict.toLowerCase()}`;
}

/** "2027-01-01" → "Jan–Mar 2027" (for a planned-closure notice window). */
function monthRangeLabel(from: string, to: string): string {
  const fromYear = Number(from.slice(0, 4));
  const toYear = Number(to.slice(0, 4));
  const fromMonth = Number(from.slice(5, 7));
  const toMonth = Number(to.slice(5, 7));
  if (fromYear !== toYear) {
    return `${MONTHS[fromMonth - 1]} ${fromYear} – ${MONTHS[toMonth - 1]} ${toYear}`;
  }
  if (fromMonth === toMonth) return `${MONTHS[fromMonth - 1]} ${fromYear}`;
  return `${MONTHS[fromMonth - 1]}–${MONTHS[toMonth - 1]} ${fromYear}`;
}

/**
 * One short, plain line for the collapsed stop row.
 *  - Open stops: the published hours the visit fits inside.
 *  - Closed / check-first stops: the official headline, shortened when it is a planned notice.
 * The full reason stays one tap away in the expanded body.
 */
function shortReason(result: StopResult): string {
  const { check, place } = result;
  if (check.verdict === 'GO') {
    if (check.effectiveHours) {
      return `Open ${check.effectiveHours.opens}–${check.effectiveHours.closes} · your visit fits`;
    }
    if (check.window) return `Visitor window ${check.window.start}–${check.window.end} · fits`;
    if (place.hours.kind === 'always') return 'Open 24 hours · fits';
    return check.headline;
  }
  if (check.code === 'CLOSED_SPECIAL') {
    const special = place.specialClosures.find((item) => check.date >= item.from && check.date <= item.to);
    if (special) return `Planned closure · ${monthRangeLabel(special.from, special.to)}`;
  }
  return check.headline;
}

function LockIcon({ closed }: { closed: boolean }) {
  return (
    <svg
      className="lock-icon"
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="7" width="10" height="7" rx="1.6" />
      {closed ? <path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" /> : <path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.4-1" />}
    </svg>
  );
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

function Connector({
  prev,
  current,
  itinerary,
}: {
  prev: StopResult;
  current: StopResult;
  itinerary: ItineraryCheckResult;
}) {
  const overlap = findPairOverlap(itinerary, prev.stop.id, current.stop.id);
  if (overlap) {
    const barHeight = Math.max(14, Math.min(72, 8 + overlap.overlapMin));
    return (
      <li className="tl-connector tl-connector-overlap" data-testid={`overlap-${prev.stop.id}-${current.stop.id}`}>
        <span className="tl-connector-gutter" aria-hidden="true">
          !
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
          !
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

  const gapMin = toMinutes(current.stop.start) - (toMinutes(prev.stop.start) + prev.stop.durationMin);
  const estimate = getTransferEstimate(prev.place.id, current.place.id);
  return (
    <li className="tl-connector tl-connector-ok">
      <span className="tl-connector-gutter" aria-hidden="true">
        ↓
      </span>
      <p className="tl-connector-line">
        {gapMin} min gap · estimated transfer {estimate.rangeLabel}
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
  // v3.3: every stop starts as one scannable line (traffic light + time + name + one reason,
  // plus one prominent quick action when something needs fixing). Tapping the row opens the
  // full drawer: controls, alternatives and the verified-details receipt.
  const [open, setOpen] = useState(false);

  const quickCandidate = recommendation.suggestions[0];
  // Only a place or time suggestion becomes the one-tap button on the collapsed row
  // (a day-only move stays in the expanded drawer so the row never offers a blind jump).
  const quick = isIssue && quickCandidate && quickCandidate.kind !== 'day' ? quickCandidate : undefined;
  const quickAria = quick
    ? quick.kind === 'place' && quick.placeId
      ? `Swap: ${place.name} → ${getPlace(quick.placeId)?.name ?? 'the suggested place'}`
      : quick.kind === 'time' && quick.newStart
        ? `Apply time: start ${place.name} at ${quick.newStart}`
        : quickActionLabel(quick.kind)
    : undefined;

  const shiftedRejections = recommendation.rejected.filter(
    (item) => item.check.code === 'CLOSED_SHIFTED_HOLIDAY',
  );
  const lockPlace = Boolean(stop.lockPlace);
  const lockTime = Boolean(stop.lockTime);
  // v3.3.1: split long names into two crisp lines; an unsplit name shows its
  // Korean name as the muted second line instead.
  const nameParts = splitPlaceName(place.name);

  return (
    <article
      className={`tl-stop stop-card ${verdictClass(check.verdict)}${quick ? ' has-quick' : ''}${open ? ' is-open' : ''}`}
      data-testid={`stop-${stop.id}`}
      data-verdict={check.verdict}
    >
      <details
        className="stop-details"
        open={open}
        onToggle={(event) => {
          const nowOpen = event.currentTarget.open;
          if (nowOpen !== open) setOpen(nowOpen);
        }}
      >
        <summary className="stop-summary">
          <span className={`verdict-badge stop-status ${verdictClass(check.verdict)}`}>
            <span aria-hidden="true">{STATUS_DOT[check.verdict]}</span> {STATUS_WORD[check.verdict]}
          </span>
          <span className="stop-summary-time">{stop.start}</span>
          <span className="stop-summary-name" title={place.name}>
            <span className="stop-name-line1">{nameParts.primary}</span>{' '}
            <span className="stop-name-line2" lang={nameParts.secondary ? undefined : 'ko'}>
              {nameParts.secondary ?? place.koreanName}
            </span>
          </span>
          <span
            className={`stop-chevron${open ? ' is-open' : ''}`}
            role="img"
            aria-label={open ? `Hide details and source for ${place.name}` : `Show details and source for ${place.name}`}
          >
            ▾
          </span>

          <span className="stop-summary-reason">{shortReason(result)}</span>
        </summary>

        <div className="stop-body">
          <p className="stop-when-line">
            {stop.start}–{endTime} · {stop.durationMin} min · {place.koreanName} · {categoryLabel(place.category)} ·{' '}
            {place.area}
          </p>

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
              <button
                type="button"
                className="icon-btn stop-remove"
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
            <div className="stay-field" role="group" aria-label={`Duration at ${place.name}`}>
              <span className="stay-label" aria-hidden="true">
                Stay
              </span>
              <div className="stay-buttons">
                {DURATIONS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    className={`stay-btn${stop.durationMin === minutes ? ' stay-on' : ''}`}
                    aria-pressed={stop.durationMin === minutes}
                    aria-label={`${minutes} min`}
                    onClick={() => onUpdateStop(stop.id, { durationMin: minutes })}
                  >
                    {minutes}
                  </button>
                ))}
              </div>
            </div>
            <div className="lock-group" role="group" aria-label={`Lock ${place.name} for Fix my day`}>
              <button
                type="button"
                className={`lock-btn ${lockPlace ? 'lock-on' : ''}`}
                aria-pressed={lockPlace}
                aria-label={`Lock place: ${place.name}`}
                data-testid={`lock-place-${stop.id}`}
                onClick={() => onToggleLock(stop.id, 'place')}
              >
                <LockIcon closed={lockPlace} /> Lock place
              </button>
              <button
                type="button"
                className={`lock-btn ${lockTime ? 'lock-on' : ''}`}
                aria-pressed={lockTime}
                aria-label={`Lock time: ${place.name}`}
                data-testid={`lock-time-${stop.id}`}
                onClick={() => onToggleLock(stop.id, 'time')}
              >
                <LockIcon closed={lockTime} /> Lock time
              </button>
            </div>
          </div>
          {lockPlace || lockTime ? (
            <p className="lock-note">
              Fix my day will not change{' '}
              {lockPlace && lockTime ? 'this place or time' : lockPlace ? 'this place' : 'this date & time'}.
            </p>
          ) : null}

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
                        className="btn btn-secondary btn-apply"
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

          <div className="receipt-block">
            <p className="receipt-kicker">Verified details &amp; source</p>
            <Receipt place={place} check={check} />
          </div>
        </div>
      </details>

      {/* Outside <summary> on purpose: no focusable descendant inside the disclosure summary (WCAG).
          Its own clean bottom row keeps it clear of the place name at every width. */}
      {quick ? (
        <div className="stop-action-row">
          <button
            type="button"
            className="btn btn-swap quick-swap"
            data-testid={`quick-swap-${stop.id}`}
            aria-label={quickAria}
            onClick={() => onApplySuggestion(stop.id, quick)}
          >
            {quickActionLabel(quick.kind)}
          </button>
        </div>
      ) : null}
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
