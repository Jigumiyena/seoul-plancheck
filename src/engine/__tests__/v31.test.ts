import { describe, expect, it } from 'vitest';
import { checkItinerary } from '../checkItinerary';
import { checkStop, issueTypeForCode } from '../checkPlace';
import { fixMyDay } from '../fixMyDay';
import { buildHolidaySet } from '../../data/holidays2027';
import { ALL_PLACE_IDS, getPlace, PLACE_MAP } from '../../data/places';
import {
  TRANSFER_VERIFIED_ON,
  VERIFIED_TRANSFERS,
  allTransferEstimates,
  getTransferEstimate,
} from '../../data/transferTimes';

function check(placeId: string, date: string, start: string, durationMin: number) {
  return checkStop(getPlace(placeId), date, start, durationMin, buildHolidaySet(date));
}

describe('P0-01 — an unpublished calendar date is never a hard Looks good / Can\'t visit (Seoul Sky)', () => {
  it('Seoul Sky 2027-02-01 18:00 (inside the projected pattern) → Check first, not Looks good', () => {
    const result = check('seoul-sky', '2027-02-01', '18:00', 60);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('HOURS_NOT_PUBLISHED');
    expect(result.uncertain).toBe(true);
    expect(result.headline).toContain('Check first');
    expect(result.reason).toContain('have not been published yet');
    expect(result.reason).toContain('this visit may work');
    expect(result.reason).toContain('Confirm with the official calendar before booking');
    expect(issueTypeForCode(result.code)).toBe('data-gap');
  });

  it('Seoul Sky 2027-02-01 20:15 (after the projected 20:00 last entry) → Possible late arrival, not Can\'t visit', () => {
    const result = check('seoul-sky', '2027-02-01', '20:15', 60);
    expect(result.verdict).toBe('CAUTION');
    expect(result.code).toBe('HOURS_NOT_PUBLISHED_LATE');
    expect(result.uncertain).toBe(true);
    expect(result.headline).toBe('Possible late arrival — the projected last entry is 8:00 PM');
    expect(result.reason).toContain('have not been published yet');
    expect(result.reason).toContain('may be too late');
  });

  it('unpublished dates also stay Check first before the projected opening / past the projected close', () => {
    const early = check('seoul-sky', '2027-02-01', '08:30', 60);
    expect(early.verdict).toBe('CAUTION');
    expect(early.code).toBe('HOURS_NOT_PUBLISHED');
    expect(early.headline).toContain('projected opening time is 10:00 AM');
    const soon = check('seoul-sky', '2027-02-01', '20:00', 120);
    expect(soon.verdict).toBe('CAUTION');
    expect(soon.code).toBe('HOURS_NOT_PUBLISHED');
    expect(soon.headline).toContain('projected closing time (9:00 PM)');
  });

  it('the published calendar boundary is intact: through 2027-01-31 the rules stay hard', () => {
    expect(check('seoul-sky', '2027-01-31', '20:00', 60).verdict).toBe('GO');
    const late = check('seoul-sky', '2027-01-31', '20:15', 60);
    expect(late.verdict).toBe('CLOSED');
    expect(late.code).toBe('TOO_LATE_FOR_LAST_ENTRY');
    expect(check('seoul-sky', '2027-02-01', '20:15', 60).verdict).not.toBe('CLOSED');
  });

  it('the top summary counts put the unpublished stop in "check first" (not "look good" / "can\'t visit")', () => {
    const result = checkItinerary(
      [{ id: 'sky', placeId: 'seoul-sky', start: '20:15', durationMin: 60 }],
      '2027-02-01',
      buildHolidaySet('2027-02-01'),
    );
    expect(result.counts).toEqual({ go: 0, caution: 1, closed: 0 });
    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].kind).toBe('stop');
    if (result.conflicts[0].kind === 'stop') {
      expect(result.conflicts[0].issueType).toBe('data-gap');
      expect(result.conflicts[0].uncertain).toBe(true);
    }
    expect(result.dataWarnings.map((w) => w.code)).toEqual(['CALENDAR_NOT_PUBLISHED']);
    expect(result.issueTypes).toEqual(['data-gap']);
  });

  it('Fix my day offers a suggestion and does NOT silently move an unpublished stop', () => {
    const holidays = buildHolidaySet('2027-02-01');
    const stops = [{ id: 'sky', placeId: 'seoul-sky', start: '20:15', durationMin: 60 }];
    const fix = fixMyDay(stops, '2027-02-01', holidays);
    expect(fix.changes).toHaveLength(0);
    expect(fix.afterStops).toEqual(stops);
    expect(fix.afterStops[0].start).toBe('20:15');
    expect(fix.unresolved).toHaveLength(1);
    expect(fix.unresolved[0].suggestion?.kind).toBe('time');
    expect(fix.unresolved[0].suggestion?.start).toBe('20:00');
    expect(fix.unresolved[0].suggestion?.headline).toContain('8:00 PM or earlier');
    expect(fix.unresolved[0].reason).toContain('did not change this stop');
  });

  it('Fix my day still repairs a hard conflict in the same day while leaving the unpublished stop as a suggestion', () => {
    const holidays = buildHolidaySet('2027-02-01');
    const stops = [
      { id: 'w1', placeId: 'war-memorial-of-korea', start: '10:00', durationMin: 90 },
      { id: 'sky', placeId: 'seoul-sky', start: '20:15', durationMin: 60 },
    ];
    const fix = fixMyDay(stops, '2027-02-01', holidays);
    const war = fix.changes.find((change) => change.stopId === 'w1');
    expect(war?.after.placeId).toBe('national-museum-of-korea');
    expect(fix.afterStops.find((stop) => stop.id === 'sky')?.start).toBe('20:15');
    expect(fix.changes.some((change) => change.stopId === 'sky')).toBe(false);
    const skyUnresolved = fix.unresolved.find((item) => item.stopId === 'sky');
    expect(skyUnresolved?.suggestion?.kind).toBe('time');
    expect(skyUnresolved?.suggestion?.start).toBe('20:00');
  });
});

