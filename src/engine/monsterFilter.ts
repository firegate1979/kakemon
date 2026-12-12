import { LEGEND_IDS, MYTH_IDS, MONS, PARTNERS, rarityOf, typeOf, type MonType, type Rarity } from '../data/monsters';
import { CONTINENT_MONS } from '../data/continentMons';
import { FIRST_ISLAND_ORDER, CONTINENT_ORDER, stageOf } from '../data/stages';

/** フィルターで ならべる ぞくせいの じゅんばん。 */
export const FILTER_TYPES: readonly MonType[] = ['ほのお', 'みず', 'くさ', 'ひかり', 'やみ'];

export type RarityFilter = 'all' | Rarity | 'boss' | 'partner';
export type TypeFilter = 'all' | MonType;
export type SortMode = 'rarity' | 'count' | 'no';

export interface MonsterFilterState {
  rarity: RarityFilter;
  type: TypeFilter;
  sort: SortMode;
}

export interface FilterableMonster {
  id: string;
  monId?: string;
  no: number;
  count: number;
  priority?: number;
}

export const RARITY_FILTER_LABEL: Record<RarityFilter, string> = {
  all: 'ぜんぶ',
  5: '★5',
  4: '★4',
  3: '★3',
  2: '★2',
  1: '★1',
  boss: 'ぬし',
  partner: 'あいぼう',
};

export const SORT_LABEL: Record<SortMode, string> = {
  rarity: '★じゅん',
  count: 'かずじゅん',
  no: 'No.じゅん',
};

/** ずかん番号マップを 作る（あいぼうは 1、しまの やせい→ぬし が 2 から つづき、さいごに ★4 でんせつ）。 */
export function buildZukanNoMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const line of Object.values(PARTNERS)) {
    for (const formId of line.forms) map[formId] = 1;
  }
  let no = 2;
  for (const dan of FIRST_ISLAND_ORDER) {
    const s = stageOf(dan);
    for (const id of s.wildIds) {
      map[id] = no;
      no++;
    }
    if (s.bossId) {
      map[s.bossId] = no;
      no++;
    }
  }
  const continent = new Set<string>(Object.values(CONTINENT_MONS).flatMap((s) => [s.legendId, s.kiwamiId]));
  for (const id of [...LEGEND_IDS, ...MYTH_IDS]) {
    if (!continent.has(id)) map[id] = no++;
  }
  for (const dan of CONTINENT_ORDER) {
    const s = stageOf(dan);
    if (!s.bossId) continue;
    for (const id of [...s.wildIds, s.bossId]) map[id] = no++;
    const island = CONTINENT_MONS[dan as keyof typeof CONTINENT_MONS];
    if (island) {
      map[island.legendId] = no++;
      map[island.kiwamiId] = no++;
    }
  }
  return map;
}

export const ZUKAN_NO_MAP: Readonly<Record<string, number>> = buildZukanNoMap();

export function zukanNoOf(monId: string): number {
  return ZUKAN_NO_MAP[monId] ?? 9999;
}

/** フィルター用の カテゴリ（あいぼう・ぬしは rarity が undefined のため kind を 先に みる）。 */
export function monsterCategory(monId: string): Rarity | 'boss' | 'partner' {
  const kind = MONS[monId]?.kind;
  if (kind === 'partner') return 'partner';
  if (kind === 'boss') return 'boss';
  return rarityOf(monId);
}

/** ★じゅん 並びかえ用の 重み（でんせつ ★4 ＞ ★3 ＞ ぬし ＞ ★2 ＞ ★1 ＞ あいぼう）。 */
export function raritySortRank(monId: string): number {
  const cat = monsterCategory(monId);
  if (cat === 5) return 6;
  if (cat === 4) return 5;
  if (cat === 3) return 4;
  if (cat === 'boss') return 3.5;
  if (cat === 2) return 2;
  if (cat === 1) return 1;
  return 0;
}

/** レア度/カテゴリ × ぞくせい の AND しぼりこみ。 */
export function matchesMonsterFilter(monId: string, filter: Pick<MonsterFilterState, 'rarity' | 'type'>): boolean {
  if (filter.rarity !== 'all' && monsterCategory(monId) !== filter.rarity) return false;
  if (filter.type !== 'all' && typeOf(monId) !== filter.type) return false;
  return true;
}

/** しぼりこみ ＋ 並びかえ（もとの 配列は かえない）。 */
export function filterAndSortMonsters<T extends FilterableMonster>(items: readonly T[], filter: MonsterFilterState): T[] {
  const filtered = items.filter((item) => matchesMonsterFilter(item.monId ?? item.id, filter));
  return filtered.slice().sort((a, b) => {
    const priDiff = (b.priority ?? 0) - (a.priority ?? 0);
    if (priDiff !== 0) return priDiff;
    const aMon = a.monId ?? a.id;
    const bMon = b.monId ?? b.id;
    if (filter.sort === 'rarity') {
      return raritySortRank(bMon) - raritySortRank(aMon) || a.no - b.no;
    }
    if (filter.sort === 'count') {
      return b.count - a.count || raritySortRank(bMon) - raritySortRank(aMon) || a.no - b.no;
    }
    return a.no - b.no;
  });
}

export function isFilterActive(filter: Pick<MonsterFilterState, 'rarity' | 'type'>): boolean {
  return filter.rarity !== 'all' || filter.type !== 'all';
}

export function nextSortMode(current: SortMode, modes: readonly SortMode[]): SortMode {
  if (modes.length === 0) return current;
  const idx = modes.indexOf(current);
  return idx >= 0 ? modes[(idx + 1) % modes.length] : modes[0];
}
