import type { ItineraryStop } from '../engine/types';

/**
 * "Try a Tuesday in Seoul" demo date.
 * First Tuesday of January 2027 — a normal winter Tuesday inside the
 * N Seoul Tower planned observatory-closure window (Jan–Mar 2027).
 */
export const DEMO_DATE = '2027-01-05';

/** A neutral sample day (Wednesday) where every stop looks good. */
export const SAMPLE_DATE = '2026-12-23';

export const DEMO_STOPS: ItineraryStop[] = [
  { id: 'demo-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
  { id: 'demo-2', placeId: 'bukchon-red-zone', start: '11:30', durationMin: 90 },
  { id: 'demo-3', placeId: 'changdeokgung', start: '13:30', durationMin: 90 },
  { id: 'demo-4', placeId: 'namsangol-hanok-village', start: '15:30', durationMin: 90 },
  { id: 'demo-5', placeId: 'n-seoul-tower', start: '18:30', durationMin: 75 },
  { id: 'demo-6', placeId: 'cafe-dalgang', start: '19:30', durationMin: 45 },
];

export const SAMPLE_STOPS: ItineraryStop[] = [
  { id: 'sample-1', placeId: 'gyeongbokgung', start: '09:30', durationMin: 90 },
  { id: 'sample-2', placeId: 'bukchon-red-zone', start: '13:00', durationMin: 90 },
  { id: 'sample-3', placeId: 'namsangol-hanok-village', start: '15:30', durationMin: 90 },
  { id: 'sample-4', placeId: 'cafe-dalgang', start: '17:30', durationMin: 45 },
];

export const DURATION_OPTIONS = [30, 45, 60, 75, 90, 120] as const;

export function buildHolidaySet(holidayDate: string | null): Set<string> {
  return new Set(holidayDate ? [holidayDate] : []);
}
