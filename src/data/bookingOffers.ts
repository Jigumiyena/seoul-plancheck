/**
 * v3.4 — GPT 79 P1-4: ONE conditional booking card on the result screen.
 *
 * ⚠ LOCAL DRAFT ONLY — DO NOT DEPLOY THIS BUILD AS-IS.
 * Every href below is a placeholder test URL (example.com). Before this card can
 * go live, Minwoo must confirm the exact partner product, its link and the
 * disclosure wording:
 *   1) replace the href with the verified partner product page (Klook / Travelpayouts)
 *   2) confirm the product is still on sale for the selected month (e.g. a pass
 *      or tour that covers a closed attraction must never be recommended)
 *   3) check the footer / About / How-it-works copy still matches (it does in v3.4:
 *      "optional partner link after a day passes, commission disclosed")
 *
 * GPT 79 rules baked into selectBookingOffer():
 *   - a day that passes → show the ONE relevant product
 *   - any closed / check-first stop, overlap, tight transfer or data note → no card
 *   - DMZ in the day → DMZ tour; otherwise → the Seoul pass
 */

import type { ItineraryCheckResult } from '../engine/types';

export const BOOKING_OFFER_MODE: 'test' | 'live' = 'test';
export const BOOKING_CARD_ENABLED = true;
export const BOOKING_DISCLOSURE = 'I may earn a commission if you book through this link.';

export type BookingOfferId = 'dmz-tour' | 'discover-seoul-pass';

export interface BookingOffer {
  id: BookingOfferId;
  kicker: string;
  title: string;
  body: string;
  cta: string;
  href: string;
}

export const BOOKING_OFFERS: Record<BookingOfferId, BookingOffer> = {
  'dmz-tour': {
    id: 'dmz-tour',
    kicker: 'Optional · partner link',
    title: 'DMZ Tour from Seoul',
    body: 'Your DMZ stop fits this day. Check the dates and pickup points before you book.',
    cta: 'See DMZ tour dates ↗',
    href: 'https://example.com/korea-plancheck/offer/dmz-tour?mode=test',
  },
  'discover-seoul-pass': {
    id: 'discover-seoul-pass',
    kicker: 'Optional · partner link',
    title: 'Discover Seoul Pass',
    body: 'This day checks out. If you want tickets for the palaces and more, compare the pass for your date.',
    cta: 'See pass options for your date ↗',
    href: 'https://example.com/korea-plancheck/offer/discover-seoul-pass?mode=test',
  },
};

/** The one booking offer for this checked day — or null when the card must stay hidden. */
export function selectBookingOffer(itinerary: ItineraryCheckResult): BookingOffer | null {
  if (!BOOKING_CARD_ENABLED) return null;
  if (itinerary.results.length === 0) return null;
  // Closed / check-first, overlap, tight transfer or a data note → fix or verify first.
  if (itinerary.conflicts.length > 0) return null;
  if (itinerary.overlaps.length > 0 || itinerary.transferConflicts.length > 0) return null;
  if (itinerary.dataWarnings.length > 0) return null;
  if (itinerary.results.some((result) => result.check.verdict !== 'GO')) return null;

  const hasDmz = itinerary.results.some(
    (result) => /dmz/i.test(result.place.id) || /dmz/i.test(result.place.name),
  );
  return hasDmz ? BOOKING_OFFERS['dmz-tour'] : BOOKING_OFFERS['discover-seoul-pass'];
}
