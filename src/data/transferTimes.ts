/**
 * Conservative transfer-time estimates between the 32 verified Seoul places.
 *
 * NO paid map API and NO live traffic data. These are planning buffers built
 * from the Seoul subway map, walking distance and the known direct bus/train
 * links between the areas — deliberately on the generous side so that the
 * checker never says a tight connection is fine. Every value is labelled as an
 * estimate in the UI (`Estimated transfer time · 20–30 min · live traffic not
 * included`) and never presented as real-time routing.
 *
 * `minutes` = the conservative minimum gap the schedule must leave.
 * `low`     = the optimistic end of the published range label.
 *
 * Two layers (v3.1.0):
 *  1. VERIFIED_TRANSFERS — 22 high-risk pairs (hill / river-crossing /
 *     cross-district / same-complex) checked against public map sources on
 *     2026-12-22: the median of 6 Google Maps public-transit door-to-door
 *     itineraries (Wed 2027-01-13 14:00 KST departure) + 5 min boarding slack,
 *     rounded up to 5 min; TMAP traffic-predicted driving and Kakao Map
 *     walking were recorded as cross-checks. These pairs win over everything
 *     else and carry a `verified-pair` transferSource. Runtime APIs = 0 — the
 *     results are stored statically in this file.
 *  2. The planning-zone table (12 zones) and short-walk pair overrides — a
 *     fallback for the remaining pairs, labelled as not individually verified.
 *
 * The zone for each place is its planning district (the `area` field on the
 * place data names the official gu).
 */

import type { TransferEstimate, TransferSourceKind } from '../engine/types';

export const TRANSFER_BASIS =
  'Estimated from Seoul subway map and walking distance — live traffic is not included.';

export const TRANSFER_VERIFIED_ON = '2026-12-22';

export const TRANSFER_VERIFICATION_METHOD =
  'Google Maps public-transit door-to-door itineraries (6 alternatives, Wed 2027-01-13 14:00 KST departure) → median + 5 min boarding slack, rounded up to 5 min; TMAP traffic-predicted driving and Kakao Map walking for the same weekday afternoon as cross-checks.';

export interface VerifiedTransfer {
  /** Conservative minimum buffer (high end) the schedule must leave. */
  minutes: number;
  /** Optimistic end of the published range label. */
  low: number;
  /** Measured evidence (public map lookups, 2026-12-22). */
  evidence: string;
}

/**
 * High-risk pairs only (22 — deliberately not the 496-pair matrix).
 * Key = two place ids sorted alphabetically and joined with `|`.
 * Selected because they climb Namsan, cross the Han River or hop across
 * districts where the zone fallback was measured to be too optimistic.
 */
