/**
 * Quick-add search for the 32 verified places (v3.3.1).
 *
 * Search-only aliases — nicknames travellers actually type (EN + KO). They are
 * never shown as venue facts; the official name, hours and source stay the
 * single source of truth in places.ts.
 */

import type { Place } from '../engine/types';
import { PLACES } from './places';

/** Extra search terms per place id (English and Korean nicknames / short forms). */
export const PLACE_ALIASES: Record<string, string[]> = {
  gyeongbokgung: ['gyeongbok', 'gbg', 'gwanghwamun palace', '경복궁역'],
  deoksugung: ['deoksu', 'city hall palace', '덕수궁역'],
  changdeokgung: ['changdeok', 'secret garden', '후원', '창덕궁 후원'],
  changgyeonggung: ['changgyeong', '창경궁역'],
  sungnyemun: ['namdaemun', 'sungnyemun gate', '남대문'],
  'bukchon-red-zone': ['bukchon', 'bukchon hanok village', 'bukchon village', 'red zone', '북촌', '북촌한옥마을', '북촌 한옥마을'],
  'namsangol-hanok-village': ['namsangol', 'namsangol hanok village', 'hanok village', '남산골', '남산골 한옥마을'],
  'cafe-dalgang': ['dalgang', 'dal gang', '달강', '카페달강'],
  'n-seoul-tower': ['n tower', 'n seoul tower', 'namsan tower', 'seoul tower', 'ntower', '남산타워', '엔서울타워', 'n서울타워', '서울타워 전망대'],
  'namsan-cable-car': ['namsan cable car', 'cable car', '남산케이블카', '남산 케이블카', '케이블카'],
  'seoul-station-arex': ['arex', 'airport railroad', 'incheon airport', 'airport train', '공항철도', '서울역', '공항철도역'],
  'national-museum-of-korea': ['national museum', 'nmk', '국립중앙박물관', '중앙박물관', '국박'],
  'war-memorial-of-korea': ['war memorial', '전쟁기념관', '전기'],
  'mmca-seoul': ['mmca', 'modern art', '국립현대미술관', '현대미술관', '국현'],
  'leeum-museum': ['leeum', '리움', '삼성미술관'],
  'seoul-museum-of-history': ['seoul history museum', '서울역사박물관', '역사박물관'],
  'national-folk-museum': ['folk museum', '국립민속박물관', '민속박물관'],
  ddp: ['ddp', 'dongdaemun design plaza', 'dongdaemun', '동대문', '동대문디자인플라자', '디자인플라자'],
  'ikseon-dong': ['ikseon', 'ikseon dong', '익선동', '익선동 한옥거리'],
  jogyesa: ['jogyesa', '조계사'],
  bongeunsa: ['bongeunsa', '봉은사'],
  'gwangjang-market': ['gwangjang', 'gwangjang market', '광장시장', '먹자골목'],
  'n-seoul-tower-plaza': ['n tower plaza', 'tower plaza', '서울타워플라자', 'n서울타워 하층'],
  'seoul-sky': ['seoul sky', 'lotte tower', 'lotte world tower', '롯데타워', '롯데월드타워', '서울스카이'],
  'starfield-library': ['starfield', 'starfield library', 'coex', '별마당', '별마당도서관', '코엑스'],
  'the-hyundai-seoul': ['the hyundai', 'hyundai seoul', '더현대', '더현대서울', '여의도'],
  'seoul-forest': ['seoul forest', '서울숲'],
  'banpo-hangang-park': ['banpo', 'hangang park', 'hangang', 'rainbow fountain', '반포', '한강', '반포한강공원', '달빛무지개분수'],
  'seongsu-dong': ['seongsu', '성수', '성수동'],
  'hongdae-yeonnam': ['hongdae', 'yeonnam', 'yeonnam dong', '홍대', '연남동', '홍대입구'],
  'myeongdong-night-market': ['myeongdong', 'myeong dong', 'night market', '명동', '명동 야시장', '명동시장'],
  itaewon: ['itaewon', '이태원'],
};

/** Lowercase, strip spaces and punctuation so "N tower" / "n-tower" / "ntower" all match. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\s\-_.,'"()·&—→]+/g, '');
}

interface SearchEntry {
  place: Place;
  name: string;
  korean: string;
  aliases: string[];
  all: string[];
}

function buildEntry(place: Place): SearchEntry {
  const name = normalizeSearchText(place.name);
  const korean = normalizeSearchText(place.koreanName);
  const aliases = (PLACE_ALIASES[place.id] ?? []).map(normalizeSearchText).filter(Boolean);
  return { place, name, korean, aliases, all: [name, korean, ...aliases] };
}

const ENTRIES: SearchEntry[] = PLACES.map(buildEntry);

function scoreEntry(entry: SearchEntry, q: string): number {
  let best = Number.POSITIVE_INFINITY;
  for (const term of entry.all) {
    if (term === q) best = Math.min(best, 0);
    else if (term.startsWith(q)) best = Math.min(best, 1);
    else if (term.includes(q)) best = Math.min(best, 2);
  }
  return best;
}

/** Ranked matches for a quick-add query (English name, Korean name or alias). */
export function searchPlaces(
  query: string,
  options?: { excludeIds?: string[]; limit?: number },
): Place[] {
  const q = normalizeSearchText(query);
  if (!q) return [];
  const exclude = new Set(options?.excludeIds ?? []);
  const hits: { place: Place; score: number; index: number }[] = [];
  ENTRIES.forEach((entry, index) => {
    if (exclude.has(entry.place.id)) return;
    const score = scoreEntry(entry, q);
    if (Number.isFinite(score)) hits.push({ place: entry.place, score, index });
  });
  hits.sort((a, b) => a.score - b.score || a.index - b.index);
  return hits.slice(0, options?.limit ?? 6).map((hit) => hit.place);
}

/** True when the place matches a free-text query (used by the full place picker too). */
export function placeMatchesQuery(place: Place, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  if (scoreEntry(buildEntry(place), q) < Number.POSITIVE_INFINITY) return true;
  return (
    normalizeSearchText(place.area).includes(q) || normalizeSearchText(place.category).includes(q)
  );
}