describe('P0-01 — monthly closure notice (The Hyundai Seoul) and seasonal feature notice (Banpo Hangang Park)', () => {
  it('The Hyundai Seoul on a Monday → Check first, never a hard Looks good', () => {
    const monday = check('the-hyundai-seoul', '2027-01-11', '13:00', 60);
    expect(monday.verdict).toBe('CAUTION');
    expect(monday.code).toBe('MONTHLY_CLOSURE_NOT_CHECKED');
    expect(monday.uncertain).toBe(true);
    expect(monday.headline).toBe('Check first — The Hyundai Seoul closes one Monday a month');
    expect(monday.reason).toContain('posted only for the current month');
    expect(issueTypeForCode(monday.code)).toBe('data-gap');
  });

  it('The Hyundai Seoul on a non-Monday keeps its published hours (Friday 20:00 → Looks good + data note)', () => {
    const friday = check('the-hyundai-seoul', '2027-01-08', '20:00', 30);
    expect(friday.verdict).toBe('GO');
    expect(friday.uncertain).toBeUndefined();
    const result = checkItinerary(
      [{ id: 'h1', placeId: 'the-hyundai-seoul', start: '20:00', durationMin: 30 }],
      '2027-01-08',
      buildHolidaySet('2027-01-08'),
    );
    expect(result.conflicts).toHaveLength(0);
    expect(result.dataWarnings.map((w) => w.code)).toEqual(['MONTHLY_CLOSURE_NOTICE']);
    expect(result.issueTypes).toEqual(['data-gap']);
  });

  it('The Hyundai Seoul on a Monday is a data-gap conflict and Fix my day only suggests a check', () => {
    const result = checkItinerary(
      [{ id: 'h1', placeId: 'the-hyundai-seoul', start: '13:00', durationMin: 60 }],
      '2027-01-11',
      buildHolidaySet('2027-01-11'),
    );
    expect(result.counts).toEqual({ go: 0, caution: 1, closed: 0 });
    expect(result.issueTypes).toEqual(['data-gap']);
    expect(result.conflicts[0].kind === 'stop' && result.conflicts[0].uncertain).toBe(true);
    const fix = fixMyDay(
      [{ id: 'h1', placeId: 'the-hyundai-seoul', start: '13:00', durationMin: 60 }],
      '2027-01-11',
      buildHolidaySet('2027-01-11'),
    );
    expect(fix.changes).toHaveLength(0);
    expect(fix.afterStops[0].start).toBe('13:00');
    expect(fix.unresolved[0].suggestion?.kind).toBe('check-notice');
  });

  it('Banpo Hangang Park in season (May) → Check first: 2027 fountain season not announced', () => {
    const may = check('banpo-hangang-park', '2027-05-15', '19:00', 60);
    expect(may.verdict).toBe('CAUTION');
    expect(may.code).toBe('SEASONAL_FEATURE_NOT_CHECKED');
    expect(may.uncertain).toBe(true);
    expect(may.headline).toContain("2027 Rainbow Fountain season isn't announced yet");
    expect(may.reason).toContain('park is open 24 hours year-round');
    const result = checkItinerary(
      [{ id: 'b1', placeId: 'banpo-hangang-park', start: '19:00', durationMin: 60 }],
      '2027-05-15',
      buildHolidaySet('2027-05-15'),
    );
    expect(result.counts).toEqual({ go: 0, caution: 1, closed: 0 });
    expect(result.issueTypes).toEqual(['data-gap']);
  });

  it('Banpo Hangang Park out of season (January) → Check first: the fountain runs April–October only', () => {
    const jan = check('banpo-hangang-park', '2027-01-13', '19:00', 60);
    expect(jan.verdict).toBe('CAUTION');
    expect(jan.code).toBe('SEASONAL_FEATURE_NOT_CHECKED');
    expect(jan.headline).toBe('Check first — the Moonlight Rainbow Fountain runs April–October only');
    expect(jan.reason).toContain('out of season');
  });
});