export const VERIFIED_TRANSFERS: Record<string, VerifiedTransfer> = {
  // ---- P0 pairs named in the review ----
  // Gwangjang Market ↔ N Seoul Tower Plaza: bus 140 + 13 min uphill walk, or line 2 → shuttle.
  'gwangjang-market|n-seoul-tower-plaza': {
    minutes: 45,
    low: 30,
    evidence: 'Google Maps transit 28–43 min (median 36) + 5 slack · TMAP driving 21 min · Kakao walking 78 min',
  },
  // Myeongdong ↔ N Seoul Tower (observatory & plaza): Namsan shuttle 01A from Chungmuro side.
  'myeongdong-night-market|n-seoul-tower': {
    minutes: 35,
    low: 25,
    evidence: 'Google Maps transit 22–34 min (median 30) + 5 slack · TMAP driving 13 min · Kakao walking 55 min',
  },
  'myeongdong-night-market|n-seoul-tower-plaza': {
    minutes: 35,
    low: 25,
    evidence: 'Google Maps transit 22–34 min (median 30) + 5 slack · TMAP driving 13 min · Kakao walking 55 min',
  },
  // Gyeongbokgung ↔ Seoul Sky (Jongno → Jamsil, line 3 + line 2).
  'gyeongbokgung|seoul-sky': {
    minutes: 60,
    low: 45,
    evidence: 'Google Maps transit 48–79 min (median 54) + 5 slack · TMAP driving 52 min · Kakao walking 250 min',
  },
  // Hongdae ↔ Seoul Sky (Mapo → Jamsil, line 2).
  'hongdae-yeonnam|seoul-sky': {
    minutes: 50,
    low: 35,
    evidence: 'Google Maps transit 44–60 min (median 44) + 5 slack · TMAP driving 50 min · Kakao walking 318 min',
  },
  // War Memorial ↔ MMCA Seoul (Yongsan → Samcheong-dong, bus 151).
  'mmca-seoul|war-memorial-of-korea': {
    minutes: 45,
    low: 30,
    evidence: 'Google Maps transit 31–42 min (median 36) + 5 slack · TMAP driving 21 min · Kakao walking 92 min',
  },
  // ---- Same-complex pair: the review asked to check the 2–5 min claim ----
  // N Seoul Tower Plaza (1F–4F) → Observatory entrance is at Plaza 5F + lift queue.
  'n-seoul-tower|n-seoul-tower-plaza': {
    minutes: 15,
    low: 10,
    evidence: 'Same tower complex: walk to the Plaza 5F observatory entrance + lift queue (visitor reports: 15–30 min at sunset/weekends) — no transit route exists',
  },
  // ---- P1 pairs named in the review ----
  // MMCA Seoul ↔ Seoul Museum of History: 1.8 km — the walking route alone is 29 min.
  'mmca-seoul|seoul-museum-of-history': {
    minutes: 35,
    low: 20,
    evidence: 'Google Maps transit 23–37 min (median 26) + 5 slack · Kakao walking 29 min (1.8 km) · TMAP driving 15 min',
  },
  // Seongsu ↔ The Hyundai Seoul (Seongdong → Yeouido, line 2 + line 5).
  'seongsu-dong|the-hyundai-seoul': {
    minutes: 55,
    low: 40,
    evidence: 'Google Maps transit 39–56 min (median 46) + 5 slack · TMAP driving 39 min · Kakao walking 238 min',
  },
  // Seoul Forest ↔ Banpo Hangang Park (Seongdong → Seocho, bus 148 + riverside walk).
  'banpo-hangang-park|seoul-forest': {
    minutes: 60,
    low: 45,
    evidence: 'Google Maps transit 43–57 min (median 52) + 5 slack · TMAP driving 18 min · Kakao walking 98 min',
  },
  // Seoul Station ↔ main attractions (4 pairs).
  'gyeongbokgung|seoul-station-arex': {
    minutes: 35,
    low: 20,
    evidence: 'Google Maps transit 24–32 min (median 29) + 5 slack · TMAP driving 26 min · Kakao walking 55 min',
  },
  'n-seoul-tower-plaza|seoul-station-arex': {
    minutes: 35,
    low: 20,
    evidence: 'Google Maps transit 21–33 min (median 29) + 5 slack · TMAP driving 13 min · Kakao walking 69 min',
  },
  'gwangjang-market|seoul-station-arex': {
    minutes: 25,
    low: 10,
    evidence: 'Google Maps transit 13–26 min (median 17) + 5 slack · TMAP driving 33 min · Kakao walking 61 min',
  },
  'hongdae-yeonnam|seoul-station-arex': {
    minutes: 30,
    low: 15,
    evidence: 'Google Maps transit 18–33 min (median 23) + 5 slack · TMAP driving 28 min · Kakao walking 82 min',
  },
  // Bukchon ↔ Namsan (2 pairs).
  'bukchon-red-zone|n-seoul-tower-plaza': {
    minutes: 50,
    low: 35,
    evidence: 'Google Maps transit 40–49 min (median 43) + 5 slack · TMAP driving 23 min · Kakao walking 88 min',
  },
  'bukchon-red-zone|namsan-cable-car': {
    minutes: 45,
    low: 30,
    evidence: 'Google Maps transit 34–38 min (median 37) + 5 slack · TMAP driving 21 min · Kakao walking 54 min',
  },
  // Gwangjang Market ↔ Jamsil (Seoul Sky).
  'gwangjang-market|seoul-sky': {
    minutes: 40,
    low: 30,
    evidence: 'Google Maps transit 35–62 min (median 35) + 5 slack · TMAP driving 44 min · Kakao walking 207 min',
  },
  // ---- Other cross-district / river-crossing pairs ----
  'ddp|seoul-sky': {
    minutes: 35,
    low: 20,
    evidence: 'Google Maps transit 26–53 min (median 26) + 5 slack · TMAP driving 42 min · Kakao walking 184 min',
  },
  'gyeongbokgung|the-hyundai-seoul': {
    minutes: 50,
    low: 35,
    evidence: 'Google Maps transit 35–58 min (median 45) + 5 slack · TMAP driving 33 min · Kakao walking 132 min',
  },
  'itaewon|myeongdong-night-market': {
    minutes: 35,
    low: 20,
    evidence: 'Google Maps transit 18–32 min (median 26) + 5 slack · TMAP driving 20 min · Kakao walking 78 min',
  },
  'n-seoul-tower-plaza|seoul-sky': {
    minutes: 65,
    low: 50,
    evidence: 'Google Maps transit 52–68 min (median 57) + 5 slack · TMAP driving 40 min · Kakao walking 224 min',
  },
  'gwangjang-market|hongdae-yeonnam': {
    minutes: 35,
    low: 20,
    evidence: 'Google Maps transit 16–38 min (median 26; subway line 2 about 24 min) + 5 slack · TMAP driving 43 min · Kakao walking 127 min',
  },
};

