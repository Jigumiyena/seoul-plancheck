import { checkItinerary } from '../engine/checkItinerary';
import { checkStop } from '../engine/checkPlace';
import { buildHolidaySet } from '../data/holidays2027';
import { getPlace } from '../data/places';
import { HOLIDAY_DEMO_DATE, HOLIDAY_DEMO_STOPS } from '../data/itinerary';
import { addDays, formatMonthDayWithWeekday } from '../engine/time';

interface Evidence {
  place: string;
  when: string;
  verdict: string;
  why: string;
}

/**
 * Runs the same rule engine on the real 2027 example day (Tue, Mar 2 — the day
 * after 삼일절) and takes the first closed stop. Computed once at module load:
 * the data is static, so the card can never drift from the engine.
 */
function buildEvidence(): Evidence | null {
  const holidays = buildHolidaySet(HOLIDAY_DEMO_DATE, false, addDays(HOLIDAY_DEMO_DATE, -1));
  const itinerary = checkItinerary(HOLIDAY_DEMO_STOPS, HOLIDAY_DEMO_DATE, holidays);
  const closed = itinerary.results.find((result) => result.check.verdict === 'CLOSED');
  if (!closed) return null;
  const backup = itinerary.failedBackups[0];
  const backupPlace = backup ? getPlace(backup.rejectedPlaceId) : undefined;
  // Short headline of the backup's own check (e.g. "Monday's closure moved to Tuesday")
  const backupCheck = backupPlace
    ? checkStop(backupPlace, HOLIDAY_DEMO_DATE, '10:00', 60, holidays)
    : null;
  const why =
    backup && backupCheck
      ? `${closed.check.headline}. Its usual backup, ${backup.rejectedName}, is closed too — ${backupCheck.headline}.`
      : `${closed.check.headline}.`;
  return {
    place: closed.place.name,
    when: formatMonthDayWithWeekday(HOLIDAY_DEMO_DATE),
    verdict: 'CLOSED',
    why,
  };
}

const EVIDENCE = buildEvidence();

/**
 * v3.4 evidence section — one real, computed check (no testimonials, no invented quotes):
 * "Gyeongbokgung Palace · Tue, Mar 2 → CLOSED". One tap loads that day and scrolls to the result.
 */
export function EvidenceCard({ onTry }: { onTry: () => void }) {
  if (!EVIDENCE) return null;

  return (
    <>
      <h2 id="evidence-title" className="evidence-title">
        See a real check
      </h2>
      <button type="button" className="evidence-card" data-testid="evidence-card" onClick={onTry}>
        <span className="ev-top">
          <span className="ev-what">
            <span className="ev-place">{EVIDENCE.place}</span>
            <span className="ev-when">{EVIDENCE.when}</span>
          </span>
          <span className="ev-verdict">{EVIDENCE.verdict}</span>
        </span>
        <span className="ev-why">{EVIDENCE.why}</span>
        <span className="ev-cta">Try this day →</span>
      </button>
    </>
  );
}