describe('P1-01 — public-holiday Monday wording (no "tuesday–sunday hours" on a Monday holiday)', () => {
  it('War Memorial on 삼일절 (Monday 2027-03-01) explains the holiday exception without weekday-range wording', () => {
    const result = check('war-memorial-of-korea', '2027-03-01', '10:00', 90);
    expect(result.verdict).toBe('GO');
    expect(result.code).toBe('OPEN_HOLIDAY_EXCEPTION');
    expect(result.reason).toContain(
      'Open today under the public-holiday exception. Regular weekday visiting hours apply.',
    );
    expect(result.reason.toLowerCase()).not.toContain('tuesday–sunday');
    expect(result.effectiveHours?.label).toBe('Public-holiday exception — regular weekday hours');
  });

  it('Seoul Museum of History on 삼일절 uses the same wording without the published window label', () => {
    const result = check('seoul-museum-of-history', '2027-03-01', '10:00', 60);
    expect(result.verdict).toBe('GO');
    expect(result.code).toBe('OPEN_HOLIDAY_EXCEPTION');
    expect(result.reason).toContain(
      'Open today under the public-holiday exception. Regular weekday visiting hours apply.',
    );
    expect(result.reason.toLowerCase()).not.toContain('tuesday–sunday');
  });

  it('a normal day still uses the published season label', () => {
    const result = check('gyeongbokgung', '2027-01-06', '09:30', 60);
    expect(result.verdict).toBe('GO');
    expect(result.reason).toContain('winter (nov–feb) hours');
  });
});

