import type { ItineraryStop } from '../engine/types';

/**
 * "Sample Wednesday" — a neutral winter Wednesday (Jan 6, 2027) where every
 * stop fits the published hours and the estimated transfer buffers.
 */
export const SAMPLE_DATE = '2027-01-06';

export const SAMPLE_STOPS: ItineraryStop[] = [
  { id: 'sample-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
  { id: 'sample-2', placeId: 'bukchon-red-zone', start: '13:00', durationMin: 90 },
  { id: 'sample-3', placeId: 'namsangol-hanok-village', start: '15:30', durationMin: 90 },
  { id: 'sample-4', placeId: 'cafe-dalgang', start: '17:30', durationMin: 45 },
];

/**
 * "Try a Tuesday in Seoul" — a normal winter Tuesday (Jan 5, 2027).
 * Gyeongbokgung is closed on Tuesdays and the N Seoul Tower observatory has a
 * planned closure notice for Jan–Mar 2027. Cafe Dalgang at 19:30 runs past its
 * 20:00 closing (CAUTION). All stops are spaced so that no visits overlap and
 * every estimated transfer buffer is respected (fixed in v2 — v1 had a
 * 15-minute overlap between N Seoul Tower and Cafe Dalgang).
 */
export const DEMO_DATE = '2027-01-05';

export const DEMO_STOPS: ItineraryStop[] = [
  { id: 'demo-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
  { id: 'demo-2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
  { id: 'demo-3', placeId: 'changdeokgung', start: '13:30', durationMin: 90 },
  { id: 'demo-4', placeId: 'namsangol-hanok-village', start: '15:30', durationMin: 90 },
  { id: 'demo-5', placeId: 'n-seoul-tower', start: '17:45', durationMin: 75 },
  { id: 'demo-6', placeId: 'cafe-dalgang', start: '19:30', durationMin: 45 },
];

/**
 * "Try a Tuesday after a Holiday" — the real 2027 case:
 * Monday March 1, 2027 is 삼일절 (Independence Movement Day, official public
 * holiday from the 2027 월력요항). The next day, Tuesday March 2, 2027:
 *  - Gyeongbokgung is closed as usual on a Tuesday (CLOSED_WEEKDAY).
 *  - Deoksugung (the usual Tuesday backup), Changdeokgung, Changgyeonggung and
 *    Sungnyemun have their Monday closure shifted to Tuesday
 *    (CLOSED_SHIFTED_HOLIDAY) — so the backup plan fails too.
 */
export const HOLIDAY_DEMO_DATE = '2027-03-02';

export const HOLIDAY_DEMO_STOPS: ItineraryStop[] = [
  { id: 'holiday-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
  { id: 'holiday-2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
  { id: 'holiday-3', placeId: 'changdeokgung', start: '13:30', durationMin: 90 },
  { id: 'holiday-4', placeId: 'namsangol-hanok-village', start: '15:30', durationMin: 90 },
  { id: 'holiday-5', placeId: 'cafe-dalgang', start: '18:00', durationMin: 45 },
];

/**
 * "Hotel concierge example" — a guest's last day on Tuesday Jan 5, 2027 with
 * a locked 4:00 PM appointment at Namsangol Hanok Village (lockTime). Two
 * conflicts (Gyeongbokgung Tuesday closure, N Seoul Tower planned closure) can
 * be fixed in one click without moving the locked 4:00 PM stop.
 */
export const CONCIERGE_DEMO_DATE = '2027-01-05';

export const CONCIERGE_DEMO_STOPS: ItineraryStop[] = [
  { id: 'concierge-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
  { id: 'concierge-2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
  { id: 'concierge-3', placeId: 'n-seoul-tower', start: '13:30', durationMin: 75 },
  {
    id: 'concierge-4',
    placeId: 'namsangol-hanok-village',
    start: '16:00',
    durationMin: 90,
    lockTime: true,
  },
  { id: 'concierge-5', placeId: 'cafe-dalgang', start: '18:30', durationMin: 45 },
];

export const DURATION_OPTIONS = [30, 45, 60, 75, 90, 120] as const;
