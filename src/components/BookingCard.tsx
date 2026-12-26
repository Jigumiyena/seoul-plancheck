import type { ItineraryCheckResult } from '../engine/types';
import { BOOKING_DISCLOSURE, BOOKING_OFFER_MODE, selectBookingOffer } from '../data/bookingOffers';

/**
 * v3.4 (GPT 79 P1-4): one optional partner card on the result screen.
 * It only appears when the whole day passes with nothing left to fix — and it
 * always carries the one-line commission disclosure.
 */
export function BookingCard({ itinerary }: { itinerary: ItineraryCheckResult }) {
  const offer = selectBookingOffer(itinerary);
  if (!offer) return null;

  return (
    <aside
      className="booking-card"
      data-testid="booking-card"
      data-offer={offer.id}
      data-offer-mode={BOOKING_OFFER_MODE}
      aria-labelledby="booking-title"
    >
      <p className="booking-kicker">{offer.kicker}</p>
      <h2 id="booking-title" className="booking-title">
        {offer.title}
      </h2>
      <p className="booking-body">{offer.body}</p>
      <a
        className="booking-link"
        data-testid="booking-link"
        href={offer.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {offer.cta}
      </a>
      <p className="booking-disclosure" data-testid="booking-disclosure">
        {BOOKING_DISCLOSURE}
      </p>
    </aside>
  );
}
