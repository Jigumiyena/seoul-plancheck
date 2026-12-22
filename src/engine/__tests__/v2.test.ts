import { describe, expect, it } from 'vitest';
import {
  checkItinerary,
  checkStop,
  fixMyDay,
  suggestSwaps,
  weekdayOf,
} from '../index';
import {
  HOLIDAYS_2027,
  HOLIDAY_SOURCES,
  HOLIDAYS_VERIFIED_ON,
  buildHolidaySet,
  getOfficialHoliday,
  isHolidayDataCovered,
  lunarHolidayDates,
} from '../../data/holidays2027';
import { PLACE_MAP, getPlace } from '../../data/places';
import { getTransferEstimate } from '../../data/transferTimes';
import {
  DEMO_DATE,
  DEMO_STOPS,
  HOLIDAY_DEMO_DATE,
  HOLIDAY_DEMO_STOPS,
} from '../../data/itinerary';
import { checkV2 } from '../../eval/benchmark';
import { EVAL_ITINERARIES } from '../../data/evalItineraries';
import {
  SHARE_HASH_PREFIX,
  buildShareUrl,
  decodePlanPayload,
  encodePlanPayload,
  parsePlanFromHash,
} from '../sharePlan';

describe('P0-01 — overlap detection (the 60-minute Gyeongbokgung/Bukchon case)', () => {
  const date = '2027-01-06'; // Wednesday
  const holidays = buildHolidaySet(date);

  it('flags the 60-minute overlap and never says all stops look good', () => {
    const result = checkItinerary(
      [
        { id: 'a', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
        { id: 'b', placeId: 'bukchon-red-zone', start: '10:00', durationMin: 90 },
      ],
      date,
      holidays,
    );
    // Per-stop verdicts both look fine (GO), but the whole-day check is not.
    expect(result.counts).toEqual({ go: 2, caution: 0, closed: 0 });
    expect(result.overlaps).toHaveLength(1);
    expect(result.overlaps[0].overlapMin).toBe(60);
    expect(result.overlaps[0].headline).toBe('Your visits overlap by 60 minutes.');
    expect(result.overlaps[0].reason).toContain("You're still at Gyeongbokgung Palace");
    expect(result.overlaps[0].reason).toContain('11:00 AM');
    expect(result.overlaps[0].reason).toContain('10:00 AM');
    expect(result.conflicts).toHaveLength(1);
    expect(result.issueTypes).toEqual(['overlap']);
    // Overlaps must not be double-counted as a transfer shortfall.
    expect(result.transferConflicts).toHaveLength(0);
  });

  it('detects a small 10-minute overlap (Deoksugung 10:00–11:00, Sungnyemun 10:50)', () => {
    const result = checkItinerary(
      [
        { id: 'a', placeId: 'deoksugung', start: '10:00', durationMin: 60 },
        { id: 'b', placeId: 'sungnyemun', start: '10:50', durationMin: 30 },
      ],
      date,
      holidays,
    );
    expect(result.overlaps).toHaveLength(1);
    expect(result.overlaps[0].overlapMin).toBe(10);
    expect(result.overlaps[0].headline).toBe('Your visits overlap by 10 minutes.');
    expect(result.issueTypes).toEqual(['overlap']);
  });

  it('accepts a visit that ends exactly when the next one begins (no overlap) but checks the transfer buffer', () => {
    const result = checkItinerary(
      [
        { id: 'a', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
        { id: 'b', placeId: 'bukchon-red-zone', start: '11:00', durationMin: 90 },
      ],
      date,
      holidays,
    );
    expect(result.overlaps).toHaveLength(0);
    // 11:00 → 11:00 is a 0-minute gap against a 10–15 min estimate → transfer shortfall.
    expect(result.transferConflicts).toHaveLength(1);
    expect(result.transferConflicts[0].gapMin).toBe(0);
    expect(result.transferConflicts[0].shortfallMin).toBe(15);
  });
});

describe('P0-01 — conservative transfer buffer (estimated, explicitly labelled)', () => {
  const date = '2027-01-06';
  const holidays = buildHolidaySet(date);

  it('flags a 15-minute gap Gyeongbokgung → Namsangol as short by 15 min against a 20–30 min estimate', () => {
    const result = checkItinerary(
      [
        { id: 'a', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
        { id: 'b', placeId: 'namsangol-hanok-village', start: '11:15', durationMin: 90 },
      ],
      date,
      holidays,
    );
    expect(result.transferConflicts).toHaveLength(1);
    const conflict = result.transferConflicts[0];
    expect(conflict.gapMin).toBe(15);
    expect(conflict.requiredMin).toBe(30);
    expect(conflict.shortfallMin).toBe(15);
    expect(conflict.rangeLabel).toBe('20–30 min');
    expect(conflict.estimated).toBe(true);
    expect(conflict.reason).toContain('Estimated transfer time · 20–30 min');
    expect(conflict.reason).toContain('live traffic is not included');
    expect(result.issueTypes).toEqual(['transfer']);
  });

  it('exposes every transfer estimate as an estimate, never as live traffic', () => {
    const estimate = getTransferEstimate('changdeokgung', 'national-museum-of-korea');
    expect(estimate.estimated).toBe(true);
    expect(estimate.minutes).toBe(30);
    expect(estimate.rangeLabel).toBe('25–30 min');
    expect(estimate.basis).toContain('Estimated');
    expect(getTransferEstimate('bukchon-red-zone', 'gyeongbokgung').minutes).toBe(15);
    expect(getTransferEstimate('namsangol-hanok-village', 'cafe-dalgang').minutes).toBe(5);
    expect(getTransferEstimate('gyeongbokgung', 'gyeongbokgung').minutes).toBe(0);
  });

  it('passes the sample Wednesday and the v2 Tuesday demo with zero pair conflicts', () => {
    const demo = checkItinerary(DEMO_STOPS, DEMO_DATE, buildHolidaySet(DEMO_DATE));
    expect(demo.overlaps).toHaveLength(0);
    expect(demo.transferConflicts).toHaveLength(0);
    // N Seoul Tower's Jan–Mar 2027 closure is a planned notice → one data note.
    expect(demo.issueTypes).toEqual(['closed', 'hours', 'data-gap']);
    expect(demo.dataWarnings.map((w) => w.code)).toEqual(['PLANNED_CLOSURE_NOTICE']);
  });
});

describe('P1-01 — used places are never offered as swap candidates', () => {
  const date = '2027-01-05';
  const holidays = buildHolidaySet(date);

  it('excludes places already in the day from suggestions and rejected lists', () => {
    const place = getPlace('gyeongbokgung');
    const stop = { id: 's1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 };
    const rec = suggestSwaps(place, stop, date, holidays, PLACE_MAP, [
      'gyeongbokgung',
      'deoksugung',
      'changdeokgung',
      'namsangol-hanok-village',
      'national-museum-of-korea',
    ]);
    const placeIds = rec.suggestions.filter((s) => s.kind === 'place').map((s) => s.placeId);
    expect(placeIds).not.toContain('deoksugung');
    expect(placeIds).not.toContain('changdeokgung');
    expect(placeIds).not.toContain('namsangol-hanok-village');
    expect(placeIds).not.toContain('national-museum-of-korea');
    expect(placeIds).toContain('changgyeonggung'); // the only unused open alternative
    const rejectedIds = rec.rejected.map((item) => item.place.id);
    for (const used of ['deoksugung', 'changdeokgung', 'namsangol-hanok-village', 'national-museum-of-korea']) {
      expect(rejectedIds).not.toContain(used);
    }
  });
});

describe('Official 2027 Korean public holidays (verified, sourced)', () => {
  it('ships 24 dated entries: 17 public holidays + 7 substitute holidays', () => {
    expect(HOLIDAYS_2027).toHaveLength(24);
    expect(HOLIDAYS_2027.filter((h) => h.kind === 'public')).toHaveLength(17);
    expect(HOLIDAYS_2027.filter((h) => h.kind === 'substitute')).toHaveLength(7);
    expect(new Set(HOLIDAYS_2027.map((h) => h.date)).size).toBe(24);
    expect(HOLIDAYS_VERIFIED_ON).toBe('2026-12-22');
    expect(HOLIDAY_SOURCES.length).toBeGreaterThanOrEqual(4);
    expect(HOLIDAY_SOURCES.some((s) => s.url.includes('korea.kr/briefing'))).toBe(true);
    expect(HOLIDAY_SOURCES.some((s) => s.url.includes('astro.kasi.re.kr'))).toBe(true);
  });

  it('matches the official 2027 월력요항 dates and weekdays', () => {
    const expected: Record<string, [number, string]> = {
      '2027-01-01': [5, '신정'],
      '2027-02-06': [6, '설날 연휴'],
      '2027-02-07': [0, '설날'],
      '2027-02-08': [1, '설날 연휴'],
      '2027-02-09': [2, '대체공휴일 (설날)'],
      '2027-03-01': [1, '삼일절'],
      '2027-05-01': [6, '노동절'],
      '2027-05-03': [1, '대체공휴일 (노동절)'],
      '2027-05-05': [3, '어린이날'],
      '2027-05-13': [4, '부처님오신날'],
      '2027-06-06': [0, '현충일'],
      '2027-07-17': [6, '제헌절'],
      '2027-07-19': [1, '대체공휴일 (제헌절)'],
      '2027-08-15': [0, '광복절'],
      '2027-08-16': [1, '대체공휴일 (광복절)'],
      '2027-09-14': [2, '추석 연휴'],
      '2027-09-15': [3, '추석'],
      '2027-09-16': [4, '추석 연휴'],
      '2027-10-03': [0, '개천절'],
      '2027-10-04': [1, '대체공휴일 (개천절)'],
      '2027-10-09': [6, '한글날'],
      '2027-10-11': [1, '대체공휴일 (한글날)'],
      '2027-12-25': [6, '기독탄신일'],
      '2027-12-27': [1, '대체공휴일 (기독탄신일)'],
    };
    for (const [date, [weekday, koreanName]] of Object.entries(expected)) {
      expect(weekdayOf(date), `${date} weekday`).toBe(weekday);
      expect(getOfficialHoliday(date)?.koreanName, `${date} name`).toBe(koreanName);
    }
    expect(Object.keys(expected)).toHaveLength(24);
    expect(lunarHolidayDates()).toHaveLength(7);
  });

  it('covers 2027 only and says so honestly for 2028', () => {
    expect(isHolidayDataCovered('2027-03-02')).toBe(true);
    expect(isHolidayDataCovered('2028-01-05')).toBe(false);
    const set2027 = buildHolidaySet('2027-03-02');
    expect(set2027.has('2027-03-01')).toBe(true);
    expect(set2027.has('2027-12-27')).toBe(true);
    const sim = buildHolidaySet('2027-01-05', true, '2027-01-04');
    expect(sim.has('2027-01-04')).toBe(true);
    expect(buildHolidaySet('2028-01-05').size).toBe(0);
  });

  it('2027-03-01 (삼일절, Monday) → 2027-03-02 (Tuesday): Gyeongbokgung closed and Deoksugung shifted closed', () => {
    const holidays = buildHolidaySet(HOLIDAY_DEMO_DATE);
    const gb1 = checkStop(getPlace('gyeongbokgung'), '2027-03-01', '10:00', 60, holidays);
    expect(gb1.verdict).toBe('GO'); // Monday, open
    const ds1 = checkStop(getPlace('deoksugung'), '2027-03-01', '10:00', 60, holidays);
    expect(ds1.verdict).toBe('GO');
    expect(ds1.code).toBe('OPEN_HOLIDAY_EXCEPTION');

    const gb2 = checkStop(getPlace('gyeongbokgung'), '2027-03-02', '09:30', 90, holidays);
    expect(gb2.code).toBe('CLOSED_WEEKDAY');
    const ds2 = checkStop(getPlace('deoksugung'), '2027-03-02', '09:30', 90, holidays);
    expect(ds2.code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(ds2.shiftedFrom).toBe('2027-03-01');

    const demo = checkItinerary(HOLIDAY_DEMO_STOPS, HOLIDAY_DEMO_DATE, holidays);
    expect(demo.counts).toEqual({ go: 3, caution: 0, closed: 2 });
    expect(demo.failedBackups.length).toBeGreaterThanOrEqual(2);
    expect(demo.results.find((r) => r.place.id === 'changdeokgung')?.check.code).toBe('CLOSED_SHIFTED_HOLIDAY');
  });

  it('other 2027 Monday-holiday shifts are handled: 02-10, 05-04, 07-20, 08-17, 09-17, 10-05, 10-12, 12-28', () => {
    const holidays = buildHolidaySet('2027-01-01');
    expect(checkStop(getPlace('gyeongbokgung'), '2027-02-10', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('deoksugung'), '2027-05-04', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('changdeokgung'), '2027-07-20', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('deoksugung'), '2027-08-17', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('gyeongbokgung'), '2027-09-17', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('deoksugung'), '2027-10-05', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('deoksugung'), '2027-10-12', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    expect(checkStop(getPlace('deoksugung'), '2027-12-28', '10:00', 60, holidays).code).toBe('CLOSED_SHIFTED_HOLIDAY');
    // 2027-09-17 is a Friday: Gyeongbokgung's Tuesday closure shifted past the 3-day Chuseok run; Monday-closed palaces are open.
    expect(checkStop(getPlace('deoksugung'), '2027-09-17', '10:00', 60, holidays).verdict).toBe('GO');
    // 2027-06-07 Monday after Sunday Memorial Day: normal Monday closure (no shift).
    expect(checkStop(getPlace('changdeokgung'), '2027-06-07', '10:00', 60, holidays).code).toBe('CLOSED_WEEKDAY');
  });
});

describe('Data warnings & source coherence (P1-04)', () => {
  it('warns when the date is outside 2027 official holiday coverage', () => {
    const result = checkItinerary(
      [{ id: 'g1', placeId: 'gyeongbokgung', start: '10:00', durationMin: 90 }],
      '2028-01-05',
      buildHolidaySet('2028-01-05'),
    );
    expect(result.conflicts).toHaveLength(0);
    expect(result.dataWarnings).toHaveLength(1);
    expect(result.dataWarnings[0].code).toBe('HOLIDAY_DATA_UNAVAILABLE');
    expect(result.issueTypes).toEqual(['data-gap']);
  });

  it('flags the N Seoul Tower planned closure as a planned notice, not a confirmed daily status', () => {
    const result = checkItinerary(
      [{ id: 'g4', placeId: 'n-seoul-tower', start: '18:00', durationMin: 60 }],
      '2027-02-10',
      buildHolidaySet('2027-02-10'),
    );
    expect(result.results[0].check.code).toBe('CLOSED_SPECIAL');
    expect(result.results[0].check.headline).toContain('Planned closure notice');
    expect(result.results[0].check.reason).toContain('planned temporary closure');
    expect(result.dataWarnings.map((w) => w.code)).toContain('PLANNED_CLOSURE_NOTICE');
    expect(result.issueTypes).toEqual(['closed', 'data-gap']);
  });

  it('flags the museum lunar-holiday gap on Seollal and Chuseok only', () => {
    const seollal = checkItinerary(
      [{ id: 'g2', placeId: 'national-museum-of-korea', start: '10:00', durationMin: 60 }],
      '2027-02-08',
      buildHolidaySet('2027-02-08'),
    );
    expect(seollal.dataWarnings.map((w) => w.code)).toEqual(['UNPUBLISHED_LUNAR_CLOSURE']);
    const chuseok = checkItinerary(
      [{ id: 'g3', placeId: 'national-museum-of-korea', start: '10:00', durationMin: 60 }],
      '2027-09-15',
      buildHolidaySet('2027-09-15'),
    );
    expect(chuseok.dataWarnings.map((w) => w.code)).toEqual(['UNPUBLISHED_LUNAR_CLOSURE']);
    const normalDay = checkItinerary(
      [{ id: 'ok', placeId: 'national-museum-of-korea', start: '10:00', durationMin: 60 }],
      '2027-01-06',
      buildHolidaySet('2027-01-06'),
    );
    expect(normalDay.dataWarnings).toHaveLength(0);
  });

  it('Sungnyemun no longer uses the Changdeokgung group code; Changgyeonggung uses its own code (cgg)', () => {
    const sungnyemun = getPlace('sungnyemun');
    expect(sungnyemun.sourceUrl).toBe('https://royal.khs.go.kr/ROYAL/contents/R702000000.do');
    expect(sungnyemun.sourceUrl).not.toContain('schGroupCode=cdg');
    expect(sungnyemun.caveat).toContain('free');
    const changgyeonggung = getPlace('changgyeonggung');
    expect(changgyeonggung.sourceUrl).toContain('schGroupCode=cgg');
    expect(changgyeonggung.extraSources?.[0].url).toContain('schGroupCode=cgg');
    const namsangol = getPlace('namsangol-hanok-village');
    expect(namsangol.verifiedOn).toBe('2026-12-22');
  });
});

describe('Zero-DB share URL (fragment, no personal data) — re-validates on open', () => {
  const stops = [
    { id: 's1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90, lockPlace: true },
    { id: 's2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
    { id: 's3', placeId: 'namsangol-hanok-village', start: '16:00', durationMin: 90, lockTime: true },
  ];

  it('round-trips date, stops, durations, locks and the holiday simulation flag', () => {
    const url = buildShareUrl(stops, '2027-03-02', true, 'https://seoul-plancheck.amplify.app/?x=1#old');
    expect(url.startsWith('https://seoul-plancheck.amplify.app/?x=1' + SHARE_HASH_PREFIX)).toBe(true);
    expect(url).not.toContain('#old');
    const encoded = encodePlanPayload(stops, '2027-03-02', true);
    const decoded = decodePlanPayload(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.date).toBe('2027-03-02');
    expect(decoded?.simulatePreviousDay).toBe(true);
    expect(decoded?.stops).toEqual([
      { id: 'shared-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90, lockPlace: true },
      { id: 'shared-2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
      { id: 'shared-3', placeId: 'namsangol-hanok-village', start: '16:00', durationMin: 90, lockTime: true },
    ]);
    const hash = url.slice(url.indexOf('#'));
    expect(parsePlanFromHash(hash)?.stops).toHaveLength(3);
  });

  it('contains only the documented plan fields — no names, phones, booking refs or hotel addresses', () => {
    const encoded = encodePlanPayload(stops, '2027-03-02', false);
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const json = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))),
    ) as Record<string, unknown>;
    expect(Object.keys(json).sort()).toEqual(['d', 's', 'v']);
    expect(json.v).toBe(2);
    const s = json.s as unknown[];
    expect(s).toHaveLength(3);
    for (const tuple of s) {
      expect(Array.isArray(tuple)).toBe(true);
      expect((tuple as unknown[]).length).toBe(4);
    }
  });

  it('re-validates a shared plan with the current rules (non-demanding shared plan becomes CLOSED)', () => {
    // A link created on a normal Tuesday for Gyeongbokgung.
    const encoded = encodePlanPayload(
      [{ id: 's1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 }],
      '2027-01-05',
      false,
    );
    const decoded = decodePlanPayload(encoded);
    expect(decoded).not.toBeNull();
    const recheck = checkItinerary(decoded!.stops, decoded!.date, buildHolidaySet(decoded!.date));
    expect(recheck.results[0].check.verdict).toBe('CLOSED');
    expect(recheck.issueTypes).toEqual(['closed']);
  });

  it('rejects malformed, wrong-version, unknown-place, duplicate-place and invalid-time payloads', () => {
    expect(decodePlanPayload('not-base64!!')).toBeNull();
    expect(decodePlanPayload('')).toBeNull();
    expect(decodePlanPayload('a'.repeat(5000))).toBeNull();
    const b64 = (value: unknown) =>
      btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodePlanPayload(b64({ v: 1, d: '2027-01-05', s: [] }))).toBeNull();
    expect(decodePlanPayload(b64({ v: 2, d: '2027-02-30', s: [] }))).toBeNull();
    expect(decodePlanPayload(b64({ v: 2, d: '2027-01-05', s: [['not-a-place', '09:30', 60, 0]] }))).toBeNull();
    expect(
      decodePlanPayload(
        b64({
          v: 2,
          d: '2027-01-05',
          s: [
            ['gyeongbokgung', '09:30', 60, 0],
            ['gyeongbokgung', '12:00', 60, 0],
          ],
        }),
      ),
    ).toBeNull();
    expect(decodePlanPayload(b64({ v: 2, d: '2027-01-05', s: [['gyeongbokgung', '25:99', 60, 0]] }))).toBeNull();
    expect(decodePlanPayload(b64({ v: 2, d: '2027-01-05', s: [['gyeongbokgung', '09:30', 999, 0]] }))).toBeNull();
    expect(decodePlanPayload(b64({ v: 2, d: '2027-01-05', s: [['gyeongbokgung', '09:30', 60, 9]] }))).toBeNull();
    expect(parsePlanFromHash('#other=123')).toBeNull();
  });
});

describe('40-itinerary evaluation — v2 agrees with the human answer key', () => {
  it('every eval itinerary passes the v2 check against its expected issue set', () => {
    for (const itinerary of EVAL_ITINERARIES) {
      const result = checkV2(itinerary);
      expect(result.issueTypes, `${itinerary.id} ${itinerary.title}`).toEqual(itinerary.expected.issues);
      expect(result.issueTypes.length === 0 ? 'valid' : 'invalid', itinerary.id).toBe(itinerary.expected.verdict);
    }
  });
});

describe('Fix my day uses only verified unused alternatives', () => {
  it('never swaps to a place that is already in the day', () => {
    const holidays = buildHolidaySet(HOLIDAY_DEMO_DATE);
    const fix = fixMyDay(HOLIDAY_DEMO_STOPS, HOLIDAY_DEMO_DATE, holidays);
    const placeIds = fix.afterStops.map((s) => s.placeId);
    expect(new Set(placeIds).size).toBe(placeIds.length);
  });
});