describe('P1-02 — verified high-risk transfer pairs (22 static overrides, no runtime API)', () => {
  it('stores exactly 22 verified pairs (within the 15–25 target), all real place ids with sane values', () => {
    const keys = Object.keys(VERIFIED_TRANSFERS);
    expect(keys).toHaveLength(22);
    expect(TRANSFER_VERIFIED_ON).toBe('2026-12-22');
    for (const key of keys) {
      const [a, b] = key.split('|');
      expect(ALL_PLACE_IDS, key).toContain(a);
      expect(ALL_PLACE_IDS, key).toContain(b);
      expect(a < b, `${key} sorted`).toBe(true);
      const entry = VERIFIED_TRANSFERS[key];
      expect(entry.minutes, key).toBeGreaterThan(entry.low);
      expect(entry.low, key).toBeGreaterThanOrEqual(5);
      // Every pair carries measured evidence (same-complex pair: documented walk + lift queue).
      expect(entry.evidence, key).toMatch(/Google Maps transit|Same tower complex/);
    }
  });

  it('the five P0 pairs named in the review use the verified buffers (both directions)', () => {
    // Gwangjang Market ↔ N Seoul Tower Plaza — was 20–30 min (too optimistic: bus + 13 min uphill walk).
    const gwangjang = getTransferEstimate('gwangjang-market', 'n-seoul-tower-plaza');
    expect(gwangjang.minutes).toBe(45);
    expect(gwangjang.rangeLabel).toBe('30–45 min');
    expect(gwangjang.transferSource).toBe('verified-pair');
    expect(gwangjang.estimated).toBe(true);
    expect(gwangjang.transferSourceNote).toContain('Google Maps transit');
    expect(getTransferEstimate('n-seoul-tower-plaza', 'gwangjang-market').minutes).toBe(45);

    // Myeongdong ↔ N Seoul Tower — was 15–20 min.
    const myeongdong = getTransferEstimate('myeongdong-night-market', 'n-seoul-tower');
    expect(myeongdong.minutes).toBe(35);
    expect(myeongdong.rangeLabel).toBe('25–35 min');
    expect(myeongdong.transferSource).toBe('verified-pair');

    // Gyeongbokgung ↔ Seoul Sky (Jongno → Jamsil) — was 35–45 min.
    expect(getTransferEstimate('gyeongbokgung', 'seoul-sky').minutes).toBe(60);
    expect(getTransferEstimate('gyeongbokgung', 'seoul-sky').rangeLabel).toBe('45–60 min');

    // Hongdae ↔ Seoul Sky — was 45–60 min.
    expect(getTransferEstimate('hongdae-yeonnam', 'seoul-sky').minutes).toBe(50);
    expect(getTransferEstimate('hongdae-yeonnam', 'seoul-sky').rangeLabel).toBe('35–50 min');

    // War Memorial ↔ MMCA Seoul — was 25–30 min.
    expect(getTransferEstimate('war-memorial-of-korea', 'mmca-seoul').minutes).toBe(45);
    expect(getTransferEstimate('war-memorial-of-korea', 'mmca-seoul').rangeLabel).toBe('30–45 min');
  });

  it('the same-complex 2–5 min claim was replaced (Plaza → Observatory entrance + lift queue = 10–15 min)', () => {
    const inside = getTransferEstimate('n-seoul-tower-plaza', 'n-seoul-tower');
    expect(inside.minutes).toBe(15);
    expect(inside.rangeLabel).toBe('10–15 min');
    expect(inside.transferSource).toBe('verified-pair');
  });

  it('other verified high-risk pairs carry measured buffers (walk-inclusive, hill, river-crossing)', () => {
    expect(getTransferEstimate('mmca-seoul', 'seoul-museum-of-history').rangeLabel).toBe('20–35 min');
    expect(getTransferEstimate('seongsu-dong', 'the-hyundai-seoul').rangeLabel).toBe('40–55 min');
    expect(getTransferEstimate('seoul-forest', 'banpo-hangang-park').rangeLabel).toBe('45–60 min');
    expect(getTransferEstimate('gyeongbokgung', 'seoul-station-arex').rangeLabel).toBe('20–35 min');
    expect(getTransferEstimate('n-seoul-tower-plaza', 'seoul-station-arex').rangeLabel).toBe('20–35 min');
    expect(getTransferEstimate('gwangjang-market', 'seoul-station-arex').rangeLabel).toBe('10–25 min');
    expect(getTransferEstimate('hongdae-yeonnam', 'seoul-station-arex').rangeLabel).toBe('15–30 min');
    expect(getTransferEstimate('bukchon-red-zone', 'n-seoul-tower-plaza').rangeLabel).toBe('35–50 min');
    expect(getTransferEstimate('bukchon-red-zone', 'namsan-cable-car').rangeLabel).toBe('30–45 min');
    expect(getTransferEstimate('gwangjang-market', 'seoul-sky').rangeLabel).toBe('30–40 min');
    expect(getTransferEstimate('ddp', 'seoul-sky').rangeLabel).toBe('20–35 min');
    expect(getTransferEstimate('gyeongbokgung', 'the-hyundai-seoul').rangeLabel).toBe('35–50 min');
    expect(getTransferEstimate('itaewon', 'myeongdong-night-market').rangeLabel).toBe('20–35 min');
    expect(getTransferEstimate('n-seoul-tower-plaza', 'seoul-sky').rangeLabel).toBe('50–65 min');
    expect(getTransferEstimate('gwangjang-market', 'hongdae-yeonnam').rangeLabel).toBe('20–35 min');
  });

  it('pairs outside the verified table stay on the labelled fallbacks (never "verified-pair")', () => {
    const sameZone = getTransferEstimate('jogyesa', 'gyeongbokgung');
    expect(sameZone.transferSource).toBe('same-zone-fallback');
    expect(sameZone.transferSourceNote).toContain('not individually verified');
    const zone = getTransferEstimate('changgyeonggung', 'namsangol-hanok-village');
    expect(zone.transferSource).toBe('zone-fallback');
    const pairOverride = getTransferEstimate('changdeokgung', 'gyeongbokgung');
    expect(pairOverride.transferSource).toBe('pair-override');
    const estimates = allTransferEstimates(ALL_PLACE_IDS);
    expect(estimates).toHaveLength(32 * 31);
    for (const item of estimates) {
      expect(item.estimate.transferSource, `${item.from}→${item.to}`).toBeTruthy();
      expect(item.estimate.estimated).toBe(true);
      expect(item.estimate.transferSourceNote.length).toBeGreaterThan(3);
    }
  });

  it('a 30-minute gap Gwangjang Market → N Seoul Tower Plaza is now flagged as a tight transfer', () => {
    const result = checkItinerary(
      [
        { id: 'a', placeId: 'gwangjang-market', start: '09:00', durationMin: 60 },
        { id: 'b', placeId: 'n-seoul-tower-plaza', start: '10:30', durationMin: 45 },
      ],
      '2027-01-06',
      buildHolidaySet('2027-01-06'),
    );
    expect(result.transferConflicts).toHaveLength(1);
    const conflict = result.transferConflicts[0];
    expect(conflict.gapMin).toBe(30);
    expect(conflict.requiredMin).toBe(45);
    expect(conflict.shortfallMin).toBe(15);
    expect(conflict.rangeLabel).toBe('30–45 min');
    expect(conflict.transferSource).toBe('verified-pair');
    expect(conflict.reason).toContain('Verified high-risk pair');
    expect(conflict.reason).toContain('Live traffic is not included');
  });

  it('a 60-minute gap for the same pair passes (buffer is 45 min)', () => {
    const result = checkItinerary(
      [
        { id: 'a', placeId: 'gwangjang-market', start: '09:00', durationMin: 60 },
        { id: 'b', placeId: 'n-seoul-tower-plaza', start: '11:00', durationMin: 45 },
      ],
      '2027-01-06',
      buildHolidaySet('2027-01-06'),
    );
    expect(result.transferConflicts).toHaveLength(0);
    expect(PLACE_MAP['gwangjang-market']).toBeDefined();
  });
});