type Zone =
  | 'jongno'
  | 'jung'
  | 'namsan'
  | 'yongsan'
  | 'station'
  | 'dongdaemun'
  | 'gangnam'
  | 'songpa'
  | 'seongdong'
  | 'seocho'
  | 'mapo'
  | 'yeouido';

const PLACE_ZONE: Record<string, Zone> = {
  // v2 places
  gyeongbokgung: 'jongno',
  'bukchon-red-zone': 'jongno',
  changdeokgung: 'jongno',
  changgyeonggung: 'jongno',
  deoksugung: 'jung',
  sungnyemun: 'jung',
  'namsangol-hanok-village': 'namsan',
  'cafe-dalgang': 'namsan',
  'namsan-cable-car': 'namsan',
  'n-seoul-tower': 'namsan',
  'national-museum-of-korea': 'yongsan',
  'seoul-station-arex': 'station',
  // v3 places
  'war-memorial-of-korea': 'yongsan',
  'mmca-seoul': 'jongno',
  'leeum-museum': 'yongsan',
  'seoul-museum-of-history': 'jongno',
  'national-folk-museum': 'jongno',
  ddp: 'dongdaemun',
  'ikseon-dong': 'jongno',
  jogyesa: 'jongno',
  bongeunsa: 'gangnam',
  'gwangjang-market': 'jongno',
  'n-seoul-tower-plaza': 'namsan',
  'seoul-sky': 'songpa',
  'starfield-library': 'gangnam',
  'the-hyundai-seoul': 'yeouido',
  'seoul-forest': 'seongdong',
  'banpo-hangang-park': 'seocho',
  'seongsu-dong': 'seongdong',
  'hongdae-yeonnam': 'mapo',
  'myeongdong-night-market': 'jung',
  itaewon: 'yongsan',
};

interface Range {
  minutes: number; // conservative buffer (high end)
  low: number;
}

