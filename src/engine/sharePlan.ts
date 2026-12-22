/**
 * Zero-database share links.
 *
 * The whole plan — date, place ids, arrival times, durations, lock flags and
 * the holiday-simulation flag — is packed into the URL fragment (`#plan=...`).
 * Nothing is sent to a server and no personal information (name, phone,
 * booking reference, hotel address) is ever included. When someone opens the
 * link, the app re-runs the deterministic checker against the current data, so
 * a stale "looks good" result can never be inherited from the link.
 */

import type { ItineraryStop } from './types';
import { ALL_PLACE_IDS } from '../data/places';
import { isValidDateString, toMinutes } from './time';

export const SHARE_PLAN_VERSION = 2 as const;
export const SHARE_HASH_PREFIX = '#plan=';
export const MAX_SHARED_STOPS = 12;
export const MAX_SHARED_PAYLOAD_LENGTH = 4000;

/** Compact tuple: [placeId, start "HH:MM", durationMin, lockBits] */
export type SharedStopTuple = [string, string, number, number];

export interface SharedPlanV2 {
  v: typeof SHARE_PLAN_VERSION;
  d: string;
  s: SharedStopTuple[];
  h?: 0 | 1;
}

export interface DecodedPlan {
  date: string;
  stops: ItineraryStop[];
  simulatePreviousDay: boolean;
}

function lockBits(stop: ItineraryStop): number {
  return (stop.lockPlace ? 1 : 0) + (stop.lockTime ? 2 : 0);
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function encodePlanPayload(
  stops: ItineraryStop[],
  date: string,
  simulatePreviousDay: boolean,
): string {
  const payload: SharedPlanV2 = {
    v: SHARE_PLAN_VERSION,
    d: date,
    s: stops.slice(0, MAX_SHARED_STOPS).map((stop) => [
      stop.placeId,
      stop.start,
      stop.durationMin,
      lockBits(stop),
    ]),
    ...(simulatePreviousDay ? { h: 1 as const } : {}),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function buildShareUrl(
  stops: ItineraryStop[],
  date: string,
  simulatePreviousDay: boolean,
  baseUrl: string,
): string {
  const cleanBase = baseUrl.split('#')[0];
  return `${cleanBase}${SHARE_HASH_PREFIX}${encodePlanPayload(stops, date, simulatePreviousDay)}`;
}

function isValidStart(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    toMinutes(value);
    return /^\d{2}:\d{2}$/.test(value);
  } catch {
    return false;
  }
}

/** Strict validation of the compact payload — unknown fields are dropped. */
export function decodePlanPayload(encoded: string, allowedPlaceIds: string[] = ALL_PLACE_IDS): DecodedPlan | null {
  if (typeof encoded !== 'string' || encoded.length === 0 || encoded.length > MAX_SHARED_PAYLOAD_LENGTH) {
    return null;
  }
  const json = fromBase64Url(encoded);
  if (!json) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  if (record.v !== SHARE_PLAN_VERSION) return null;
  if (typeof record.d !== 'string' || !isValidDateString(record.d)) return null;
  if (!Array.isArray(record.s) || record.s.length > MAX_SHARED_STOPS) return null;

  const allowed = new Set(allowedPlaceIds);
  const seen = new Set<string>();
  const stops: ItineraryStop[] = [];
  for (let index = 0; index < record.s.length; index += 1) {
    const tuple = record.s[index];
    if (!Array.isArray(tuple) || tuple.length < 4) return null;
    const [placeId, start, durationMin, bits] = tuple as [unknown, unknown, unknown, unknown];
    if (typeof placeId !== 'string' || !allowed.has(placeId)) return null;
    if (seen.has(placeId)) return null;
    if (!isValidStart(start)) return null;
    if (typeof durationMin !== 'number' || !Number.isInteger(durationMin) || durationMin < 15 || durationMin > 240) {
      return null;
    }
    if (typeof bits !== 'number' || !Number.isInteger(bits) || bits < 0 || bits > 3) return null;
    seen.add(placeId);
    stops.push({
      id: `shared-${index + 1}`,
      placeId,
      start,
      durationMin,
      ...(bits & 1 ? { lockPlace: true } : {}),
      ...(bits & 2 ? { lockTime: true } : {}),
    });
  }

  return {
    date: record.d,
    stops,
    simulatePreviousDay: record.h === 1,
  };
}

/** Read `#plan=<payload>` from a location hash. Returns null for anything malformed. */
export function parsePlanFromHash(hash: string, allowedPlaceIds: string[] = ALL_PLACE_IDS): DecodedPlan | null {
  if (typeof hash !== 'string' || !hash.startsWith(SHARE_HASH_PREFIX)) return null;
  return decodePlanPayload(hash.slice(SHARE_HASH_PREFIX.length), allowedPlaceIds);
}
