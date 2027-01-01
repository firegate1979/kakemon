import { evolvesTo, rarityOf, typeOf, wildRarityOf, WILD_IDS, type WildRarity } from '../data/monsters';
import type { Collection, CollectionEntry } from './gacha';
import { PARTY_POOL } from './party';

const LEGACY_POWER_UP = {
  1: { max: 2, step: 50 },
  2: { max: 4, step: 75 },
  3: { max: 5, step: 80 },
};
const LIMIT_BREAK = { max: 5, step: 100, evolution: 0 };

export type PlusLevels = Record<string, number>;

const EVOLUTION_COST = { 1: 80, 2: 180, 3: 260 };

export function powerUpRule(id: string) {
  return evolvesTo(id) ? { max: 0, step: 0, evolution: EVOLUTION_COST[wildRarityOf(id)] } : LIMIT_BREAK;
}

export function legacyPlusOf(plus: PlusLevels, id: string): number {
  const rule = evolvesTo(id) ? LEGACY_POWER_UP[wildRarityOf(id)] : LIMIT_BREAK;
  return Math.min(rule.max, pointsOf(plus, id));
}

export function plusOf(plus: PlusLevels, id: string): number {
  return evolvesTo(id) ? 0 : legacyPlusOf(plus, id);
}

export function fusionNeed(id: string, plus: number): number {
  const rule = powerUpRule(id);
  return plus < rule.max ? rule.step : rule.evolution;
}

/** Convert legacy points at face value. */
export function migrateFusionPoints(id: string, points: number) {
  const { max, step } = evolvesTo(id) ? LEGACY_POWER_UP[wildRarityOf(id)] : LIMIT_BREAK;
  const plus = Math.min(max, Math.floor(points / step));
  return { plus, points: points - plus * step };
}

/** 1かいの がったいで つかえる そざいの数。 */
export const MAX_MATERIALS = 12;
export function materialLimit(id: string): number {
  return evolvesTo(id) ? MAX_MATERIALS : 2;
}
/** ベースと おなじ ぞくせいの そざいの ボーナス。 */
export const SAME_TYPE_BONUS = 10;

/** [ベースの★][そざいの★] → ポイント。ベース★3 は ★4 でんせつへの しんか。 */
export const MATERIAL_POINTS: Record<WildRarity, Record<WildRarity, number>> = {
  1: { 1: 40, 2: 100, 3: 100 },
  2: { 1: 15, 2: 50, 3: 100 },
  3: { 1: 5, 2: 20, 3: 60 },
};

/** その ベースに たいする おなじ ぞくせいボーナス（+10pt）。 */
export function sameTypeBonus(_baseId: string): number {
  return SAME_TYPE_BONUS;
}

/** ベースごとに たまっている ポイント（あまった ポイントも もちこす）。 */
export type EvoPoints = Record<string, number>;

const EMPTY: CollectionEntry = { count: 0, kizuna: 0, shiny: false };
const countOf = (c: Collection, id: string) => c[id]?.count ?? 0;
const wild = new Set(WILD_IDS);
const isWild = (id: string) => wild.has(id);

const bases = new Set(PARTY_POOL);

export function canBeBase(id: string): boolean {
  return bases.has(id);
}

/**
 * がったい画面を ひらいた時の さいしょの ベース。
 * なかま画面から 特定の子を 指定して 来た時（requestedBase あり）だけ その子を ベースにする。
 * ふつうに ひらいた時（requestedBase が null）は 自動で えらばず 未選択（null）から はじめる。
 */
export function initialFusionBase(collection: Collection, requestedBase: string | null): string | null {
  if (requestedBase && canBeBase(requestedBase) && countOf(collection, requestedBase) > 0) return requestedBase;
  return null;
}

/** いま たまっている ポイント。 */
export function pointsOf(evoPoints: EvoPoints, id: string): number {
  const v = evoPoints[id];
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(v)) : 0;
}

/** Legacy credit is used until the first direct fusion for this base. */
export function fusionPoints(evoPoints: EvoPoints, plus: PlusLevels, direct: EvoPoints, id: string): number {
  if (!evolvesTo(id)) return pointsOf(evoPoints, id);
  if (Object.hasOwn(direct, id)) return pointsOf(direct, id);
  return Math.min(Number.MAX_SAFE_INTEGER, pointsOf(evoPoints, id) + legacyPlusOf(plus, id) * LEGACY_POWER_UP[wildRarityOf(id)].step);
}