/** Short-walk pairs that are not in the verified table get a tighter estimate than the zone fallback. */
const PAIR_OVERRIDES: Record<string, Range> = {
  // Jongno palace / Bukchon cluster
  'bukchon-red-zone|gyeongbokgung': { minutes: 15, low: 10 },
  'changdeokgung|gyeongbokgung': { minutes: 15, low: 10 },
  'changgyeonggung|gyeongbokgung': { minutes: 20, low: 15 },
  'bukchon-red-zone|changdeokgung': { minutes: 10, low: 5 },
  'bukchon-red-zone|changgyeonggung': { minutes: 15, low: 10 },
  'changdeokgung|changgyeonggung': { minutes: 10, low: 5 },
  // Jung-gu (Deoksugung / Sungnyemun) — walkable
  'deoksugung|sungnyemun': { minutes: 10, low: 5 },
  // Namsan cluster (around Namsangol / Namsan)
  'cafe-dalgang|namsangol-hanok-village': { minutes: 5, low: 2 },
  'namsan-cable-car|namsangol-hanok-village': { minutes: 20, low: 15 },
  'namsangol-hanok-village|n-seoul-tower': { minutes: 20, low: 15 },
  'cafe-dalgang|namsan-cable-car': { minutes: 20, low: 15 },
  'cafe-dalgang|n-seoul-tower': { minutes: 20, low: 15 },
  'namsan-cable-car|n-seoul-tower': { minutes: 15, low: 10 },
  // v3 — same-complex or short-walk pairs
  'gyeongbokgung|national-folk-museum': { minutes: 10, low: 5 },
  'gyeongbokgung|mmca-seoul': { minutes: 15, low: 10 },
  'bukchon-red-zone|mmca-seoul': { minutes: 10, low: 5 },
  'changdeokgung|ikseon-dong': { minutes: 10, low: 5 },
  'gyeongbokgung|ikseon-dong': { minutes: 15, low: 10 },
  'changgyeonggung|ikseon-dong': { minutes: 15, low: 10 },
  'ikseon-dong|jogyesa': { minutes: 15, low: 10 },
  'gwangjang-market|ikseon-dong': { minutes: 15, low: 10 },
  'gwangjang-market|jogyesa': { minutes: 15, low: 10 },
  'ddp|gwangjang-market': { minutes: 15, low: 10 },
  'ddp|ikseon-dong': { minutes: 20, low: 15 },
  'deoksugung|seoul-museum-of-history': { minutes: 10, low: 5 },
  'gyeongbokgung|seoul-museum-of-history': { minutes: 15, low: 10 },
  'seoul-museum-of-history|sungnyemun': { minutes: 15, low: 10 },
  'n-seoul-tower-plaza|namsan-cable-car': { minutes: 15, low: 10 },
  'n-seoul-tower-plaza|namsangol-hanok-village': { minutes: 20, low: 15 },
  'cafe-dalgang|n-seoul-tower-plaza': { minutes: 20, low: 15 },
  'leeum-museum|war-memorial-of-korea': { minutes: 15, low: 10 },
  'national-museum-of-korea|war-memorial-of-korea': { minutes: 15, low: 10 },
  'bongeunsa|starfield-library': { minutes: 10, low: 5 },
  'seoul-sky|starfield-library': { minutes: 20, low: 15 },
  'seongsu-dong|seoul-forest': { minutes: 10, low: 5 },
  'myeongdong-night-market|namsan-cable-car': { minutes: 20, low: 15 },
  'deoksugung|myeongdong-night-market': { minutes: 15, low: 10 },
  'myeongdong-night-market|sungnyemun': { minutes: 15, low: 10 },
  'itaewon|namsan-cable-car': { minutes: 25, low: 20 },
  'itaewon|war-memorial-of-korea': { minutes: 15, low: 10 },
  'itaewon|leeum-museum': { minutes: 15, low: 10 },
};

