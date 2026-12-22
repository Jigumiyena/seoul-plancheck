import { describe, expect, it } from 'vitest';
import { checkItinerary } from '../checkItinerary';
import { checkStop, getEffectiveHours, issueTypeForCode } from '../checkPlace';
import { buildHolidaySet } from '../../data/holidays2027';
import { getPlace, PLACES, ALL_PLACE_IDS } from '../../data/places';
import { getTransferEstimate, allTransferEstimates } from '../../data/transferTimes';
import { isValidDateString } from '../time';

const NO_HOLIDAYS = new Set<string>();
const H = (date: string) => buildHolidaySet(date);

function check(placeId: string, date: string, start: string, durationMin: number, holidays = H(date)) {
  return checkStop(getPlace(placeId), date, start, durationMin, holidays);
}

const V3_PLACE_IDS = [
  'war-memorial-of-korea',
  'mmca-seoul',
  'leeum-museum',
  'seoul-museum-of-history',
  'national-folk-museum',
  'ddp',
  'ikseon-dong',
  'jogyesa',
  'bongeunsa',
  'gwangjang-market',
  'n-seoul-tower-plaza',
  'seoul-sky',
  'starfield-library',
  'the-hyundai-seoul',
  'seoul-forest',
  'banpo-hangang-park',
  'seongsu-dong',
  'hongdae-yeonnam',
  'myeongdong-night-market',
  'itaewon',
];

describe('v3 place dataset — 32 verified places', () => {
  it('adds 20 v3 places to the 12 v2 places (32 total)', () => {
    expect(PLACES).toHaveLength(32);
    for (const id of V3_PLACE_IDS) {
      expect(ALL_PLACE_IDS, id).toContain(id);
    }
  });

  it('every v3 place carries receipts: verifiedOn 2026-12-22, https source, caveat, setting', () => {
    for (const id of V3_PLACE_IDS) {
      const place = getPlace(id);
      expect(isValidDateString(place.verifiedOn), `${id} verifiedOn`).toBe(true);
      expect(place.verifiedOn, id).toBe('2026-12-22');
      expect(place.sourceUrl.startsWith('https://'), `${id} sourceUrl`).toBe(true);
      expect(place.sourceLabel.length, `${id} sourceLabel`).toBeGreaterThan(3);
      expect(place.caveat.length, `${id} caveat`).toBeGreaterThan(40);
      expect(['indoor', 'outdoor', 'mixed']).toContain(place.setting);
      expect(place.summary.length, `${id} summary`).toBeGreaterThan(20);
    }
  });

  it('has no duplicate ids and every alternative points to another real place', () => {
    const ids = PLACES.map((place) => place.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const place of PLACES) {
      for (const alt of place.alternatives) {
        expect(ALL_PLACE_IDS, `${place.id} → ${alt}`).toContain(alt);
        expect(alt).not.toBe(place.id);
      }
    }
  });

  it('resolves effective hours for every month of every seasonal place and weekday override', () => {
    for (const place of PLACES) {
      if (place.hours.kind !== 'seasonal') continue;
      for (let month = 1; month <= 12; month += 1) {
        const date = `2027-${String(month).padStart(2, '0')}-15`;
        expect(getEffectiveHours(place, date, false), `${place.id} ${date}`).not.toBeNull();
      }
    }
    // National Folk Museum: Wednesday evening override only March–October.
    const nfm = getPlace('national-folk-museum');
    expect(getEffectiveHours(nfm, '2027-05-12', false)?.closes).toBe('20:00');
    expect(getEffectiveHours(nfm, '2027-01-13', false)?.closes).toBe('17:00');
  });

  it('has a conservative transfer estimate for every ordered pair of the 32 places', () => {
    const estimates = allTransferEstimates(ALL_PLACE_IDS);
    expect(estimates).toHaveLength(32 * 31);
    for (const item of estimates) {
      expect(Number.isFinite(item.estimate.minutes), `${item.from}→${item.to}`).toBe(true);
      expect(item.estimate.minutes, `${item.from}→${item.to}`).toBeGreaterThan(0);
      expect(item.estimate.estimated).toBe(true);
    }
    expect(getTransferEstimate('mmca-seoul', 'jogyesa').minutes).toBe(15);
    expect(getTransferEstimate('war-memorial-of-korea', 'leeum-museum').minutes).toBe(15);
    expect(getTransferEstimate('starfield-library', 'bongeunsa').minutes).toBe(10);
    expect(getTransferEstimate('seoul-forest', 'seongsu-dong').minutes).toBe(10);
    expect(getTransferEstimate('ddp', 'gwangjang-market').minutes).toBe(15);
  });
});

