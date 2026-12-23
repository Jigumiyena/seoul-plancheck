import { useMemo, useState } from 'react';
import { PLACES } from '../data/places';
import { QrCode } from './QrCode';
import { copyToClipboard, guestMessage } from './guestMessage';
import type { GuestMessageLanguage } from './guestMessage';

interface ForHotelsProps {
  /** The current day's zero-database #plan= link (always built from the live state). */
  shareUrl: string;
  onLoadConcierge: () => void;
}

const STEPS = [
  {
    title: "Load the guest's draft",
    body: `Paste the guest's list — it is matched against the ${PLACES.length} verified places. Anything outside that list stays a note and is not checked. No login, no account.`,
  },
  {
    title: 'Lock the confirmed reservation',
    body: 'Lock time or Lock place on anything the guest cannot move, like a 4:00 PM tour.',
  },
  {
    title: 'One-tap Fix my day',
    body: 'Time shift → unused verified alternative → honest Unresolved. The locked booking never moves.',
  },
  {
    title: 'Share the #plan= link',
    body: 'One link with zero login and no database — opening it re-checks the day with current rules.',
  },
];

/**
 * #for-hotels — the front-desk hand-off kit (v3.2).
 *
 * Two columns: what it is / how it works on the left, the guest kit
 * (EN·KO message + copy, client-side QR, #plan= link) on the right.
 */
export function ForHotels({ shareUrl, onLoadConcierge }: ForHotelsProps) {
  const [language, setLanguage] = useState<GuestMessageLanguage>('en');
  const [copied, setCopied] = useState<'message' | 'link' | null>(null);
  const message = useMemo(() => guestMessage(language, shareUrl), [language, shareUrl]);

  async function handleCopy(kind: 'message' | 'link') {
    const ok = await copyToClipboard(kind === 'message' ? message : shareUrl);
    setCopied(ok ? kind : null);
  }

  return (
    <section className="hotels band" id="for-hotels" aria-labelledby="b2b-title" data-testid="b2b-section">
      <div className="container hotels-grid">
        <div className="hotels-copy">
          <p className="section-kicker">For hotel &amp; guesthouse teams</p>
          <h2 id="b2b-title">Check a guest&apos;s Seoul day before they leave.</h2>
          <p className="hotels-lede">
            A guest has a fixed 4 PM booking, a museum that&apos;s closed tomorrow, and a plan with too little
            travel time. Check the conflicts, protect their booking, and hand back an updated day in one link.
          </p>

          <ol className="hotels-steps">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="step-num" aria-hidden="true">
                  {index + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="hotels-honesty" data-testid="b2b-honesty">
            <strong>Honest status:</strong> this is a commercial hypothesis for{' '}
            <code>#commercial-potential</code>, not a claim of revenue. The free planner and this concierge
            workflow are already built into the page. A paid pilot for hotels — guest-house templates, brand
            name, multilingual notes and managed data updates — is what we want to test with a few properties.
            No paying customers yet. One-day trips only today; multi-day is on the hotel pilot roadmap.
          </p>
        </div>

        <aside className="guest-kit" aria-label="Front-desk guest kit" data-testid="guest-kit">
          <div className="guest-kit-head">
            <p className="guest-kit-kicker">Front-desk guest kit</p>
            <h3>Send this day back to your guest</h3>
          </div>

          <div className="lang-tabs" role="group" aria-label="Guest message language">
            <button
              type="button"
              className={`lang-tab ${language === 'en' ? 'is-active' : ''}`}
              aria-pressed={language === 'en'}
              data-testid="lang-en"
              onClick={() => setLanguage('en')}
            >
              English
            </button>
            <button
              type="button"
              className={`lang-tab ${language === 'ko' ? 'is-active' : ''}`}
              aria-pressed={language === 'ko'}
              data-testid="lang-ko"
              onClick={() => setLanguage('ko')}
            >
              한국어
            </button>
          </div>

          <p className="guest-message" data-testid="guest-message" lang={language === 'ko' ? 'ko' : 'en'}>
            {message}
          </p>

          <div className="guest-actions">
            <button
              type="button"
              className="btn btn-primary"
              data-testid="copy-guest-message"
              onClick={() => handleCopy('message')}
            >
              Copy guest message
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              data-testid="b2b-concierge"
              onClick={onLoadConcierge}
            >
              Try the concierge workflow →
            </button>
          </div>
          <p className="copy-status" role="status" aria-live="polite" data-testid="copy-status">
            {copied === 'message'
              ? 'Guest message copied.'
              : copied === 'link'
                ? '#plan= link copied.'
                : '\u00a0'}
          </p>

          <div className="qr-row">
            <div className="qr-card" data-testid="qr-card">
              <QrCode value={shareUrl} size={148} label="QR code for this day's re-check link" />
            </div>
            <div className="qr-copy">
              <p className="qr-title">Scan or print the QR</p>
              <p className="qr-note">
                It opens this exact day and re-checks it with the current rules. Built in your browser — no
                external QR service, no image request.
              </p>
              <p className="qr-link-note">
                The link stores only the date, place IDs, times and locks. No names, no phone numbers, no
                booking references. No login, no database.
              </p>
            </div>
          </div>

          <div className="plan-link-row">
            <label className="sr-only" htmlFor="hotel-share-url">
              This day&apos;s #plan= link
            </label>
            <input
              id="hotel-share-url"
              className="plan-link-input"
              data-testid="hotel-share-url"
              readOnly
              value={shareUrl}
              onFocus={(event) => event.currentTarget.select()}
            />
            <button
              type="button"
              className="btn btn-secondary btn-small"
              data-testid="copy-plan-link"
              onClick={() => handleCopy('link')}
            >
              Copy #plan= link
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