const ZONE_PAIRS: Record<string, Range> = {
  // v2 pairs (unchanged)
  'jongno|jung': { minutes: 20, low: 15 },
  'jongno|namsan': { minutes: 30, low: 20 },
  'jongno|yongsan': { minutes: 30, low: 25 },
  'jongno|station': { minutes: 25, low: 20 },
  'jung|namsan': { minutes: 20, low: 15 },
  'jung|yongsan': { minutes: 30, low: 25 },
  'jung|station': { minutes: 15, low: 10 },
  'namsan|yongsan': { minutes: 30, low: 25 },
  'namsan|station': { minutes: 20, low: 15 },
  'yongsan|station': { minutes: 30, low: 25 },
  // v3 pairs
  'dongdaemun|jongno': { minutes: 20, low: 15 },
  'gangnam|jongno': { minutes: 40, low: 30 },
  'jongno|songpa': { minutes: 45, low: 35 },
  'jongno|seongdong': { minutes: 30, low: 20 },
  'jongno|seocho': { minutes: 40, low: 30 },
  'jongno|mapo': { minutes: 30, low: 20 },
  'jongno|yeouido': { minutes: 35, low: 25 },
  'dongdaemun|jung': { minutes: 20, low: 15 },
  'gangnam|jung': { minutes: 35, low: 25 },
  'jung|songpa': { minutes: 45, low: 35 },
  'jung|seongdong': { minutes: 30, low: 20 },
  'jung|seocho': { minutes: 30, low: 20 },
  'jung|mapo': { minutes: 25, low: 20 },
  'jung|yeouido': { minutes: 25, low: 20 },
  'dongdaemun|namsan': { minutes: 25, low: 20 },
  'gangnam|namsan': { minutes: 40, low: 30 },
  'namsan|songpa': { minutes: 50, low: 35 },
  'namsan|seongdong': { minutes: 35, low: 25 },
  'namsan|seocho': { minutes: 30, low: 20 },
  'mapo|namsan': { minutes: 30, low: 20 },
  'namsan|yeouido': { minutes: 30, low: 25 },
  'dongdaemun|yongsan': { minutes: 35, low: 25 },
  'gangnam|yongsan': { minutes: 35, low: 25 },
  'songpa|yongsan': { minutes: 50, low: 35 },
  'seongdong|yongsan': { minutes: 35, low: 25 },
  'seocho|yongsan': { minutes: 35, low: 25 },
  'mapo|yongsan': { minutes: 30, low: 25 },
  'yeouido|yongsan': { minutes: 30, low: 25 },
  'dongdaemun|station': { minutes: 25, low: 20 },
  'gangnam|station': { minutes: 35, low: 25 },
  'songpa|station': { minutes: 50, low: 35 },
  'seongdong|station': { minutes: 30, low: 20 },
  'seocho|station': { minutes: 25, low: 20 },
  'mapo|station': { minutes: 25, low: 20 },
  'station|yeouido': { minutes: 25, low: 20 },
  'dongdaemun|gangnam': { minutes: 40, low: 30 },
  'dongdaemun|songpa': { minutes: 45, low: 35 },
  'dongdaemun|seongdong': { minutes: 20, low: 15 },
  'dongdaemun|seocho': { minutes: 35, low: 25 },
  'dongdaemun|mapo': { minutes: 35, low: 25 },
  'dongdaemun|yeouido': { minutes: 30, low: 25 },
  'gangnam|songpa': { minutes: 20, low: 15 },
  'gangnam|seongdong': { minutes: 25, low: 20 },
  'gangnam|seocho': { minutes: 20, low: 15 },
  'gangnam|mapo': { minutes: 45, low: 35 },
  'gangnam|yeouido': { minutes: 25, low: 20 },
  'seongdong|songpa': { minutes: 30, low: 20 },
  'seocho|songpa': { minutes: 30, low: 20 },
  'mapo|songpa': { minutes: 60, low: 45 },
  'songpa|yeouido': { minutes: 40, low: 30 },
  'seocho|seongdong': { minutes: 30, low: 20 },
  'mapo|seongdong': { minutes: 35, low: 25 },
  'seongdong|yeouido': { minutes: 35, low: 25 },
  'mapo|seocho': { minutes: 35, low: 25 },
  'seocho|yeouido': { minutes: 25, low: 20 },
  'mapo|yeouido': { minutes: 20, low: 15 },
};

