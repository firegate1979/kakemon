import { pick, type Rng } from './rng';

/** ガチャ1回に必要なメダル。 */
export const GACHA_COST = 20;
/** 色違いの確率（Phase 0 は体験用に 1/8）。 */
export const SHINY_RATE = 1 / 8;
/** かぶりがこの回数つづくと、次は天井（かならず NEW）。 */
export const PITY_STREAK = 2;
export const MAX_KIZUNA = 5;

export interface CollectionEntry {
  count: number;
  /** かぶるたびに上がる キズナ★（0〜5） */
  kizuna: number;
  shiny: boolean;
}

export type Collection = Record<string, CollectionEntry>;

export interface GachaState {
  medals: number;
  collection: Collection;
  /** かぶりが何回つづいているか */
  dupStreak: number;
}

export type GachaLight = 'white' | 'blue' | 'gold' | 'rainbow';

export interface GachaResult {
  id: string;
  shiny: boolean;
  /** はじめての なかま */
  isNew: boolean;
  /** はじめての 色違い */
  newShiny: boolean;
  kizuna: number;
  kizunaUp: boolean;
  /** 天井が発動したか */
  pity: boolean;
  light: GachaLight;
}

export function canDraw(state: Pick<GachaState, 'medals'>): boolean {
  return state.medals >= GACHA_COST;
}

export function ownedCount(collection: Collection, pool: readonly string[]): number {
  return pool.filter((id) => (collection[id]?.count ?? 0) > 0).length;
}

/**
 * ガチャを1回ひく（もとの状態は書きかえない）。
 *
 * - 20メダルで1回。
 * - 色違いは 1/8。
 * - かぶり → キズナ★ +1。
 * - 2回つづけてかぶったら 3回目は天井: まだいない子がいれば かならず NEW。
 *   全員そろっている時は、まだ色違いを持っていない子の色違いが かならず出る。
 */
export function draw(state: GachaState, pool: readonly string[], rng: Rng): { state: GachaState; result: GachaResult } {
  if (!canDraw(state)) throw new Error('not enough medals');
  if (pool.length === 0) throw new Error('empty gacha pool');

  const unowned = pool.filter((id) => (state.collection[id]?.count ?? 0) === 0);
  const noShiny = pool.filter((id) => !state.collection[id]?.shiny);
  const pityDue = state.dupStreak >= PITY_STREAK;

  let id: string;
  let shiny = rng() < SHINY_RATE;
  let pity = false;
  if (pityDue && unowned.length > 0) {
    id = pick(rng, unowned);
    pity = true;
  } else if (pityDue && noShiny.length > 0) {
    id = pick(rng, noShiny);
    shiny = true;
    pity = true;
  } else {
    id = pick(rng, pool);
  }

  const prev = state.collection[id] ?? { count: 0, kizuna: 0, shiny: false };
  const isNew = prev.count === 0;
  const newShiny = shiny && !prev.shiny;
  const kizuna = isNew ? prev.kizuna : Math.min(MAX_KIZUNA, prev.kizuna + 1);
  const entry: CollectionEntry = { count: prev.count + 1, kizuna, shiny: prev.shiny || shiny };

  const light: GachaLight = shiny ? (isNew ? 'rainbow' : 'gold') : isNew ? 'blue' : 'white';

  return {
    state: {
      medals: state.medals - GACHA_COST,
      collection: { ...state.collection, [id]: entry },
      dupStreak: isNew || pity ? 0 : state.dupStreak + 1,
    },
    result: { id, shiny, isNew, newShiny, kizuna, kizunaUp: kizuna > prev.kizuna, pity, light },
  };
}
