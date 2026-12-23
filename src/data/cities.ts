import { PLACES } from './places';

/**
 * Nationwide expansion selector (v3.2).
 *
 * Only Seoul has verified data today. Unsupported cities are listed honestly as
 * "Soon" and can never be selected — no placeholder data is shown for them.
 */

export type CityId = 'seoul' | 'busan' | 'gyeongju' | 'jeju';
export type CityStatus = 'live' | 'soon';

export interface City {
  id: CityId;
  name: string;
  koreanName: string;
  status: CityStatus;
  /** Number of verified places, or null while the city has no data. */
  places: number | null;
  /** Option label, e.g. "Seoul (Live · 32 places)" or "Busan (Soon)". */
  label: string;
  note: string;
}

export const CITIES: City[] = [
  {
    id: 'seoul',
    name: 'Seoul',
    koreanName: '서울',
    status: 'live',
    places: PLACES.length,
    label: `Seoul (Live · ${PLACES.length} places)`,
    note: `${PLACES.length} verified places · official hours, closures and last entry`,
  },
  {
    id: 'busan',
    name: 'Busan',
    koreanName: '부산',
    status: 'soon',
    places: null,
    label: 'Busan (Soon)',
    note: 'Coming soon — no verified Busan data yet',
  },
  {
    id: 'gyeongju',
    name: 'Gyeongju',
    koreanName: '경주',
    status: 'soon',
    places: null,
    label: 'Gyeongju (Soon)',
    note: 'Coming soon — no verified Gyeongju data yet',
  },
  {
    id: 'jeju',
    name: 'Jeju',
    koreanName: '제주',
    status: 'soon',
    places: null,
    label: 'Jeju (Soon)',
    note: 'Coming soon — no verified Jeju data yet',
  },
];

export const DEFAULT_CITY_ID: CityId = 'seoul';

export function getCity(id: string): City | undefined {
  return CITIES.find((city) => city.id === id);
}

export function isCityLive(id: string): boolean {
  return getCity(id)?.status === 'live';
}

export function liveCities(): City[] {
  return CITIES.filter((city) => city.status === 'live');
}

export function soonCities(): City[] {
  return CITIES.filter((city) => city.status === 'soon');
}
