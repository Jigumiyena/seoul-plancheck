import { describe, expect, it } from 'vitest';
import {
  checkItinerary,
  checkStop,
  findValidStarts,
  getEffectiveHours,
  isValidDateString,
  suggestSwaps,
  weekdayOf,
} from '../index';
import {
  addDays,
  formatDateLong,
  formatTime12,
  fromMinutes,
  toMinutes,
} from '../time';
import { PLACES, PLACE_MAP, getPlace } from '../../data/places';
import { DEMO_DATE, DEMO_STOPS, SAMPLE_DATE, SAMPLE_STOPS } from '../../data/itinerary';
import { buildHolidaySet } from '../../data/holidays2027';
import { BACKUP_FAILURE_MESSAGE } from '../checkItinerary';

const NO_HOLIDAYS = new Set<string>();
const MONDAY_HOLIDAY_2027_01_04 = new Set(['2027-01-04']);
const TUESDAY_HOLIDAY_2027_01_05 = new Set(['2027-01-05']);
const CHRISTMAS_2026 = new Set(['2026-12-25']);

function check(placeId: string, date: string, start: string, durationMin: number, holidays = NO_HOLIDAYS) {
  return checkStop(getPlace(placeId), date, start, durationMin, holidays);
}

describe('date and time helpers (Asia/Seoul)', () => {
  it('computes weekdays from the calendar date alone', () => {
    expect(weekdayOf('2027-01-05')).toBe(2); // Tuesday
    expect(weekdayOf('2026-12-22')).toBe(2); // Tuesday
    expect(weekdayOf('2027-01-04')).toBe(1); // Monday
    expect(weekdayOf('2026-12-23')).toBe(3); // Wednesday
    expect(weekdayOf('2027-01-01')).toBe(5); // Friday
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2026-12-22', 7)).toBe('2026-12-29');
  });

  it('formats dates and times for an English UI', () => {
    expect(formatDateLong('2027-01-05')).toBe('Tuesday, Jan 5, 2027');
    expect(formatTime12('16:00')).toBe('4:00 PM');
    expect(formatTime12('09:30')).toBe('9:30 AM');
    expect(formatTime12('00:00')).toBe('12:00 AM');
    expect(formatTime12('12:00')).toBe('12:00 PM');
    expect(fromMinutes(toMinutes('16:30'))).toBe('16:30');
  });

  it('validates ISO date strings', () => {
    expect(isValidDateString('2027-01-05')).toBe(true);
    expect(isValidDateString('2027-02-30')).toBe(false);
    expect(isValidDateString('2027-1-5')).toBe(false);
  });
});

describe('Gyeongbokgung Palace — Tuesday closure, last entry, seasons', () => {
  it('is CLOSED on an ordinary Tuesday (Jan 5, 2027)', () => {
    const result = check('gyeongbokgung', '2027-01-05', '09:30', 90);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_WEEKDAY');
    expect(result.headline).toBe('Closed on Tuesdays');
  });

  it('opens on Wednesday Jan 6, 2027 in winter hours', () => {
    const result = check('gyeongbokgung', '2027-01-06', '09:00', 60);
    expect(result.verdict).toBe('GO');
    expect(result.effectiveHours?.label).toBe('Winter (Nov–Feb)');
    expect(result.effectiveHours?.lastEntry).toBe('16:00');
  });

  it('distinguishes closing time (17:00) from last entry (16:00)', () => {
    const result = check('gyeongbokgung', '2027-01-06', '16:01', 30);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(result.reason).toContain('4:00 PM');
  });

  it('flags a visit that would run past closing time as CAUTION', () => {
    const result = check('gyeongbokgung', '2027-01-06', '15:30', 120);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('CLOSES_SOON');
  });

  it('uses summer hours in July (last entry 17:30)', () => {
    expect(check('gyeongbokgung', '2027-07-07', '17:15', 60).verdict).toBe('GO');
    expect(check('gyeongbokgung', '2027-07-07', '17:45', 30).verdict).toBe('CLOSED');
  });

  it('treats arrival before opening as CAUTION', () => {
    const result = check('gyeongbokgung', '2027-01-06', '08:30', 60);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('TOO_EARLY');
  });
});

