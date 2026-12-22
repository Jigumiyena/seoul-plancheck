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
 * The zone for each place is its planning district (the `area` field on the
 * place data names the official gu). Pair overrides are used only where the
 * two stops are a short walk apart.
 */

import type { TransferEstimate } from '../engine/types';

export const TRANSFER_BASIS =
  'Estimated from Seoul subway map and walking distance — live traffic is not included.';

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

/** Specific, well-known pairs get a tighter estimate than the zone fallback. */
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
  'n-seoul-tower|n-seoul-tower-plaza': { minutes: 5, low: 2 },
  'n-seoul-tower-plaza|namsan-cable-car': { minutes: 15, low: 10 },
  'n-seoul-tower-plaza|namsangol-hanok-village': { minutes: 20, low: 15 },
  'cafe-dalgang|n-seoul-tower-plaza': { minutes: 20, low: 15 },
  'leeum-museum|war-memorial-of-korea': { minutes: 15, low: 10 },
  'national-museum-of-korea|war-memorial-of-korea': { minutes: 15, low: 10 },
  'bongeunsa|starfield-library': { minutes: 10, low: 5 },
  'seoul-sky|starfield-library': { minutes: 20, low: 15 },
  'seongsu-dong|seoul-forest': { minutes: 10, low: 5 },
  'myeongdong-night-market|namsan-cable-car': { minutes: 20, low: 15 },
  'myeongdong-night-market|n-seoul-tower-plaza': { minutes: 25, low: 20 },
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

export function getTransferEstimate(fromPlaceId: string, toPlaceId: string): TransferEstimate {
  if (fromPlaceId === toPlaceId) {
    return {
      minutes: 0,
      rangeLabel: '0 min',
      estimated: true,
      basis: 'Same place.',
    };
  }
  const override = PAIR_OVERRIDES[pairKey(fromPlaceId, toPlaceId)];
  const zoneA = PLACE_ZONE[fromPlaceId];
  const zoneB = PLACE_ZONE[toPlaceId];
  let range: Range;
  if (override) {
    range = override;
  } else if (zoneA && zoneB) {
    range = zoneA === zoneB ? SAME_ZONE_FALLBACK : (ZONE_PAIRS[zonePairKey(zoneA, zoneB)] ?? UNKNOWN_PAIR_FALLBACK);
  } else {
    range = UNKNOWN_PAIR_FALLBACK;
  }
  return {
    minutes: range.minutes,
    rangeLabel: range.low === range.minutes ? `${range.minutes} min` : `${range.low}–${range.minutes} min`,
    estimated: true,
    basis: TRANSFER_BASIS,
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