/** そざいに できる「あまり」の数（さいごの 1ぴきは のこす）。 */
export function spareCount(collection: Collection, id: string): number {
  return isWild(id) ? Math.max(0, countOf(collection, id) - 1) : 0;
}

export function isSameType(baseId: string, materialId: string): boolean {
  return typeOf(baseId) === typeOf(materialId);
}

/** この そざい 1ぴきで ベースに 入る ポイント。 */
export function materialPoints(baseId: string, materialId: string): number {
  const baseRarity = evolvesTo(baseId) ? wildRarityOf(baseId) : 3;
  const materialRarity = rarityOf(materialId);
  if (!canBeBase(baseId) || materialRarity > 3 || !isWild(materialId)) return 0;
  return MATERIAL_POINTS[baseRarity][materialRarity as WildRarity] + (isSameType(baseId, materialId) ? sameTypeBonus(baseId) : 0);
}

/** えらんだ そざいの中で、その子を なんびき つかっているか。 */
function usage(materials: readonly string[], id: string): number {
  return materials.filter((m) => m === id).length;
}

export type FusionError = 'no-base' | 'bad-base' | 'no-material' | 'too-many' | 'not-spare' | 'max-power';

/** この がったいが できるか。できる時は null。 */
export function fusionError(collection: Collection, baseId: string, materials: readonly string[], plus: PlusLevels = {}, evoPoints: EvoPoints = {}, direct: EvoPoints = {}): FusionError | null {
  if (countOf(collection, baseId) < 1) return 'no-base';
  if (!canBeBase(baseId)) return 'bad-base';
  if (!fusionNeed(baseId, plusOf(plus, baseId))) return 'max-power';
  if (!materials.length && !(evolvesTo(baseId) && fusionPoints(evoPoints, plus, direct, baseId) >= fusionNeed(baseId, 0))) return 'no-material';
  if (materials.length > materialLimit(baseId)) return 'too-many';
  for (const id of new Set(materials)) {
    // さいごの 1ぴきは ぜったいに へらさない
    if (usage(materials, id) > spareCount(collection, id)) return 'not-spare';
  }
  return null;
}

export interface FusionPreview {
  targetId: string;
  /** いま たまっている ポイント */
  before: number;
  /** そざい 1ぴきずつの ポイント */
  gains: number[];
  gain: number;
  plusBefore: number;
  plusAfter: number;
  need: number;
  /** before + gain */
  total: number;
  /** しんかする 回数（0 = ポイント または パワーアップ） */
  evolutions: number;
  /** がったいの あとに のこる ポイント（つぎに もちこす） */
  after: number;
}

/** Each fusion can raise one level or evolve once. Usable surplus carries forward. */
export function previewFusion(evoPoints: EvoPoints, baseId: string, materials: readonly string[], plus: PlusLevels = {}, direct: EvoPoints = {}): FusionPreview {
  const plusBefore = plusOf(plus, baseId);
  const need = fusionNeed(baseId, plusBefore);
  const target = evolvesTo(baseId);
  const max = powerUpRule(baseId).max;
  const before = fusionPoints(evoPoints, plus, direct, baseId);
  const gains = materials.map((m) => materialPoints(baseId, m));
  const gain = gains.reduce((n, v) => n + v, 0);
  const total = Math.min(Number.MAX_SAFE_INTEGER, before + gain);
  const reached = need > 0 && (target || gain > 0) && total >= need;
  const plusAfter = reached && plusBefore < max ? plusBefore + 1 : plusBefore;
  const evolutions = reached && plusBefore === max && target ? 1 : 0;
  const after = !target && plusAfter === max ? 0 : total - (reached ? need : 0);
  return { targetId: target ?? baseId, before, gains, gain, total, plusBefore, plusAfter, need, evolutions, after };
}

