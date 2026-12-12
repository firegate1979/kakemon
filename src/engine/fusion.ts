/**
 * ポイントせいの「がったい しんか」（純粋なロジック。Vitest でテスト）。
 *
 * ■ やくそく:「どの子も さいごの 1ぴきは ぜったいに へらない」
 *   - そざいに できるのは「あまり」（いま いる数 − 1）だけ。おきにいりも パーティの子も きえない・ずかんも うまったまま。
 *   - ベース（しんか させたい子）は へらない。しんか後の子が 1ぴき ふえる。
 *
 * ■ ポイント（ベースの レア度で ひつような ポイントが かわる）
 *   ベース★1 → ★2（100pt）:          そざい ★1 = 40pt / ★2 = 100pt / ★3 = 100pt
 *   ベース★2 → ★3（150pt）:          そざい ★1 = 15pt / ★2 = 50pt  / ★3 = 100pt
 *   ベース★3 → ★4 でんせつ（300pt）: そざい ★1 = 5pt  / ★2 = 20pt  / ★3 = 60pt
 *   ベースと おなじ ぞくせいの そざいは +10pt。
 *   → 星が あがるほど しんかが むずかしくなる。
 *   → ★1 だけを あつめても ★3 には なりにくい（★1 そざいで 10ぴき・おなじ ぞくせいでも 6ぴき）。
 *   → でんせつは ★3 なら 5ひき（おなじ ぞくせいで 5ひき・4ひきと280pt）、★2 なら 15ひき（おなじ ぞくせいで 10ぴき）。
 *
 * ■ いろちがい
 *   いろちがいを もっている子を ベースに して しんかすると、しんか後の子も いろちがいに なる。
 *
 * ■ むだに ならない
 *   100pt に とどかなくても ポイントは ベースに たまる。100pt を こえた ぶんは つぎに もちこす。
 *   しっぱいは ない。
 */
import { evolvesTo, MONS, rarityOf, typeOf, WILD_IDS, type WildRarity } from '../data/monsters';
import type { Collection, CollectionEntry } from './gacha';

/** ベースの レア度ごとに しんかに ひつような ポイント。 */
export const EVO_COST: Record<WildRarity, number> = {
  1: 100,
  2: 150,
  3: 300,
};
/** ベース（または レア度）の しんかに ひつような ポイント。 */
export function evoCostOf(baseIdOrRarity: string | WildRarity): number {
  const r = typeof baseIdOrRarity === 'number' ? baseIdOrRarity : rarityOf(baseIdOrRarity);
  return EVO_COST[r as WildRarity] ?? 100;
}
/** 1かいの がったいで つかえる そざいの数。 */
export const MAX_MATERIALS = 2;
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

/** ベースごとに たまっている しんかポイント（0〜必要ポイント-1）。 */
export type EvoPoints = Record<string, number>;

const EMPTY: CollectionEntry = { count: 0, kizuna: 0, shiny: false };
const countOf = (c: Collection, id: string) => c[id]?.count ?? 0;
const isWild = (id: string) => (WILD_IDS as readonly string[]).includes(id);

/** ベースに できる子か（★1〜★3 の やせいモンで、しんか先が ある。★3 は ★4 でんせつに しんかする）。 */
export function canBeBase(id: string): boolean {
  return isWild(id) && rarityOf(id) <= 3 && evolvesTo(id) !== null;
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
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(evoCostOf(id) - 1, Math.floor(v)) : 0;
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
  const baseRarity = rarityOf(baseId);
  const materialRarity = rarityOf(materialId);
  // ★4 でんせつは ベースにも そざいにも ならない
  if (baseRarity > 3 || materialRarity > 3 || !MONS[materialId]) return 0;
  return MATERIAL_POINTS[baseRarity as WildRarity][materialRarity as WildRarity] + (isSameType(baseId, materialId) ? sameTypeBonus(baseId) : 0);
}

/** えらんだ そざいの中で、その子を なんびき つかっているか。 */
function usage(materials: readonly string[], id: string): number {
  return materials.filter((m) => m === id).length;
}

export type FusionError = 'no-base' | 'bad-base' | 'no-material' | 'too-many' | 'not-spare';

/** この がったいが できるか。できる時は null。 */
export function fusionError(collection: Collection, baseId: string, materials: readonly string[]): FusionError | null {
  if (countOf(collection, baseId) < 1) return 'no-base';
  if (!canBeBase(baseId)) return 'bad-base';
  if (materials.length < 1) return 'no-material';
  if (materials.length > MAX_MATERIALS) return 'too-many';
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
  /** before + gain */
  total: number;
  /** しんかする 回数（0 = ポイントが たまるだけ） */
  evolutions: number;
  /** がったいの あとに のこる ポイント（つぎに もちこす） */
  after: number;
}

/** がったいの みこみ（ゲージ「いま ○○ / 100 pt」）。 */
export function previewFusion(evoPoints: EvoPoints, baseId: string, materials: readonly string[]): FusionPreview {
  const before = pointsOf(evoPoints, baseId);
  const gains = materials.map((m) => materialPoints(baseId, m));
  const gain = gains.reduce((n, v) => n + v, 0);
  const total = before + gain;
  const need = evoCostOf(baseId);
  return {
    targetId: evolvesTo(baseId) ?? baseId,
    before,
    gains,
    gain,
    total,
    evolutions: Math.floor(total / need),
    after: total % need,
  };
}

