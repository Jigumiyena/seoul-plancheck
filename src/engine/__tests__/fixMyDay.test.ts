import { describe, expect, it } from 'vitest';
import { checkItinerary, fixMyDay, weekdayOf } from '../index';
import { buildHolidaySet } from '../../data/holidays2027';
import {
  CONCIERGE_DEMO_DATE,
  CONCIERGE_DEMO_STOPS,
  DEMO_DATE,
  DEMO_STOPS,
  HOLIDAY_DEMO_DATE,
  HOLIDAY_DEMO_STOPS,
} from '../../data/itinerary';

describe('2027 official holidays drive the holiday-shift demo (2027-03-02)', () => {
  it('2027-03-01 is a Monday and 2027-03-02 is a Tuesday', () => {
    expect(weekdayOf('2027-03-01')).toBe(1);
    expect(weekdayOf('2027-03-02')).toBe(2);
  });

  it('the real 2027 holiday set contains 삼일절 (2027-03-01)', () => {
    const holidays = buildHolidaySet('2027-03-02');
    expect(holidays.has('2027-03-01')).toBe(true);
  });

  it('Try a Tuesday after a Holiday: 5 stops, 2 closed, 3 go, backup fails', () => {
    const holidays = buildHolidaySet(HOLIDAY_DEMO_DATE);
    const result = checkItinerary(HOLIDAY_DEMO_STOPS, HOLIDAY_DEMO_DATE, holidays);
    expect(result.results).toHaveLength(5);
    expect(result.counts).toEqual({ go: 3, caution: 0, closed: 2 });
    expect(result.overlaps).toHaveLength(0);
    expect(result.transferConflicts).toHaveLength(0);
    expect(result.failedBackups.length).toBeGreaterThanOrEqual(2);
    expect(result.failedBackups[0].rejectedPlaceId).toBe('deoksugung');
    const git = result.results.find((r) => r.place.id === 'gyeongbokgung');
    expect(git?.check.code).toBe('CLOSED_WEEKDAY');
    const chang = result.results.find((r) => r.place.id === 'changdeokgung');
    expect(chang?.check.code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(chang?.check.shiftedFrom).toBe('2027-03-01');
  });

  it('Fix my day on the holiday demo swaps Gyeongbokgung to an unused museum and leaves Changdeokgung honestly Unresolved with a day-move suggestion', () => {
    const holidays = buildHolidaySet(HOLIDAY_DEMO_DATE);
    const fix = fixMyDay(HOLIDAY_DEMO_STOPS, HOLIDAY_DEMO_DATE, holidays);
    expect(fix.changes).toHaveLength(1);
    expect(fix.changes[0].stopId).toBe('holiday-1');
    expect(fix.changes[0].after.placeId).toBe('national-museum-of-korea');
    expect(fix.changes[0].after.start).toBe('09:30');
    expect(fix.after.conflicts).toHaveLength(1);
    expect(fix.after.overlaps).toHaveLength(0);
    expect(fix.after.transferConflicts).toHaveLength(0);
    expect(fix.unresolved).toHaveLength(1);
    expect(fix.unresolved[0].stopId).toBe('holiday-3');
    expect(fix.unresolved[0].dayMove?.date).toBe('2027-03-03');
    expect(fix.unresolved[0].dayMove?.start).toBe('13:30');
  });
});

describe('Fix my day replays time shifts before place swaps and re-validates the whole day', () => {
  it('fixes the normal Tuesday demo completely: no overlaps, no transfer shortfalls, no closures left', () => {
    const holidays = buildHolidaySet(DEMO_DATE);
    const fix = fixMyDay(DEMO_STOPS, DEMO_DATE, holidays);
    expect(fix.after.conflicts).toHaveLength(0);
    // Gyeongbokgung → Deoksugung (first unused alternative that is open on Tuesday).
    const first = fix.changes.find((c) => c.stopId === 'demo-1');
    expect(first?.after.placeId).toBe('deoksugung');
    // N Seoul Tower → Namsan Cable Car.
    const tower = fix.changes.find((c) => c.stopId === 'demo-5');
    expect(tower?.after.placeId).toBe('namsan-cable-car');
    // Cafe Dalgang is moved earlier to fit the 20:00 closing.
    const cafe = fix.changes.find((c) => c.stopId === 'demo-6');
    expect(cafe?.kind).toBe('time');
    expect(fix.after.results.find((r) => r.stop.id === 'demo-6')?.check.verdict).toBe('GO');
  });

  it('keeps a locked 4:00 PM stop untouched while fixing the concierge example in one click', () => {
    const holidays = buildHolidaySet(CONCIERGE_DEMO_DATE);
    const fix = fixMyDay(CONCIERGE_DEMO_STOPS, CONCIERGE_DEMO_DATE, holidays);
    expect(fix.after.conflicts).toHaveLength(0);
    expect(fix.unresolved).toHaveLength(0);
    expect(fix.changes).toHaveLength(2);
    expect(fix.lockedTotal).toBe(1);
    expect(fix.lockedKeptCount).toBe(1);
    const locked = fix.afterStops.find((s) => s.id === 'concierge-4');
    expect(locked?.placeId).toBe('namsangol-hanok-village');
    expect(locked?.start).toBe('16:00');
    expect(fix.changes.find((c) => c.stopId === 'concierge-1')?.after.placeId).toBe('deoksugung');
    expect(fix.changes.find((c) => c.stopId === 'concierge-3')?.after.placeId).toBe('namsan-cable-car');
  });

  it('never changes a stop locked for both place and time — it stays Unresolved', () => {
    const holidays = buildHolidaySet(HOLIDAY_DEMO_DATE);
    const locked = HOLIDAY_DEMO_STOPS.map((stop) =>
      stop.id === 'holiday-1' ? { ...stop, lockPlace: true, lockTime: true } : stop,
    );
    const fix = fixMyDay(locked, HOLIDAY_DEMO_DATE, holidays);
    const original = locked.find((s) => s.id === 'holiday-1');
    const finalStop = fix.afterStops.find((s) => s.id === 'holiday-1');
    expect(finalStop?.placeId).toBe(original?.placeId);
    expect(finalStop?.start).toBe(original?.start);
    expect(fix.changes.some((c) => c.stopId === 'holiday-1')).toBe(false);
    expect(fix.unresolved.some((u) => u.stopId === 'holiday-1')).toBe(true);
  });

  it('lockPlace keeps the place but allows a time fix', () => {
    const holidays = buildHolidaySet(DEMO_DATE);
    const locked = DEMO_STOPS.map((stop) =>
      stop.id === 'demo-6' ? { ...stop, lockPlace: true } : stop,
    );
    const fix = fixMyDay(locked, DEMO_DATE, holidays);
    const cafe = fix.afterStops.find((s) => s.id === 'demo-6');
    expect(cafe?.placeId).toBe('cafe-dalgang');
    expect(cafe?.start).not.toBe('19:30');
    expect(fix.after.results.find((r) => r.stop.id === 'demo-6')?.check.verdict).toBe('GO');
  });

  it('lockTime keeps 19:30 at Cafe Dalgang, so the closing-time conflict stays Unresolved', () => {
    const holidays = buildHolidaySet(DEMO_DATE);
    const locked = DEMO_STOPS.map((stop) =>
      stop.id === 'demo-6' ? { ...stop, lockTime: true } : stop,
    );
    const fix = fixMyDay(locked, DEMO_DATE, holidays);
    const cafe = fix.afterStops.find((s) => s.id === 'demo-6');
    expect(cafe?.start).toBe('19:30');
    expect(cafe?.placeId).toBe('cafe-dalgang');
    expect(fix.unresolved.some((u) => u.stopId === 'demo-6')).toBe(true);
  });

  it('repairs a 60-minute overlap by shifting the later stop (E1: Gyeongbokgung 09:30–11:00, Bukchon 10:00)', () => {
    const holidays = buildHolidaySet('2027-01-06');
    const stops = [
      { id: 'e1-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
      { id: 'e1-2', placeId: 'bukchon-red-zone', start: '10:00', durationMin: 90 },
    ];
    const fix = fixMyDay(stops, '2027-01-06', holidays);
    expect(fix.after.overlaps).toHaveLength(0);
    expect(fix.after.conflicts).toHaveLength(0);
    expect(fix.changes).toHaveLength(1);
    expect(fix.changes[0].stopId).toBe('e1-2');
    expect(fix.changes[0].kind).toBe('time');
    // GBG ends 11:00 + conservative 15-min buffer → 11:15 at the earliest.
    expect(fix.afterStops.find((s) => s.id === 'e1-2')?.start).toBe('11:15');
  });

  it('does nothing when the day already has no conflicts', () => {
    const holidays = buildHolidaySet('2027-01-06');
    const stops = [
      { id: 's1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
      { id: 's2', placeId: 'bukchon-red-zone', start: '13:00', durationMin: 90 },
    ];
    const fix = fixMyDay(stops, '2027-01-06', holidays);
    expect(fix.changes).toHaveLength(0);
    expect(fix.unresolved).toHaveLength(0);
    expect(fix.after.conflicts).toHaveLength(0);
  });
});