/** さいごの がったい（保護者メニューの「さいごの がったいを もどす」用・1回分）。 */
export interface FusionRecord {
  baseId: string;
  materials: string[];
  targetId: string;
  pointsBefore: number;
  pointsAfter: number;
  plusBefore?: number;
  plusAfter?: number;
  evolutions: number;
  /** この がったいで はじめて なかまに なった */
  targetWasNew: boolean;
  /** この がったいで しんか後の子が いろちがいに なった（ベースが いろちがい）。もどす時に つかう。ならなかった時は ない */
  shinyGained?: boolean;
  /** しんわの がったい。materials には へった子だけを 入れる。 */
  myth?: true;
  /** This record stores direct evolution points for undo. */
  direct?: true;
  /** きわみの しんか。ぬしの しるしを つかう。 */
  kiwami?: true;
}

export interface FusionState {
  collection: Collection;
  evoPoints: EvoPoints;
  plus: PlusLevels;
  directEvoPoints?: EvoPoints;
}

export function fuse(state: FusionState, baseId: string, materials: readonly string[], owned = state.collection): FusionState & { record: FusionRecord } {
  const err = fusionError(owned, baseId, materials, state.plus, state.evoPoints, state.directEvoPoints);
  if (err) throw new Error(`cannot fuse: ${err}`);
  const p = previewFusion(state.evoPoints, baseId, materials, state.plus, state.directEvoPoints);
  const direct = !!evolvesTo(baseId);
  const collection: Collection = { ...state.collection };
  for (const id of materials) collection[id] = { ...collection[id], count: collection[id].count - 1 };
  const prevTarget = collection[p.targetId] ?? EMPTY;
  // いろちがいの ベースから しんかした子は いろちがい
  const shinyGained = p.evolutions > 0 && !!collection[baseId]?.shiny && !prevTarget.shiny;
  if (p.evolutions > 0) {
    collection[p.targetId] = { ...prevTarget, count: prevTarget.count + p.evolutions, seen: true, ...(shinyGained ? { shiny: true } : {}) };
  }
  return {
    ...state,
    collection,
    ...(direct ? { directEvoPoints: { ...state.directEvoPoints, [baseId]: p.after } } : {
      evoPoints: { ...state.evoPoints, [baseId]: p.after },
      plus: { ...state.plus, [baseId]: p.plusAfter },
    }),
    record: {
      baseId,
      ...(direct ? { direct: true } : {}),
      materials: materials.slice(),
      targetId: p.targetId,
      pointsBefore: p.before,
      pointsAfter: p.after,
      plusBefore: p.plusBefore,
      plusAfter: p.plusAfter,
      evolutions: p.evolutions,
      targetWasNew: p.evolutions > 0 && prevTarget.count === 0,
      ...(shinyGained ? { shinyGained: true } : {}),
    },
  };
}

/** さいごの がったいを もどす: そざいが かえってきて、ポイントと しんか後の子が もとに もどる。 */
export function undoFusion(state: FusionState, record: FusionRecord): FusionState {
  const collection: Collection = { ...state.collection };
  for (const id of record.materials) {
    const prev = collection[id] ?? EMPTY;
    collection[id] = { ...prev, count: prev.count + 1 };
  }
  if (record.evolutions > 0) {
    const t = collection[record.targetId] ?? EMPTY;
    collection[record.targetId] = { ...t, count: Math.max(0, t.count - record.evolutions), ...(record.shinyGained ? { shiny: false } : {}) };
  }
  if (record.myth || record.kiwami) return { ...state, collection };
  if (record.direct) return { ...state, collection, directEvoPoints: { ...state.directEvoPoints, [record.baseId]: record.pointsBefore } };
  return {
    ...state,
    collection,
    evoPoints: { ...state.evoPoints, [record.baseId]: record.pointsBefore },
    plus: { ...state.plus, [record.baseId]: record.plusBefore ?? 0 },
  };
}

/** がったい画面の そざい候補 1ぴきぶん。 */
export interface MaterialChoice {
  id: string;
  /** まだ えらべる「あまり」の数（えらんだ ぶんは ひいてある） */
  spare: number;
  points: number;
  sameType: boolean;
}

/** ベースに たいする そざい候補（あまりが いる子だけ・ポイントが 高い順）。 */
export function materialChoices(collection: Collection, baseId: string, chosen: readonly string[] = []): MaterialChoice[] {
  return (WILD_IDS as readonly string[])
    .map((id, i) => ({
      id,
      i,
      spare: spareCount(collection, id) - usage(chosen, id),
      points: materialPoints(baseId, id),
      sameType: isSameType(baseId, id),
    }))
    .filter((c) => c.spare > 0 || usage(chosen, c.id) > 0)
    .sort((x, y) => y.points - x.points || x.i - y.i)
    .map(({ i: _i, ...c }) => c);
}

