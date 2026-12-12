/**
 * バトルドロップ（純粋なロジック。Vitest でテスト）。
 *
 * - ぼうけんで モヤを はらした時、その子が ときどき なかまに なる。
 *   ★1 35% / ★2 20% / ★3 3%（フィーバー中は 2ばい）。1かいの ぼうけんで 3びきまで。
 * - 12問 やりきれば かならず 1ぴき（さいごに はらした子）。
 * - いっぱつ せいかいか どうかは 見ない（まちがえても もらえる数は へらない）。ぬしバトルでは 出ない。
 * - なかまに なった子は「いま いる数」（count）が 1 ふえる。かぶった子は がったいの そざいに なる。
 */
import type { Rarity, WildRarity } from '../data/monsters';
import type { Collection, CollectionEntry } from './gacha';

export const DROP_RATE: Record<WildRarity, number> = { 1: 0.35, 2: 0.2, 3: 0.03 };
export const FEVER_DROP_MULT = 2;
/** 1かいの ぼうけんで なかまに なる数の 上限。 */
export const MAX_DROPS = 3;

/** mul: ダンジョンの「なかまデー」の ばいりつ（いつもは 1）。フィーバーと かさなっても 100% まで。 */
export function dropChance(rarity: Rarity, fever: boolean, mul: number = 1): number {
  const base = DROP_RATE[rarity >= 3 ? 3 : (rarity as WildRarity)];
  return Math.min(1, base * (fever ? FEVER_DROP_MULT : 1) * Math.max(0, mul));
}

/** roll（0以上1未満の乱数）で なかまに なるか。もう 3びき いる時は ならない。 */
export function rollsDrop(roll: number, rarity: Rarity, fever: boolean, soFar: number, mul: number = 1): boolean {
  return soFar < MAX_DROPS && roll < dropChance(rarity, fever, mul);
}

const EMPTY: CollectionEntry = { count: 0, kizuna: 0, shiny: false };

/** リザルトの「きょうの なかま」1ぴきぶん。 */
export interface DropResult {
  id: string;
  /** はじめての なかま */
  isNew: boolean;
  /** なかまに なった あとの「いま いる数」 */
  count: number;
}

/** ドロップした子を なかまに くわえる（もとの collection は 書きかえない）。 */
export function applyDrops(collection: Collection, ids: readonly string[]): { collection: Collection; results: DropResult[] } {
  const next: Collection = { ...collection };
  const results: DropResult[] = [];
  for (const id of ids) {
    const prev = next[id] ?? EMPTY;
    const entry: CollectionEntry = { ...prev, count: prev.count + 1, seen: true };
    next[id] = entry;
    results.push({ id, isNew: prev.count === 0, count: entry.count });
  }
  return { collection: next, results };
}

/** であった子に「みた」しるしを つける（数は かわらない）。 */
export function markSeen(collection: Collection, ids: readonly string[]): Collection {
  let next = collection;
  for (const id of ids) {
    const prev = next[id];
    if (prev?.seen) continue;
    if (next === collection) next = { ...collection };
    next[id] = { ...(prev ?? EMPTY), seen: true };
  }
  return next;
}

export function isSeen(collection: Collection, id: string): boolean {
  const e = collection[id];
  return !!e && (e.seen === true || e.count > 0);
}