describe('v3 closures, holiday rules & last entry', () => {
  it('War Memorial: closed Monday, shifts to Tuesday after a Monday holiday, and last entry 17:00', () => {
    expect(check('war-memorial-of-korea', '2027-01-11', '10:00', 90).code).toBe('CLOSED_WEEKDAY');
    const shifted = check('war-memorial-of-korea', '2027-03-02', '10:00', 90);
    expect(shifted.code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(shifted.shiftedFrom).toBe('2027-03-01');
    expect(check('war-memorial-of-korea', '2027-01-06', '17:10', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('war-memorial-of-korea', '2027-01-06', '17:00', 30).verdict).toBe('GO');
    // Opens on the Monday holiday itself.
    expect(check('war-memorial-of-korea', '2027-03-01', '10:00', 90).verdict).toBe('GO');
  });

  it('MMCA Seoul has no weekly closure: open Monday, closed Jan 1 / Seollal day / Chuseok day', () => {
    expect(check('mmca-seoul', '2027-01-11', '10:00', 90).verdict).toBe('GO');
    expect(check('mmca-seoul', '2027-01-06', '20:30', 30).verdict).toBe('GO'); // Wed closes 21:00
    expect(check('mmca-seoul', '2027-01-06', '21:05', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('mmca-seoul', '2027-01-01', '10:00', 60).code).toBe('CLOSED_SPECIAL');
    expect(check('mmca-seoul', '2027-02-07', '10:00', 60).code).toBe('CLOSED_SPECIAL');
    expect(check('mmca-seoul', '2027-09-15', '10:00', 60).code).toBe('CLOSED_SPECIAL');
  });

  it('Leeum: ticket-sales cutoff 17:30 counts as last entry; closed Mondays', () => {
    expect(check('leeum-museum', '2027-01-06', '17:30', 30).verdict).toBe('GO');
    expect(check('leeum-museum', '2027-01-06', '17:31', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('leeum-museum', '2027-01-11', '10:00', 90).code).toBe('CLOSED_WEEKDAY');
    expect(check('leeum-museum', '2027-01-12', '10:00', 90).verdict).toBe('GO');
  });

  it('Seoul Museum of History: opens on a Monday holiday and does NOT shift closure to Tuesday', () => {
    expect(check('seoul-museum-of-history', '2027-01-11', '10:00', 90).code).toBe('CLOSED_WEEKDAY');
    expect(check('seoul-museum-of-history', '2027-03-01', '10:00', 90).code).toBe('OPEN_HOLIDAY_EXCEPTION');
    expect(check('seoul-museum-of-history', '2027-03-02', '10:00', 90).verdict).toBe('GO');
    expect(check('seoul-museum-of-history', '2027-01-06', '17:40', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('seoul-museum-of-history', '2027-01-01', '10:00', 60).code).toBe('CLOSED_SPECIAL');
  });

  it('National Folk Museum: Wednesday evening opening only March–October; winter last entry 16:00', () => {
    expect(check('national-folk-museum', '2027-05-12', '19:00', 60).verdict).toBe('GO');
    expect(check('national-folk-museum', '2027-05-12', '19:10', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('national-folk-museum', '2027-05-11', '17:05', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('national-folk-museum', '2027-01-13', '16:10', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('national-folk-museum', '2027-01-13', '16:00', 30).verdict).toBe('GO');
    expect(check('national-folk-museum', '2027-02-07', '10:00', 60).code).toBe('CLOSED_SPECIAL');
    expect(check('national-folk-museum', '2027-01-11', '10:00', 60).verdict).toBe('GO'); // open Mondays
  });

  it('DDP is open daily except Jan 1 and the days of Seollal and Chuseok', () => {
    expect(check('ddp', '2027-01-12', '10:00', 60).verdict).toBe('GO'); // Tuesday
    expect(check('ddp', '2027-09-15', '10:00', 60).code).toBe('CLOSED_SPECIAL');
    expect(check('ddp', '2027-02-07', '10:00', 60).code).toBe('CLOSED_SPECIAL');
    expect(check('ddp', '2027-01-01', '10:00', 60).code).toBe('CLOSED_SPECIAL');
    expect(check('ddp', '2027-01-12', '09:30', 60).code).toBe('TOO_EARLY');
  });

  it('Gwangjang food alley is open daily including Sundays until 23:00', () => {
    expect(check('gwangjang-market', '2027-01-10', '10:00', 60).verdict).toBe('GO'); // Sunday
    expect(check('gwangjang-market', '2027-01-10', '23:10', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('gwangjang-market', '2027-01-10', '22:45', 30).verdict).toBe('CAUTION');
  });

  it('N Seoul Tower Plaza is separate from the observatory and stays open during the Jan–Mar 2027 observatory closure', () => {
    expect(check('n-seoul-tower', '2027-02-10', '18:00', 60).verdict).toBe('CLOSED');
    const plaza = check('n-seoul-tower-plaza', '2027-02-10', '18:00', 60);
    expect(plaza.verdict).toBe('GO');
    expect(plaza.code).toBe('OPEN');
    expect(check('n-seoul-tower-plaza', '2027-02-10', '22:45', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY'); // weekday 22:30
    expect(check('n-seoul-tower-plaza', '2027-02-13', '22:45', 15).verdict).toBe('GO'); // Saturday 23:00
  });

  it('Seoul Sky: 2026 hours through Dec 31 2026, then 10:00–21:00 Sun–Thu / 10:00–22:00 Fri–Sat from Jan 1, 2027', () => {
    expect(getEffectiveHours(getPlace('seoul-sky'), '2026-12-30', false)?.opens).toBe('10:30');
    expect(getEffectiveHours(getPlace('seoul-sky'), '2027-01-13', false)?.opens).toBe('10:00');
    expect(check('seoul-sky', '2026-12-30', '20:45', 60, NO_HOLIDAYS).verdict).toBe('GO'); // Wed 2026 closes 22:00
    expect(check('seoul-sky', '2027-01-13', '20:00', 60).verdict).toBe('GO'); // Wed 2027 last entry 20:00
    expect(check('seoul-sky', '2027-01-13', '20:30', 60).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('seoul-sky', '2027-01-15', '21:00', 60).verdict).toBe('GO'); // Fri 2027 closes 22:00
    expect(check('seoul-sky', '2027-01-15', '21:10', 60).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
  });

  it('Jogyesa is open 24 hours; Bongeunsa 05:00–22:00', () => {
    expect(check('jogyesa', '2027-01-11', '03:00', 30).verdict).toBe('GO');
    expect(check('bongeunsa', '2027-01-11', '04:30', 30).code).toBe('TOO_EARLY');
    expect(check('bongeunsa', '2027-01-11', '22:10', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('bongeunsa', '2027-01-11', '21:30', 30).verdict).toBe('GO');
  });

  it('The Hyundai Seoul uses Mon–Thu 20:00 and Fri–Sun 20:30 closing', () => {
    expect(check('the-hyundai-seoul', '2027-01-08', '20:00', 30).verdict).toBe('GO'); // Friday
    expect(check('the-hyundai-seoul', '2027-01-07', '20:00', 30).verdict).toBe('CAUTION'); // Thursday closes 20:00
    expect(check('the-hyundai-seoul', '2027-01-07', '20:01', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('the-hyundai-seoul', '2027-01-07', '19:45', 15).verdict).toBe('GO');
  });

  it('Starfield Library is daily 10:30–22:00; area places are always open', () => {
    expect(check('starfield-library', '2027-01-11', '10:30', 45).verdict).toBe('GO');
    expect(check('starfield-library', '2027-01-11', '10:00', 45).code).toBe('TOO_EARLY');
    expect(check('starfield-library', '2027-01-11', '22:10', 30).code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    for (const id of ['ikseon-dong', 'seoul-forest', 'seongsu-dong', 'hongdae-yeonnam', 'myeongdong-night-market', 'itaewon']) {
      expect(check(id, '2027-01-11', '03:00', 30).verdict, id).toBe('GO');
    }
    // v3.1 P0-01: Banpo is an always-open park, but the seasonal fountain notice means
    // the stop is Check first (never a hard Looks good) until the 2027 season is announced.
    const banpo = check('banpo-hangang-park', '2027-02-10', '23:30', 30);
    expect(banpo.verdict).toBe('CAUTION');
    expect(banpo.code).toBe('SEASONAL_FEATURE_NOT_CHECKED');
  });

  it('maps the new non-GO codes to the right issue categories', () => {
    expect(issueTypeForCode('CLOSED_SPECIAL')).toBe('closed');
    expect(issueTypeForCode('TOO_LATE_FOR_LAST_ENTRY')).toBe('hours');
    expect(issueTypeForCode('TOO_EARLY')).toBe('hours');
    expect(issueTypeForCode('HOURS_NOT_PUBLISHED')).toBe('data-gap');
    expect(issueTypeForCode('HOURS_NOT_PUBLISHED_LATE')).toBe('data-gap');
    expect(issueTypeForCode('MONTHLY_CLOSURE_NOT_CHECKED')).toBe('data-gap');
    expect(issueTypeForCode('SEASONAL_FEATURE_NOT_CHECKED')).toBe('data-gap');
  });
});

describe('v3 data notes — never guess an unpublished closure or calendar', () => {
  it('Seoul Sky: no calendar warning through Jan 31, 2027; warning from Feb 1, 2027', () => {
    const jan = checkItinerary(
      [{ id: 's1', placeId: 'seoul-sky', start: '18:00', durationMin: 60 }],
      '2027-01-20',
      H('2027-01-20'),
    );
    expect(jan.dataWarnings).toHaveLength(0);
    expect(jan.issueTypes).toEqual([]);
    const feb = checkItinerary(
      [{ id: 's2', placeId: 'seoul-sky', start: '18:00', durationMin: 60 }],
      '2027-02-10',
      H('2027-02-10'),
    );
    expect(feb.dataWarnings.map((w) => w.code)).toEqual(['CALENDAR_NOT_PUBLISHED']);
    expect(feb.issueTypes).toEqual(['data-gap']);
  });

  it('The Hyundai Seoul: always carries the monthly-closure data note', () => {
    const result = checkItinerary(
      [{ id: 'h1', placeId: 'the-hyundai-seoul', start: '20:00', durationMin: 30 }],
      '2027-01-08',
      H('2027-01-08'),
    );
    expect(result.dataWarnings.map((w) => w.code)).toEqual(['MONTHLY_CLOSURE_NOTICE']);
    expect(result.issueTypes).toEqual(['data-gap']);
  });

  it('Banpo Hangang Park: seasonal-fountain notice keeps the stop Check first (park visit ≠ fountain show)', () => {
    const result = checkItinerary(
      [{ id: 'b1', placeId: 'banpo-hangang-park', start: '19:00', durationMin: 60 }],
      '2027-05-15',
      H('2027-05-15'),
    );
    expect(result.results[0].check.verdict).toBe('CAUTION');
    expect(result.results[0].check.code).toBe('SEASONAL_FEATURE_NOT_CHECKED');
    expect(result.results[0].check.uncertain).toBe(true);
    expect(result.dataWarnings.map((w) => w.code)).toEqual(['SEASONAL_FEATURE_NOTICE']);
    expect(result.issueTypes).toEqual(['data-gap']);
  });
});
