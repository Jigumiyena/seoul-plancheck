import type { FixChangeStatus, FixRecord, FixSnapshot } from '../uiTypes';
import { formatDateShort, formatTime12 } from '../engine/time';
import { verdictLabel, verdictSymbol } from '../engine/checkPlace';
import { getPlace } from '../data/places';

interface BeforeAfterProps {
  records: FixRecord[];
  /** key = `${record.id}:${index}` */
  statuses: Record<string, FixChangeStatus>;
  onUndoLast: () => void;
}

function Snapshot({ snapshot, label }: { snapshot: FixSnapshot; label: 'Before' | 'After' }) {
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

function statusText(status: FixChangeStatus): string {
  switch (status) {
    case 'resolved':
      return '✓ Currently resolved';
    case 'invalidated':
      return '! Invalidated';
    case 'superseded':
      return 'Changed again later';
    case 'removed':
      return 'Stop removed';
  }
}

export function BeforeAfter({ records, statuses, onUndoLast }: BeforeAfterProps) {
  if (records.length === 0) return null;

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
        {[...records].reverse().map((record) => (
          <li key={record.id} className="fix-record" data-testid={`fix-record-${record.id}`}>
            <p className="fix-record-label">
              {record.label}
              {record.changes.length > 1 ? ` · ${record.changes.length} changes` : ''}
            </p>

            {record.summary ? (
              <p className="fix-summary" data-testid={`fix-summary-${record.id}`}>
                {record.summary.keptPlaceCount} of {record.summary.stopCount} places kept ·{' '}
                {record.summary.lockedKeptCount}/{record.summary.lockedTotal} locked kept ·{' '}
                {record.summary.totalShiftMin} min shifted · ₩
                {record.summary.addedCostKrw.toLocaleString('en-US')} added admission ·{' '}
                {record.summary.unresolvedCount} unresolved
              </p>
            ) : null}

            <ul className="fix-changes">
              {record.changes.map((change, index) => {
                const status = statuses[`${record.id}:${index}`] ?? 'resolved';
                return (
                  <li key={`${record.id}-${index}`} className={`fix-item fix-status-${status}`}>
                    <div className="fix-pair">
                      <Snapshot snapshot={change.before} label="Before" />
                      <span className="fix-arrow" aria-hidden="true">
                        →
                      </span>
                      <Snapshot snapshot={change.after} label="After" />
                    </div>
                    <p
                      className={`fix-status-line fix-status-line-${status}`}
                      data-testid={`fix-status-${record.id}-${index}`}
                    >
                      {statusText(status)}
                    </p>
                    {change.reason ? <p className="fix-reason">{change.reason}</p> : null}
                    {status === 'invalidated' ? (
                      <p className="fix-live-warning" data-testid={`invalidated-${record.id}-${index}`}>
                        <strong>Re-checked with the current day:</strong> this fix no longer works under the
                        current date or holiday rules, so it is <strong>not counted as fixed</strong>.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {record.unresolved && record.unresolved.length > 0 ? (
              <div className="unresolved-box" data-testid={`unresolved-${record.id}`}>
                <p className="unresolved-title">Unresolved — needs your choice</p>
                <ul className="unresolved-list">
                  {record.unresolved.map((item) => (
                    <li key={item.conflictId}>
                      <p className="unresolved-headline">{item.headline}</p>
                      <p className="unresolved-reason">{item.reason}</p>
                      {item.dayMove ? (
                        <p className="unresolved-daymove">
                          <span aria-hidden="true">↷</span> Day move suggestion: {item.dayMove.headline}
                        </p>
                      ) : null}
                      {item.suggestion ? (
                        <p
                          className="unresolved-suggestion"
                          data-testid={`unresolved-suggestion-${item.conflictId}`}
                        >
                          <span aria-hidden="true">💡</span> Suggestion (not applied):{' '}
                          <strong>{item.suggestion.headline}</strong> {item.suggestion.detail}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
