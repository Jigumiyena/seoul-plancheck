import { formatDateLong, formatMonthDayWithWeekday } from '../engine/time';

export type TrioCheckTone = 'bad' | 'warn' | 'good' | 'idle';

interface DayTrioProps {
  date: string;
  stopCount: number;
  /** Short live verdict word for the third cell: "2 closed" · "All clear" · "—". */
  checkText: string;
  checkTone: TrioCheckTone;
  editorOpen: boolean;
  onDateChange: (value: string) => void;
  onOpenEditor: () => void;
  onCheck: () => void;
}

/**
 * v3.4 first fold — the whole input is ONE row of three cells (Date · Stops · Check),
 * modelled on the @nova_branding2016 slide 3 reference:
 *   - Date  : tap anywhere → the phone's own date picker (transparent native input)
 *   - Stops : tap → opens the day editor (paste, search, examples)
 *   - Check : live count from the rule engine ("2 closed", "All clear")
 * No badges, hints or secondary controls live here.
 */
export function DayTrio({
  date,
  stopCount,
  checkText,
  checkTone,
  editorOpen,
  onDateChange,
  onOpenEditor,
  onCheck,
}: DayTrioProps) {
  return (
    <div className="trio" data-testid="day-trio" role="group" aria-label="Your day at a glance">
      <label className="trio-cell trio-date">
        <span className="trio-k">Date</span>
        <span className="trio-v" data-testid="trio-date">
          {formatMonthDayWithWeekday(date)}
        </span>
        <input
          id="visit-date"
          data-testid="visit-date"
          className="trio-date-input"
          type="date"
          value={date}
          aria-label="Visit date"
          aria-describedby="visit-date-long"
          onChange={(event) => {
            if (event.target.value) onDateChange(event.target.value);
          }}
        />
        <span className="trio-go" aria-hidden="true">
          ›
        </span>
        <span id="visit-date-long" className="sr-only">
          {formatDateLong(date)}
        </span>
      </label>

      <button
        type="button"
        className="trio-cell trio-stops"
        data-testid="stops-cell"
        aria-expanded={editorOpen}
        aria-controls="edit-day"
        onClick={onOpenEditor}
      >
        <span className="trio-k">Stops</span>
        <span className="trio-v" data-testid="trio-stops">
          {stopCount}
        </span>
        <span className="trio-go" aria-hidden="true">
          ›
        </span>
        <span className="sr-only"> Edit your day</span>
      </button>

      <button
        type="button"
        className={`trio-cell trio-check tone-${checkTone}`}
        data-testid="trio-check-cell"
        onClick={onCheck}
      >
        <span className="trio-k">Check</span>
        <span className="trio-v" data-testid="trio-check">
          {checkText}
        </span>
      </button>
    </div>
  );
}
