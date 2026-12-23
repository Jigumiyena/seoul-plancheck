import { describe, expect, it } from 'vitest';
import {
  PASTE_EXAMPLE,
  matchPlace,
  parsePasteItinerary,
  toItineraryStops,
} from '../pasteItinerary';
import { CITIES, DEFAULT_CITY_ID, getCity, isCityLive, liveCities, soonCities } from '../../data/cities';
import { PLACES } from '../../data/places';
import { buildQrMatrix, qrPathData } from '../qr';
import { guestMessage } from '../../components/guestMessage';

describe('v3.2 paste-itinerary parser', () => {
  it('parses four timed stops from the example day in order', () => {
    const result = parsePasteItinerary(PASTE_EXAMPLE);
    expect(result.matchedCount).toBe(4);
    expect(result.totalCandidates).toBe(4);
    expect(result.uncovered).toHaveLength(0);
    expect(result.stops.map((stop) => stop.placeId)).toEqual([
      'gyeongbokgung',
      'bukchon-red-zone',
      'namsangol-hanok-village',
      'cafe-dalgang',
    ]);
    expect(result.stops.map((stop) => stop.start)).toEqual(['10:00', '12:30', '15:30', '18:00']);
    expect(result.stops.every((stop) => stop.timeGiven)).toBe(true);
  });

  it('returns an empty result for blank text', () => {
    const result = parsePasteItinerary('   \n\n  ');
    expect(result.matchedCount).toBe(0);
    expect(result.totalCandidates).toBe(0);
    expect(result.stops).toHaveLength(0);
    expect(result.ignoredCount).toBe(0);
  });

  it('accepts 12-hour times with am/pm and an explicit duration', () => {
    const result = parsePasteItinerary('1:30pm Changdeokgung Palace 90 min');
    expect(result.stops).toHaveLength(1);
    expect(result.stops[0]).toMatchObject({
      placeId: 'changdeokgung',
      start: '13:30',
      durationMin: 90,
      timeGiven: true,
    });
  });

  it('accepts a bare hour with am/pm ("9 am Gyeongbokgung")', () => {
    const result = parsePasteItinerary('9 am Gyeongbokgung');
    expect(result.stops[0]).toMatchObject({ placeId: 'gyeongbokgung', start: '09:00' });
  });

  it('accepts Korean times and Korean place names', () => {
    const result = parsePasteItinerary('오전 10:00 경복궁\n14:00 국립중앙박물관');
    expect(result.matchedCount).toBe(2);
    expect(result.stops[0]).toMatchObject({ placeId: 'gyeongbokgung', start: '10:00' });
    expect(result.stops[1]).toMatchObject({ placeId: 'national-museum-of-korea', start: '14:00' });
  });

  it('reads a time range as start time + stay ("10:00–11:30")', () => {
    const result = parsePasteItinerary('10:00–11:30 Gyeongbokgung Palace');
    expect(result.stops[0]).toMatchObject({ start: '10:00', durationMin: 90 });
  });

  it('keeps timed lines that match none of the 32 places as honest "not covered" notes', () => {
    const result = parsePasteItinerary(
      [
        '10:00 Gyeongbokgung Palace',
        '11:00 Stray Kids cafe',
        '12:00 Gangnam skincare clinic',
        '13:00 N Seoul Tower',
      ].join('\n'),
    );
    expect(result.matchedCount).toBe(2);
    expect(result.totalCandidates).toBe(4);
    expect(result.uncovered.map((line) => line.query)).toEqual(['Stray Kids cafe', 'Gangnam skincare clinic']);
    expect(result.stops.map((stop) => stop.placeId)).toEqual(['gyeongbokgung', 'n-seoul-tower']);
  });

  it('never guesses a place for plain notes or day headers', () => {
    const result = parsePasteItinerary('Day 2 in Seoul\n\nLunch break\nBudgets: 50,000 won');
    expect(result.matchedCount).toBe(0);
    expect(result.totalCandidates).toBe(0);
    expect(result.ignoredCount).toBe(3);
  });

  it('disambiguates N Seoul Tower (observatory) from N Seoul Tower Plaza and Seoul Sky', () => {
    expect(matchPlace('N Seoul Tower')).toBe('n-seoul-tower');
    expect(matchPlace('N Seoul Tower Plaza')).toBe('n-seoul-tower-plaza');
    expect(matchPlace('서울타워플라자')).toBe('n-seoul-tower-plaza');
    expect(matchPlace('Lotte World Tower Seoul Sky')).toBe('seoul-sky');
    expect(matchPlace('서울스카이')).toBe('seoul-sky');
  });

  it('disambiguates National Museum of Korea from National Folk Museum of Korea', () => {
    expect(matchPlace('National Museum of Korea')).toBe('national-museum-of-korea');
    expect(matchPlace('National Folk Museum of Korea')).toBe('national-folk-museum');
    expect(matchPlace('국립민속박물관')).toBe('national-folk-museum');
  });

  it('matches common short aliases and the Korean names of all 32 places', () => {
    expect(matchPlace('Gyeongbokgung')).toBe('gyeongbokgung');
    expect(matchPlace('Deoksugung')).toBe('deoksugung');
    expect(matchPlace('DDP')).toBe('ddp');
    expect(matchPlace('광장시장')).toBe('gwangjang-market');
    expect(matchPlace('별마당 도서관')).toBe('starfield-library');
    expect(matchPlace('명동 야시장')).toBe('myeongdong-night-market');
    for (const place of PLACES) {
      expect(matchPlace(place.koreanName), place.koreanName).toBe(place.id);
      expect(matchPlace(place.name), place.name).toBe(place.id);
    }
  });

  it('assigned a time to an untimed place line (10:00 → + stay + 30 min buffer)', () => {
    const result = parsePasteItinerary('Gyeongbokgung Palace\nBukchon Hanok Village');
    expect(result.matchedCount).toBe(2);
    expect(result.stops[0]).toMatchObject({ placeId: 'gyeongbokgung', start: '10:00', timeGiven: false });
    expect(result.stops[1].timeGiven).toBe(false);
    expect(result.stops[1].start).toBe('12:00');
  });

  it('ignores an invalid clock time (25:00) and still matches the place', () => {
    const result = parsePasteItinerary('25:00 Gyeongbokgung Palace');
    expect(result.lines[0].time).toBeNull();
    expect(result.stops[0]).toMatchObject({ placeId: 'gyeongbokgung', timeGiven: false, start: '10:00' });
  });

  it('de-duplicates the same place and sorts stops by start time', () => {
    const result = parsePasteItinerary(
      ['15:30 Namsangol Hanok Village', '09:30 Gyeongbokgung Palace', '12:00 Gyeongbokgung Palace'].join('\n'),
    );
    expect(result.matchedCount).toBe(2);
    expect(result.stops.map((stop) => stop.placeId)).toEqual(['gyeongbokgung', 'namsangol-hanok-village']);
    expect(result.stops.map((stop) => stop.start)).toEqual(['09:30', '15:30']);
  });

  it('toItineraryStops produces stable paste-N ids with durations', () => {
    const result = parsePasteItinerary('10:00 Gyeongbokgung Palace 120 min\n13:30 Cafe Dalgang');
    const stops = toItineraryStops(result.stops, 'paste');
    expect(stops).toEqual([
      { id: 'paste-1', placeId: 'gyeongbokgung', start: '10:00', durationMin: 120 },
      { id: 'paste-2', placeId: 'cafe-dalgang', start: '13:30', durationMin: 45 },
    ]);
  });
});

