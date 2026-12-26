/**
 * v3.4 — GPT 79 P1-4: ONE conditional booking card on the result screen.
 *
 * LIVE partner links (verified 2026-12-26 · Travelpayouts 823983 · Klook · ticket #261703,
 * Instagram project 618940):
 *   - DMZ Tour from Seoul    → https://klook.tpx.lt/w3zc1rOg
 *     (Klook activity 216 · sub_id dmz_reel_1 · the same link as the Linktree DMZ button)
 *   - Discover Seoul Pass    → https://klook.tpx.lt/EW2RJdCm
 *     (Klook activity 3819 · sub_id plancheck_v34 · issued for PlanCheck 2026-12-26)
 * Both short links resolve (302 → affiliate.klook.com/redirect → klook.com/en-US/activity/…)
 * with Travelpayouts affiliate parameters (aff_pid=823983) attached. Never swap in an
 * unverified URL — this card is allowed to appear only after a day passes (selectBookingOffer).
 *
 * The card always carries the one-line commission disclosure (BOOKING_DISCLOSURE).
 *
 * GPT 79 rules baked into selectBookingOffer():
 *   - a day that passes → show the ONE relevant product
 *   - any closed / check-first stop, overlap, tight transfer or data note → no card
 *   - DMZ in the day → DMZ tour; otherwise → the Seoul pass
 */

import type { ItineraryCheckResult } from '../engine/types';

export const BOOKING_OFFER_MODE: 'test' | 'live' = 'live';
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
    href: 'https://klook.tpx.lt/w3zc1rOg',
  },
  'discover-seoul-pass': {
    id: 'discover-seoul-pass',
    kicker: 'Optional · partner link',
    title: 'Discover Seoul Pass',
    body: 'This day checks out. If you want tickets for the palaces and more, compare the pass for your date.',
    cta: 'See pass options for your date ↗',
    href: 'https://klook.tpx.lt/EW2RJdCm',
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