/** さいごの がったい（保護者メニューの「さいごの がったいを もどす」用・1回分）。 */
export interface FusionRecord {
  baseId: string;
  materials: string[];
  targetId: string;
  pointsBefore: number;
  pointsAfter: number;
  evolutions: number;
  /** この がったいで はじめて なかまに なった */
  targetWasNew: boolean;
  /** この がったいで しんか後の子が いろちがいに なった（ベースが いろちがい）。もどす時に つかう。ならなかった時は ない */
  shinyGained?: boolean;
  /** しんわの がったい。materials には へった子だけを 入れる。 */
  myth?: true;
  /** きわみの しんか。ぬしの しるしを つかう。 */
  kiwami?: true;
}

export interface FusionState {
  collection: Collection;
  evoPoints: EvoPoints;
}

/**
 * がったいする（もとの状態は 書きかえない）。しっぱいは ない。
 * そざいの「あまり」が へり、ポイントが ベースに たまる。100pt ごとに しんか後の子が 1ぴき ふえる。
 */
export function fuse(state: FusionState, baseId: string, materials: readonly string[]): FusionState & { record: FusionRecord } {
  const err = fusionError(state.collection, baseId, materials);
  if (err) throw new Error(`cannot fuse: ${err}`);
  const p = previewFusion(state.evoPoints, baseId, materials);
  const collection: Collection = { ...state.collection };
  for (const id of materials) collection[id] = { ...collection[id], count: collection[id].count - 1 };
  const prevTarget = collection[p.targetId] ?? EMPTY;
  // いろちがいの ベースから しんかした子は いろちがい
  const shinyGained = p.evolutions > 0 && !!collection[baseId]?.shiny && !prevTarget.shiny;
  if (p.evolutions > 0) {
    collection[p.targetId] = { ...prevTarget, count: prevTarget.count + p.evolutions, seen: true, ...(shinyGained ? { shiny: true } : {}) };
  }
  return {
    collection,
    evoPoints: { ...state.evoPoints, [baseId]: p.after },
    record: {
      baseId,
      materials: materials.slice(),
      targetId: p.targetId,
      pointsBefore: p.before,
      pointsAfter: p.after,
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
  return { collection, evoPoints: record.myth || record.kiwami ? state.evoPoints : { ...state.evoPoints, [record.baseId]: record.pointsBefore } };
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
 * おすすめの そざい: 100pt に とどく中で いちばん もったいなくない 組み合わせ。
 * とどかない時は、いちばん ポイントが 入る 組み合わせ（そざいが ない時は 空）。
 */
export function bestMaterials(collection: Collection, evoPoints: EvoPoints, baseId: string): string[] {
  if (!canBeBase(baseId) || countOf(collection, baseId) < 1) return [];
  const units: string[] = [];
  for (const id of WILD_IDS as readonly string[]) {
    for (let k = 0; k < Math.min(MAX_MATERIALS, spareCount(collection, id)); k++) units.push(id);
  }
  const combos: string[][] = units.map((u) => [u]);
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) combos.push([units[i], units[j]]);
  const before = pointsOf(evoPoints, baseId);
  const need = evoCostOf(baseId);
  // ★が ひくい そざいから つかう（★3 を むだに しない）
  const cost = (c: readonly string[]) => c.reduce((n, id) => n + rarityOf(id) * rarityOf(id) * 10 + 1, 0);
  let best: string[] = [];
  let bestKey: [number, number, number] | null = null;
  for (const c of combos) {
    const total = before + c.reduce((n, id) => n + materialPoints(baseId, id), 0);
    const reach = total >= need ? 1 : 0;
    // とどく: コストが 小さい → もちこしが 多い / とどかない: ポイントが 多い → コストが 小さい
    const key: [number, number, number] = reach ? [1, -cost(c), total] : [0, total, -cost(c)];
    if (!bestKey || key[0] > bestKey[0] || (key[0] === bestKey[0] && (key[1] > bestKey[1] || (key[1] === bestKey[1] && key[2] > bestKey[2])))) {
      best = c;
      bestKey = key;
    }
  }
  return best;
}

/** いますぐ しんか できる ベース（そざいを 2ひきまで つかって 100pt に とどく）。 */
export function evolvableBases(collection: Collection, evoPoints: EvoPoints): string[] {
  return (WILD_IDS as readonly string[]).filter((id) => {
    const best = bestMaterials(collection, evoPoints, id);
    return best.length > 0 && previewFusion(evoPoints, id, best).evolutions > 0;
  });
}

/** がったいが 1つでも できるか（ベースに できる子が いて、あまりの子が いる）。 */
export function canFuseAny(collection: Collection): boolean {
  const ids = WILD_IDS as readonly string[];
  return ids.some((id) => canBeBase(id) && countOf(collection, id) > 0) && ids.some((id) => spareCount(collection, id) > 0);
}
