/**
 * Conservative transfer-time estimates between the 12 verified Seoul places.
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
 */

import type { TransferEstimate } from '../engine/types';

export const TRANSFER_BASIS =
  'Estimated from Seoul subway map and walking distance — live traffic is not included.';

type Zone = 'jongno' | 'jung' | 'namsan' | 'yongsan' | 'station';

const PLACE_ZONE: Record<string, Zone> = {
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
};

const ZONE_PAIRS: Record<string, Range> = {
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

/** All directed estimates for the 12 places (used by docs/tests). */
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