const SAME_ZONE_FALLBACK: Range = { minutes: 15, low: 10 };
const UNKNOWN_PAIR_FALLBACK: Range = { minutes: 35, low: 25 };

function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

function zonePairKey(a: Zone, b: Zone): string {
  return [a, b].sort().join('|');
}

function rangeLabelOf(range: Range): string {
  return range.low === range.minutes ? `${range.minutes} min` : `${range.low}–${range.minutes} min`;
}

export function getTransferEstimate(fromPlaceId: string, toPlaceId: string): TransferEstimate {
  if (fromPlaceId === toPlaceId) {
    return {
      minutes: 0,
      rangeLabel: '0 min',
      estimated: true,
      basis: 'Same place.',
      transferSource: 'same-place',
      transferSourceNote: 'Same place.',
    };
  }

  const key = pairKey(fromPlaceId, toPlaceId);

  // 1. Verified high-risk pairs (measured 2026-12-22, stored statically).
  const verified = VERIFIED_TRANSFERS[key];
  if (verified) {
    return {
      minutes: verified.minutes,
      rangeLabel: rangeLabelOf(verified),
      estimated: true,
      basis: `Verified high-risk pair (checked ${TRANSFER_VERIFIED_ON} from public map lookups; ${verified.evidence}). Live traffic is not included — still an estimate.`,
      transferSource: 'verified-pair',
      transferSourceNote: `Verified ${TRANSFER_VERIFIED_ON} · ${verified.evidence}`,
    };
  }

  // 2. Short-walk override, then 3. planning-zone fallback.
  const override = PAIR_OVERRIDES[key];
  const zoneA = PLACE_ZONE[fromPlaceId];
  const zoneB = PLACE_ZONE[toPlaceId];
  let range: Range;
  let transferSource: TransferSourceKind;
  let transferSourceNote: string;

  if (override) {
    range = override;
    transferSource = 'pair-override';
    transferSourceNote = 'Short-walk pair override (not individually verified).';
  } else if (zoneA && zoneB && zoneA === zoneB) {
    range = SAME_ZONE_FALLBACK;
    transferSource = 'same-zone-fallback';
    transferSourceNote = 'Same-zone fallback (not individually verified).';
  } else if (zoneA && zoneB) {
    range = ZONE_PAIRS[zonePairKey(zoneA, zoneB)] ?? UNKNOWN_PAIR_FALLBACK;
    transferSource = ZONE_PAIRS[zonePairKey(zoneA, zoneB)] ? 'zone-fallback' : 'unknown-fallback';
    transferSourceNote = transferSource === 'zone-fallback'
      ? 'Planning-zone fallback (not individually verified).'
      : 'Unknown-pair fallback (not individually verified).';
  } else {
    range = UNKNOWN_PAIR_FALLBACK;
    transferSource = 'unknown-fallback';
    transferSourceNote = 'Unknown-pair fallback (not individually verified).';
  }

  return {
    minutes: range.minutes,
    rangeLabel: rangeLabelOf(range),
    estimated: true,
    basis: `${TRANSFER_BASIS} ${transferSourceNote}`,
    transferSource,
    transferSourceNote,
  };
}

/** All directed estimates for the verified places (used by docs/tests). */
export function allTransferEstimates(placeIds: string[]): { from: string; to: string; estimate: TransferEstimate }[] {
  const out: { from: string; to: string; estimate: TransferEstimate }[] = [];
  for (const from of placeIds) {
    for (const to of placeIds) {
      if (from === to) continue;
      out.push({ from, to, estimate: getTransferEstimate(from, to) });
    }
  }
  return out;
}
