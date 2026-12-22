import type { StopResult } from '../engine/types';
import type { FixRecord, FixSnapshot } from '../uiTypes';
import { formatDateShort, formatTime12 } from '../engine/time';
import { verdictLabel, verdictSymbol } from '../engine/checkPlace';
import { getPlace } from '../data/places';

interface BeforeAfterProps {
  fixes: FixRecord[];
  liveResults: StopResult[];
  onUndoLast: () => void;
}

function Snapshot({
  snapshot,
  label,
}: {
  snapshot: FixSnapshot;
  label: 'Before' | 'After';
}) {
  const place = getPlace(snapshot.placeId);
  return (
    <div className={`snapshot snapshot-${label.toLowerCase()} verdict-${snapshot.verdict.toLowerCase()}`}>
      <span className="snapshot-label">{label}</span>
      <p className="snapshot-when">
        {formatDateShort(snapshot.date)} · {formatTime12(snapshot.start)}
      </p>
      <p className="snapshot-place">{place.name}</p>
      <p className="snapshot-verdict">
        {verdictSymbol(snapshot.verdict)} {verdictLabel(snapshot.verdict)}
      </p>
      <p className="snapshot-headline">{snapshot.headline}</p>
    </div>
  );
}

export function BeforeAfter({ fixes, liveResults, onUndoLast }: BeforeAfterProps) {
  if (fixes.length === 0) return null;

  return (
    <section className="before-after" aria-label="Before and after timeline" data-testid="before-after">
      <div className="before-after-head">
        <div>
          <p className="section-kicker">Your fixes</p>
          <h2>Before → After</h2>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={onUndoLast}>
          Undo last fix
        </button>
      </div>

      <ol className="fix-list">
        {[...fixes].reverse().map((fix) => {
          const live = liveResults.find((result) => result.stop.id === fix.stopId);
          const liveChanged = live !== undefined && live.check.verdict !== fix.after.verdict;
          return (
            <li key={fix.id} className="fix-item">
              <div className="fix-pair">
                <Snapshot snapshot={fix.before} label="Before" />
                <span className="fix-arrow" aria-hidden="true">
                  →
                </span>
                <Snapshot snapshot={fix.after} label="After" />
              </div>
              {live && liveChanged ? (
                <p className="fix-live-warning">
                  <strong>Re-checked with the current day:</strong> {verdictSymbol(live.check.verdict)}{' '}
                  {verdictLabel(live.check.verdict)} — {live.check.headline}. The score above shows the
                  moment you applied this fix.
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