describe('The holiday-shift rule — the backup can fail too', () => {
  const mondayHoliday = MONDAY_HOLIDAY_2027_01_04; // Monday before Tue Jan 5

  it('closes Gyeongbokgung on Tuesday Jan 5 as usual', () => {
    const result = check('gyeongbokgung', '2027-01-05', '09:30', 90, mondayHoliday);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_WEEKDAY');
  });

  it('moves Deoksugung\'s Monday closure to Tuesday Jan 5', () => {
    const result = check('deoksugung', '2027-01-05', '09:30', 90, mondayHoliday);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(result.shiftedFrom).toBe('2027-01-04');
  });

  it('also moves Changdeokgung, Changgyeonggung and Sungnyemun closures to Tuesday', () => {
    expect(check('changdeokgung', '2027-01-05', '13:30', 90, mondayHoliday).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(check('changgyeonggung', '2027-01-05', '13:30', 60, mondayHoliday).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(check('sungnyemun', '2027-01-05', '10:00', 30, mondayHoliday).code).toBe('CLOSED_SHIFTED_HOLIDAY');
  });

  it('on a normal Monday (no holiday): Monday-closed palaces close and Gyeongbokgung opens', () => {
    expect(check('deoksugung', '2027-01-04', '10:00', 60).code).toBe('CLOSED_WEEKDAY');
    expect(check('changdeokgung', '2027-01-04', '10:00', 60).code).toBe('CLOSED_WEEKDAY');
    expect(check('gyeongbokgung', '2027-01-04', '10:00', 60).verdict).toBe('GO');
  });

  it('on a Monday public holiday: Monday-closed palaces open (holiday exception)', () => {
    expect(check('deoksugung', '2027-01-04', '10:00', 60, mondayHoliday).verdict).toBe('GO');
    expect(check('deoksugung', '2027-01-04', '10:00', 60, mondayHoliday).code).toBe('OPEN_HOLIDAY_EXCEPTION');
    expect(check('changdeokgung', '2027-01-04', '10:00', 60, mondayHoliday).verdict).toBe('GO');
    expect(check('gyeongbokgung', '2027-01-04', '10:00', 60, mondayHoliday).verdict).toBe('GO');
  });

  it('when Tuesday itself is a public holiday, Gyeongbokgung opens and closes on Wednesday', () => {
    const tuesdayHoliday = TUESDAY_HOLIDAY_2027_01_05;
    const tue = check('gyeongbokgung', '2027-01-05', '10:00', 60, tuesdayHoliday);
    expect(tue.verdict).toBe('GO');
    expect(tue.code).toBe('OPEN_HOLIDAY_EXCEPTION');
    const wed = check('gyeongbokgung', '2027-01-06', '10:00', 60, tuesdayHoliday);
    expect(wed.verdict).toBe('CLOSED');
    expect(wed.code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(wed.shiftedFrom).toBe('2027-01-05');
    // Deoksugung's Monday closure was not affected (Monday was a normal day).
    expect(check('deoksugung', '2027-01-06', '10:00', 60, tuesdayHoliday).verdict).toBe('GO');
  });

  it('handles consecutive holidays (Mon + Tue) — closure lands on the first non-holiday (Wed)', () => {
    const twoDays = new Set(['2027-01-04', '2027-01-05']);
    expect(check('deoksugung', '2027-01-04', '10:00', 60, twoDays).verdict).toBe('GO');
    expect(check('deoksugung', '2027-01-05', '10:00', 60, twoDays).verdict).toBe('GO');
    const wed = check('deoksugung', '2027-01-06', '10:00', 60, twoDays);
    expect(wed.verdict).toBe('CLOSED');
    expect(wed.code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(wed.shiftedFrom).toBe('2027-01-04');
    expect(check('gyeongbokgung', '2027-01-06', '10:00', 60, twoDays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
  });

  it('leaves the National Museum of Korea open on the Monday-holiday Tuesday (a working alternative)', () => {
    const result = check('national-museum-of-korea', '2027-01-05', '09:30', 90, mondayHoliday);
    expect(result.verdict).toBe('GO');
  });
});

describe('Namsangol Hanok Village & Traditional Garden', () => {
  it('is closed on a normal Monday', () => {
    const result = check('namsangol-hanok-village', '2027-01-04', '10:00', 60);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_WEEKDAY');
  });

  it('opens on a Monday that is a public holiday — with no closure shifted to Tuesday', () => {
    const mondayHoliday = MONDAY_HOLIDAY_2027_01_04;
    const mon = check('namsangol-hanok-village', '2027-01-04', '10:00', 60, mondayHoliday);
    expect(mon.verdict).toBe('GO');
    expect(mon.code).toBe('OPEN_HOLIDAY_EXCEPTION');
    expect(check('namsangol-hanok-village', '2027-01-05', '10:00', 60, mondayHoliday).verdict).toBe('GO');
  });

  it('uses the temporary 21:00 extension through Dec 31, 2026', () => {
    const result = check('namsangol-hanok-village', '2026-12-31', '20:00', 60);
    expect(result.verdict).toBe('GO');
    expect(result.effectiveHours?.closes).toBe('21:00');
    expect(result.badge).toBe('Changing soon');
  });

  it('returns to the 20:00 winter closing from Jan 1, 2027', () => {
    const result = check('namsangol-hanok-village', '2027-01-05', '19:30', 60);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('CLOSES_SOON');
    expect(result.effectiveHours?.closes).toBe('20:00');
  });

  it('is open until exactly 20:00 after the extension ends', () => {
    expect(check('namsangol-hanok-village', '2027-01-05', '19:00', 60).verdict).toBe('GO');
  });
});

describe('Cafe Dalgang', () => {
  it('is CLOSED on a Monday holiday (strict weekly closure)', () => {
    expect(check('cafe-dalgang', '2027-01-04', '10:00', 45).code).toBe('CLOSED_WEEKDAY');
    expect(check('cafe-dalgang', '2027-01-04', '10:00', 45, MONDAY_HOLIDAY_2027_01_04).verdict).toBe('CLOSED');
  });

  it('flags a 19:30 arrival for 45 min as CAUTION (closes 20:00)', () => {
    const result = check('cafe-dalgang', '2027-01-05', '19:30', 45);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('CLOSES_SOON');
  });

  it('is CLOSED after 20:00 last entry', () => {
    expect(check('cafe-dalgang', '2027-01-05', '20:30', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
  });

  it('looks good at 18:30 for 60 min', () => {
    expect(check('cafe-dalgang', '2027-01-05', '18:30', 60).verdict).toBe('GO');
  });
});

describe('Bukchon Hanok Village — Red Zone visitor window (10:00–17:00)', () => {
  it('is GO at 10:00 for 90 min', () => {
    expect(check('bukchon-red-zone', '2027-01-05', '10:00', 90).verdict).toBe('GO');
  });

  it('is CLOSED at 09:30 (before the window)', () => {
    const result = check('bukchon-red-zone', '2027-01-05', '09:30', 60);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('RESTRICTED_OUTSIDE_WINDOW');
  });

  it('is CLOSED at 17:00 (window end is exclusive) and carries the ₩100,000 fine', () => {
    const result = check('bukchon-red-zone', '2027-01-05', '17:00', 30);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('RESTRICTED_OUTSIDE_WINDOW');
    expect(result.fineKrw).toBe(100000);
    expect(result.reason).toContain('100,000');
  });

  it('is CLOSED at 18:30 (the evening photo trap)', () => {
    expect(check('bukchon-red-zone', '2027-01-05', '18:30', 60).code).toBe('RESTRICTED_OUTSIDE_WINDOW');
  });

  it('is CAUTION when the visit would run past 17:00', () => {
    const result = check('bukchon-red-zone', '2027-01-05', '16:30', 90);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('RESTRICTED_OVERRUN');
    expect(result.reason).toContain('3:30 PM');
  });

  it('is GO when the visit ends exactly at 17:00', () => {
    expect(check('bukchon-red-zone', '2027-01-05', '15:30', 90).verdict).toBe('GO');
  });
});

describe('N Seoul Tower Observatory', () => {
  it('looks good on a December weekday evening', () => {
    expect(check('n-seoul-tower', '2026-12-22', '18:30', 60).verdict).toBe('GO');
  });

  it('uses weekend hours on Saturdays (last entry 22:30)', () => {
    const result = check('n-seoul-tower', '2026-12-26', '22:15', 60);
    expect(result.effectiveHours?.label).toBe('Weekends & public holidays');
    expect(result.verdict).toBe('CAUTION');
    expect(check('n-seoul-tower', '2026-12-26', '22:45', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
  });

  it('uses weekend hours on public holidays too', () => {
    const result = check('n-seoul-tower', '2026-12-25', '22:15', 45, CHRISTMAS_2026);
    expect(result.effectiveHours?.label).toBe('Weekends & public holidays');
    expect(result.verdict).toBe('GO');
  });

  it('is CLOSED during the planned Jan–Mar 2027 observatory closure', () => {
    const result = check('n-seoul-tower', '2027-01-05', '18:30', 75);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_SPECIAL');
    expect(result.badge).toBe('Check before you go');
  });

  it('reopens after the closure window (Apr 1, 2027)', () => {
    expect(check('n-seoul-tower', '2027-04-01', '18:30', 75).verdict).toBe('GO');
  });
});

describe('Namsan Cable Car', () => {
  it('looks good at 22:15 for 45 min (last ticket 22:30, last car 23:00)', () => {
    expect(check('namsan-cable-car', '2026-12-22', '22:15', 45).verdict).toBe('GO');
  });

  it('is CAUTION when the ride window passes 23:00', () => {
    expect(check('namsan-cable-car', '2026-12-22', '22:30', 45).verdict).toBe('CAUTION');
  });

  it('is CLOSED after the 22:30 ticket cutoff', () => {
    expect(check('namsan-cable-car', '2026-12-22', '22:45', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
  });
});

describe('Seoul Station → Incheon Airport (AREX)', () => {
  it('is CAUTION before the first Seoul Station departure (06:00)', () => {
    expect(check('seoul-station-arex', '2026-12-22', '05:30', 60).code).toBe('TOO_EARLY');
  });

  it('looks good at 06:00', () => {
    expect(check('seoul-station-arex', '2026-12-22', '06:00', 60).verdict).toBe('GO');
  });

  it('is CAUTION at 22:30 (would pass 23:00)', () => {
    expect(check('seoul-station-arex', '2026-12-22', '22:30', 60).verdict).toBe('CAUTION');
  });

  it('is CLOSED at 23:15', () => {
    expect(check('seoul-station-arex', '2026-12-22', '23:15', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
  });
});

describe('National Museum of Korea', () => {
  it('stays open until 21:00 on Wednesdays', () => {
    expect(check('national-museum-of-korea', '2027-01-06', '20:00', 60).verdict).toBe('GO');
    expect(check('national-museum-of-korea', '2027-01-06', '20:15', 60).verdict).toBe('CAUTION');
  });

  it('closes at 17:30 on a Tuesday with last entry 17:00', () => {
    expect(check('national-museum-of-korea', '2027-01-05', '17:05', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('national-museum-of-korea', '2027-01-05', '16:30', 90).verdict).toBe('CAUTION');
  });

  it('is closed on New Year\'s Day (special closure)', () => {
    const result = check('national-museum-of-korea', '2027-01-01', '10:00', 60);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_SPECIAL');
  });

  it('closes its galleries on the first Monday of March', () => {
    const result = check('national-museum-of-korea', '2027-03-01', '10:00', 60);
    expect(result.verdict).toBe('CLOSED');
    expect(result.code).toBe('CLOSED_FIRST_MONDAY');
    expect(check('national-museum-of-korea', '2027-03-02', '10:00', 60).verdict).toBe('GO');
  });
});

describe('Smart Swap — alternatives are re-checked on the same date', () => {
  it('a normal Tuesday suggests Deoksugung first for Gyeongbokgung', () => {
    const place = getPlace('gyeongbokgung');
    const rec = suggestSwaps(place, { id: 's1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 }, '2027-01-05', NO_HOLIDAYS, PLACE_MAP);
    expect(rec.suggestions[0].kind).toBe('place');
    expect(rec.suggestions[0].placeId).toBe('deoksugung');
    expect(rec.rejected).toHaveLength(0);
    expect(rec.suggestions.some((s) => s.kind === 'day' && s.newDate === '2027-01-06')).toBe(true);
  });

  it('the Tuesday after a Monday holiday rejects Deoksugung and picks the museum', () => {
    const mondayHoliday = MONDAY_HOLIDAY_2027_01_04;
    const place = getPlace('gyeongbokgung');
    const rec = suggestSwaps(place, { id: 's1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 }, '2027-01-05', mondayHoliday, PLACE_MAP);

    const rejectedIds = rec.rejected.map((r) => r.place.id);
    expect(rejectedIds).toContain('deoksugung');
    expect(rejectedIds).toContain('changdeokgung');
    expect(rejectedIds).toContain('changgyeonggung');
    const deoksugungRejected = rec.rejected.find((r) => r.place.id === 'deoksugung');
    expect(deoksugungRejected?.check.code).toBe('CLOSED_SHIFTED_HOLIDAY');

    const firstPlaceSwap = rec.suggestions.find((s) => s.kind === 'place');
    expect(firstPlaceSwap?.placeId).toBe('national-museum-of-korea');
    expect(firstPlaceSwap?.check?.verdict).toBe('GO');
  });

  it('suggests an earlier start for Cafe Dalgang at 19:30 (19:15)', () => {
    const place = getPlace('cafe-dalgang');
    const rec = suggestSwaps(place, { id: 's', placeId: 'cafe-dalgang', start: '19:30', durationMin: 45 }, '2027-01-05', NO_HOLIDAYS, PLACE_MAP);
    expect(rec.suggestions[0].kind).toBe('time');
    expect(rec.suggestions[0].newStart).toBe('19:15');
  });

  it('suggests moving the Bukchon Red Zone to 15:30 for a 90-minute visit', () => {
    const place = getPlace('bukchon-red-zone');
    const rec = suggestSwaps(place, { id: 's', placeId: 'bukchon-red-zone', start: '18:30', durationMin: 90 }, '2027-01-05', NO_HOLIDAYS, PLACE_MAP);
    expect(rec.suggestions[0].kind).toBe('time');
    expect(rec.suggestions[0].newStart).toBe('15:30');
  });

  it('offers the Namsan Cable Car when the observatory is closed (Jan 2027)', () => {
    const place = getPlace('n-seoul-tower');
    const rec = suggestSwaps(place, { id: 's', placeId: 'n-seoul-tower', start: '18:30', durationMin: 75 }, '2027-01-05', NO_HOLIDAYS, PLACE_MAP);
    expect(rec.suggestions[0].kind).toBe('place');
    expect(rec.suggestions[0].placeId).toBe('namsan-cable-car');
  });

  it('finds the next open day for a closed palace (Wednesday Jan 6)', () => {
    const place = getPlace('gyeongbokgung');
    const rec = suggestSwaps(place, { id: 's', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 }, '2027-01-05', NO_HOLIDAYS, PLACE_MAP);
    const day = rec.suggestions.find((s) => s.kind === 'day');
    expect(day?.newDate).toBe('2027-01-06');
    expect(rec.nextOpenDay?.date).toBe('2027-01-06');
  });

  it('finds the first day after the N Seoul Tower closure (Apr 1, 2027)', () => {
    const place = getPlace('n-seoul-tower');
    const rec = suggestSwaps(place, { id: 's', placeId: 'n-seoul-tower', start: '18:30', durationMin: 75 }, '2027-03-25', NO_HOLIDAYS, PLACE_MAP);
    expect(rec.nextOpenDay?.date).toBe('2027-04-01');
  });

  it('lists every valid 15-minute slot for a Tuesday palace day', () => {
    const starts = findValidStarts(getPlace('deoksugung'), '2027-01-05', 60, NO_HOLIDAYS);
    expect(starts[0]).toBe('09:00');
    expect(starts[starts.length - 1]).toBe('20:00');
  });
});

describe('Whole-itinerary checks (demo + sample days)', () => {
  it('the sample Wednesday (Jan 6, 2027) has every stop GO (4/4) and no conflicts', () => {
    const result = checkItinerary(SAMPLE_STOPS, SAMPLE_DATE, buildHolidaySet(SAMPLE_DATE));
    expect(result.counts).toEqual({ go: 4, caution: 0, closed: 0 });
    expect(result.failedBackups).toHaveLength(0);
    expect(result.conflicts).toHaveLength(0);
    expect(result.overlaps).toHaveLength(0);
    expect(result.transferConflicts).toHaveLength(0);
    expect(result.issueTypes).toEqual([]);
  });

  it('Try a Tuesday in Seoul: 6 stops, 2 closed, 1 caution, 3 go — and no overlapping visits (P1-02)', () => {
    const result = checkItinerary(DEMO_STOPS, DEMO_DATE, NO_HOLIDAYS);
    expect(result.results).toHaveLength(6);
    expect(result.counts).toEqual({ go: 3, caution: 1, closed: 2 });
    expect(result.failedBackups).toHaveLength(0);
    expect(result.overlaps).toHaveLength(0);
    expect(result.transferConflicts).toHaveLength(0);
    // P1-02: N Seoul Tower ends 19:00 and Cafe Dalgang starts 19:30 (was a 15-min overlap in v1).
    const tower = result.results.find((r) => r.place.id === 'n-seoul-tower');
    const cafe = result.results.find((r) => r.place.id === 'cafe-dalgang');
    expect(tower?.stop.start).toBe('17:45');
    expect(toMinutes(tower!.stop.start) + tower!.stop.durationMin).toBeLessThanOrEqual(toMinutes(cafe!.stop.start));
    const gyeongbok = result.results.find((r) => r.place.id === 'gyeongbokgung');
    expect(gyeongbok?.check.verdict).toBe('CLOSED');
    expect(gyeongbok?.recommendation.suggestions[0].placeId).toBe('deoksugung');
  });

  it('the same Tuesday with a Monday public holiday triggers the "backup fails too" callout', () => {
    const mondayHoliday = MONDAY_HOLIDAY_2027_01_04;
    const result = checkItinerary(DEMO_STOPS, DEMO_DATE, mondayHoliday);
    expect(result.counts.closed).toBe(3); // Gyeongbokgung + Changdeokgung + N Seoul Tower
    expect(result.counts.caution).toBe(1);
    expect(result.failedBackups.length).toBeGreaterThanOrEqual(1);
    expect(result.failedBackups[0].message).toBe(BACKUP_FAILURE_MESSAGE);
    expect(result.failedBackups[0].rejectedPlaceId).toBe('deoksugung');
    const gyeongbok = result.results.find((r) => r.place.id === 'gyeongbokgung');
    expect(gyeongbok?.recommendation.suggestions.some((s) => s.kind === 'place' && s.placeId === 'national-museum-of-korea')).toBe(true);
    // P1-01: places already in the day (Changdeokgung, Namsangol) are never re-offered or listed as rejected.
    expect(gyeongbok?.recommendation.rejected.some((item) => item.place.id === 'changdeokgung')).toBe(false);
    expect(gyeongbok?.recommendation.rejected.some((item) => item.place.id === 'namsangol-hanok-village')).toBe(false);
  });

  it('orders results by arrival time', () => {
    const result = checkItinerary(
      [
        { id: 'b', placeId: 'deoksugung', start: '15:00', durationMin: 60 },
        { id: 'a', placeId: 'gyeongbokgung', start: '09:00', durationMin: 60 },
      ],
      '2027-01-06',
      NO_HOLIDAYS,
    );
    expect(result.results.map((r) => r.stop.id)).toEqual(['a', 'b']);
  });
});

describe('Data integrity — every place carries its receipts', () => {
  it('has 30–32 verified places (v3.0.0: 12 v2 places + 20 new places)', () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(30);
    expect(PLACES.length).toBeLessThanOrEqual(32);
  });

  it('every place is tagged indoor, outdoor or mixed', () => {
    for (const place of PLACES) {
      expect(['indoor', 'outdoor', 'mixed'], `${place.id} setting`).toContain(place.setting);
    }
  });

  it('every place has verifiedOn, an https source URL and a caveat', () => {
    for (const place of PLACES) {
      expect(isValidDateString(place.verifiedOn), `${place.id} verifiedOn`).toBe(true);
      expect(place.sourceUrl.startsWith('https://'), `${place.id} sourceUrl`).toBe(true);
      expect(place.sourceLabel.length, `${place.id} sourceLabel`).toBeGreaterThan(3);
      expect(place.caveat.length, `${place.id} caveat`).toBeGreaterThan(20);
    }
  });

  it('every place id is unique and every alternative exists', () => {
    const ids = PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const place of PLACES) {
      for (const alt of place.alternatives) {
        expect(PLACE_MAP[alt], `${place.id} → ${alt}`).toBeDefined();
        expect(alt).not.toBe(place.id);
      }
      expect(place.suggestedMinutes).toBeGreaterThanOrEqual(30);
      expect(place.hours.kind).toBeTruthy();
    }
  });

  it('resolves effective hours for every season of every seasonal place', () => {
    for (const place of PLACES) {
      if (place.hours.kind !== 'seasonal') continue;
      for (let month = 1; month <= 12; month += 1) {
        const date = `2027-${String(month).padStart(2, '0')}-15`;
        expect(getEffectiveHours(place, date, false), `${place.id} ${date}`).not.toBeNull();
      }
    }
  });
});