/**
 * おすすめの そざい: つぎの だんかいに とどく中で いちばん もったいなくない 組み合わせ。
 * とどかない時は、いちばん ポイントが 入る 組み合わせ（そざいが ない時は 空）。
 */
export function bestMaterials(collection: Collection, evoPoints: EvoPoints, baseId: string, plus: PlusLevels = {}, direct: EvoPoints = {}): string[] {
  if (!canBeBase(baseId) || countOf(collection, baseId) < 1) return [];
  const level = plusOf(plus, baseId);
  const need = fusionNeed(baseId, level);
  if (!need) return [];
  if (evolvesTo(baseId)) {
    let remaining = need - fusionPoints(evoPoints, plus, direct, baseId);
    if (remaining <= 0) return [];

    // Prefer common materials while keeping enough slots to reach the goal.
    const strongest = materialChoices(collection, baseId)
      .flatMap(({ id, spare, points }) => Array.from({ length: Math.min(spare, MAX_MATERIALS) }, () => ({ id, points })));
    const top = strongest.slice(0, MAX_MATERIALS);
    const value = (items: typeof strongest) => items.reduce((total, item) => total + item.points, 0);
    if (value(top) < remaining) return top.map(({ id }) => id);

    const cheapest = strongest.slice().sort((a, b) => rarityOf(a.id) - rarityOf(b.id));
    const picked: string[] = [];
    for (const item of cheapest) {
      strongest.splice(strongest.indexOf(item), 1);
      const slotsLeft = MAX_MATERIALS - picked.length - 1;
      if (item.points + value(strongest.slice(0, slotsLeft)) < remaining) continue;
      picked.push(item.id);
      remaining -= item.points;
      if (remaining <= 0) break;
    }
    return picked;
  }
  const finalBreak = level === powerUpRule(baseId).max - 1;
  const units: string[] = [];
  for (const id of WILD_IDS as readonly string[]) {
    for (let k = 0; k < Math.min(materialLimit(baseId), spareCount(collection, id)); k++) units.push(id);
  }
  const combos: string[][] = units.map((u) => [u]);
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) combos.push([units[i], units[j]]);
  const before = fusionPoints(evoPoints, plus, direct, baseId);
  // ★が ひくい そざいから つかう（★3 を むだに しない）
  const cost = (c: readonly string[]) => c.reduce((n, id) => n + rarityOf(id) * rarityOf(id) * 10 + 1, 0);
  let best: string[] = [];
  let bestKey: [number, number, number] | null = null;
  for (const c of combos) {
    const total = before + c.reduce((n, id) => n + materialPoints(baseId, id), 0);
    const reach = total >= need ? 1 : 0;
    // とどく: コストが 小さい → もちこしが 多い / とどかない: ポイントが 多い → コストが 小さい
    const key: [number, number, number] = reach ? [1, -cost(c), finalBreak ? -total : total] : [0, total, -cost(c)];
    if (!bestKey || key[0] > bestKey[0] || (key[0] === bestKey[0] && (key[1] > bestKey[1] || (key[1] === bestKey[1] && key[2] > bestKey[2])))) {
      best = c;
      bestKey = key;
    }
  }
  return best;
}

export function evolvableBases(collection: Collection, evoPoints: EvoPoints, plus: PlusLevels = {}, direct: EvoPoints = {}): string[] {
  return WILD_IDS.filter((id) => {
    if (!evolvesTo(id) || countOf(collection, id) < 1) return false;
    const best = bestMaterials(collection, evoPoints, id, plus, direct);
    return previewFusion(evoPoints, id, best, plus, direct).evolutions > 0;
  });
}

export function canFuseAny(collection: Collection, plus: PlusLevels = {}, evoPoints: EvoPoints = {}, direct: EvoPoints = {}): boolean {
  return WILD_IDS.some((id) => countOf(collection, id) > 0 && evolvesTo(id) && fusionPoints(evoPoints, plus, direct, id) >= fusionNeed(id, 0))
    || PARTY_POOL.some((id) => countOf(collection, id) > 0 && fusionNeed(id, plusOf(plus, id)) > 0)
    && WILD_IDS.some((id) => spareCount(collection, id) > 0);
}
