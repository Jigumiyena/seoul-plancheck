import type { Place, StopCheck } from '../engine/types';
import { formatDateLong } from '../engine/time';

interface ReceiptProps {
  place: Place;
  check: StopCheck;
}

function admissionText(place: Place): string {
  if (place.admissionKrw === null) return place.admissionNote;
  if (place.admissionKrw === 0) return `Free — ${place.admissionNote}`;
  return `₩${place.admissionKrw.toLocaleString('en-US')} — ${place.admissionNote}`;
}

function effectiveText(place: Place, check: StopCheck): string {
  if (check.effectiveHours) {
    const h = check.effectiveHours;
    return `${h.label} · ${h.opens}–${h.closes} · last entry ${h.lastEntry}`;
  }
  if (check.window) {
    return `Visitor window ${check.window.start}–${check.window.end} daily`;
  }
  if (place.hours.kind === 'always') return 'Open 24 hours / always open';
  return '—';
}

function settingText(place: Place): string {
  switch (place.setting) {
    case 'indoor':
      return 'Indoor';
    case 'outdoor':
      return 'Outdoor';
    case 'mixed':
      return 'Indoor + outdoor';
  }
}

/**
 * Receipt-style verification card: every verdict shows its source, the day it
 * was checked, the effective rule and the caveat. No hidden claims.
 */
export function Receipt({ place, check }: ReceiptProps) {
  return (
    <div className="receipt-card" data-testid={`receipt-${place.id}`}>
      <div className="receipt-head">
        <span>VERIFIED DETAILS</span>
        <span className="receipt-no">RECEIPT · {place.id.toUpperCase()}</span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">STATUS</span>
        <span className="receipt-val">{check.headline}</span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">CHECKED FOR</span>
        <span className="receipt-val">
          {formatDateLong(check.date)} at {check.start} · {check.durationMin} min
        </span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">EFFECTIVE</span>
        <span className="receipt-val">{effectiveText(place, check)}</span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">SETTING</span>
        <span className="receipt-val">{settingText(place)}</span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">ADMISSION</span>
        <span className="receipt-val">{admissionText(place)}</span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">SOURCE</span>
        <span className="receipt-val">{place.sourceLabel}</span>
      </div>
      <div className="receipt-row">
        <span className="receipt-key">VERIFIED ON</span>
        <span className="receipt-val">{formatDateLong(place.verifiedOn)} (Asia/Seoul)</span>
      </div>
      {place.validUntil ? (
        <div className="receipt-row">
          <span className="receipt-key">VALID UNTIL</span>
          <span className="receipt-val">{formatDateLong(place.validUntil)}</span>
        </div>
      ) : null}
      {check.badge ? (
        <div className="receipt-row">
          <span className="receipt-key">FLAG</span>
          <span className="receipt-val">{check.badge}</span>
        </div>
      ) : null}
      <div className="receipt-caveat">
        <span className="receipt-key">CAVEAT</span>
        <p>{place.caveat}</p>
      </div>
      <div className="receipt-links">
        <a href={place.sourceUrl} target="_blank" rel="noopener noreferrer">
          View official source ↗
        </a>
        {place.extraSources?.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
            {source.label} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
