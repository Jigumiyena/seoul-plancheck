import type { ItineraryStop, Verdict } from './engine/types';

export interface FixSnapshot {
  date: string;
  start: string;
  placeId: string;
  verdict: Verdict;
  headline: string;
}

export interface FixRecord {
  id: string;
  stopId: string;
  kind: 'place' | 'time' | 'day';
  before: FixSnapshot;
  after: FixSnapshot;
  undo: {
    stops: ItineraryStop[];
    date: string;
    holidayDate: string | null;
  };
}