describe('v3.2 city selector data', () => {
  it('lists Seoul as live and three honest "Soon" cities', () => {
    expect(CITIES).toHaveLength(4);
    expect(CITIES.map((city) => city.id)).toEqual(['seoul', 'busan', 'gyeongju', 'jeju']);
    expect(DEFAULT_CITY_ID).toBe('seoul');
    expect(liveCities()).toHaveLength(1);
    expect(soonCities().map((city) => city.id)).toEqual(['busan', 'gyeongju', 'jeju']);
  });

  it('Seoul carries the real 32-place count; Soon cities have no place data', () => {
    const seoul = getCity('seoul');
    expect(seoul?.label).toBe(`Seoul (Live · ${PLACES.length} places)`);
    expect(seoul?.places).toBe(32);
    for (const id of ['busan', 'gyeongju', 'jeju']) {
      const city = getCity(id);
      expect(city?.status).toBe('soon');
      expect(city?.places).toBeNull();
      expect(city?.label).toMatch(/\(Soon\)$/);
      expect(city?.note).toMatch(/no verified/);
      expect(isCityLive(id)).toBe(false);
    }
    expect(isCityLive('seoul')).toBe(true);
    expect(getCity('tokyo')).toBeUndefined();
    expect(isCityLive('tokyo')).toBe(false);
  });
});

describe('v3.2 client-side QR', () => {
  const url = 'https://seoul-plancheck.amplify.app/#plan=eyJ2IjoyLCJkIjoiMjAyNy0wMy0wMiJ9';

  it('builds a deterministic QR matrix with valid finder patterns', () => {
    const a = buildQrMatrix(url);
    const b = buildQrMatrix(url);
    expect(a.count).toBeGreaterThanOrEqual(21);
    expect(a.modules).toHaveLength(a.count);
    expect(a.modules.every((row) => row.length === a.count)).toBe(true);
    expect(a.modules).toEqual(b.modules);

    // Top-left finder pattern: dark ring, light inner ring, dark 3×3 core.
    expect(a.modules[0][0]).toBe(true);
    expect(a.modules[0][6]).toBe(true);
    expect(a.modules[1][1]).toBe(false);
    expect(a.modules[3][3]).toBe(true);
    // Bottom-right module of the other two finders is dark.
    expect(a.modules[0][a.count - 1]).toBe(true);
    expect(a.modules[a.count - 1][0]).toBe(true);
  });

  it('renders one path command per dark module and changes with the value', () => {
    const matrix = buildQrMatrix(url);
    const path = qrPathData(matrix);
    const dark = matrix.modules.flat().filter(Boolean).length;
    expect(path.match(/M/g)).toHaveLength(dark);
    expect(path.startsWith('M0 0h1v1h-1z')).toBe(true);
    expect(qrPathData(buildQrMatrix('https://example.com/#plan=other'))).not.toBe(path);
  });
});

describe('v3.2 guest message templates', () => {
  const url = 'https://seoul-plancheck.amplify.app/#plan=abc';
  it('English template names the tool, the free/no-login promise, the link and the verified month', () => {
    const message = guestMessage('en', url);
    expect(message).toContain('Korea PlanCheck');
    expect(message).toContain('free, no login');
    expect(message).toContain(url);
    expect(message).toContain('Dec 2026');
  });
  it('Korean template is plain Korean and carries the same link', () => {
    const message = guestMessage('ko', url);
    expect(message).toContain('서울 일정을 Korea PlanCheck로');
    expect(message).toContain('무료·로그인 없음');
    expect(message).toContain(url);
    expect(message).toContain('2026년 12월 공식 출처');
  });
});
