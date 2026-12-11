/**
 * なかま（パーティ）の純粋なロジック（Vitest でテスト）。
 *
 * - あいぼう（固定）＋ なかま2体 ＝ 3体。ここで あつかうのは なかま2体ぶん（やせいモンの id）。
 * - なかまは ダメージもHPも変えない。変えるのは「とくいわざ」（メダル・コンボまもり・フィーバー）だけ。
 * - ★が高いほど とくいわざが強い（★1: 1 / ★2: 2 / ★3: 3 ＋ もう1つ）。
 */
import { rarityOf, skillsOf, type Rarity, type Skill, type SkillKind } from '../data/monsters';
import type { Collection } from './gacha';
import { weightedPick, type Rng } from './rng';

/** いっしょに行ける なかまの数（あいぼうは べつ）。 */
export const PARTY_SIZE = 2;

/** なかまの id（スロット順）。 */
export type Party = string[];

/** なかまの とくいわざを 合計したもの。バトルに わたす。 */
export interface PartyPerks {
  /** モヤを はらすたびに もらえる おまけメダル */
  medalBonus: number;
  /** まちがえても コンボが きえない回数（1ぼうけん） */
  guards: number;
  /** フィーバーが のびる問題数 */
  feverBonus: number;
}

export const NO_PERKS: PartyPerks = { medalBonus: 0, guards: 0, feverBonus: 0 };

const owned = (collection: Collection, id: string) => (collection[id]?.count ?? 0) > 0;

/** セーブから読んだ パーティを きれいにする（もっていない子・知らない id・重複を 外し、2体まで）。 */
export function normalizeParty(party: unknown, collection: Collection, pool: readonly string[]): Party {
  if (!Array.isArray(party)) return [];
  const out: Party = [];
  for (const id of party) {
    if (typeof id !== 'string' || !pool.includes(id) || !owned(collection, id) || out.includes(id)) continue;
    out.push(id);
    if (out.length === PARTY_SIZE) break;
  }
  return out;
}

export function isInParty(party: readonly string[], id: string): boolean {
  return party.includes(id);
}

export function hasRoom(party: readonly string[]): boolean {
  return party.length < PARTY_SIZE;
}

/**
 * なかまに くわえる。あいていれば 後ろに ならぶ。
 * もう いる子・あきが ない時は、そのまま返す（あきが ない時は swapIn で こうたい）。
 */
export function joinParty(party: readonly string[], id: string): Party {
  if (isInParty(party, id) || !hasRoom(party)) return party.slice();
  return [...party, id];
}

/** slot（0 か 1）の子と こうたい。もう いる子なら 場所を 入れかえる。 */
export function swapIn(party: readonly string[], slot: number, id: string): Party {
  const out = party.slice();
  if (slot < 0 || slot >= PARTY_SIZE) return out;
  const at = out.indexOf(id);
  if (at === slot) return out;
  if (slot >= out.length) return joinParty(out, id);
  if (at >= 0) {
    [out[at], out[slot]] = [out[slot], out[at]];
    return out;
  }
  out[slot] = id;
  return out;
}

export function leaveParty(party: readonly string[], id: string): Party {
  return party.filter((p) => p !== id);
}

/** とくいわざの合計。同じ わざは たし算。 */
export function partyPerks(party: readonly string[], skills: (id: string) => Skill[] = skillsOf): PartyPerks {
  const perks = { ...NO_PERKS };
  for (const id of party.slice(0, PARTY_SIZE)) {
    for (const s of skills(id)) {
      if (s.kind === 'medal') perks.medalBonus += s.level;
      else if (s.kind === 'guard') perks.guards += s.level;
      else perks.feverBonus += s.level;
    }
  }
  return perks;
}

/** その わざを もつ なかま（発動の演出で だれが光るか）。強い順。 */
export function skillOwners(party: readonly string[], kind: SkillKind, skills: (id: string) => Skill[] = skillsOf): string[] {
  const level = (id: string) => skills(id).find((s) => s.kind === kind)?.level ?? 0;
  return party
    .filter((id) => level(id) > 0)
    .sort((x, y) => level(y) - level(x));
}

/** なかまの つよさ（とくいわざの レベル合計）。★1=1 / ★2=2 / ★3=4。 */
export function skillPower(id: string, skills: (id: string) => Skill[] = skillsOf): number {
  return skills(id).reduce((n, s) => n + s.level, 0);
}

/**
 * おすすめ編成: もっている子から ★が高い順に2体。
 * 同じ★なら、1体目と ちがう わざの子 → キズナが高い子 → ずかん順。
 */
export function recommendParty(
  collection: Collection,
  pool: readonly string[],
  rarity: (id: string) => Rarity = rarityOf,
  skills: (id: string) => Skill[] = skillsOf,
): Party {
  const mine = pool.filter((id) => owned(collection, id));
  const rank = (id: string) => rarity(id) * 100 + (collection[id]?.kizuna ?? 0);
  const sorted = mine.slice().sort((x, y) => rank(y) - rank(x) || pool.indexOf(x) - pool.indexOf(y));
  const first = sorted[0];
  if (!first) return [];
  const mainKind = skills(first)[0]?.kind;
  const rest = sorted.slice(1);
  const top = rest[0];
  if (!top) return [first];
  // 同じ★の中に ちがう わざの子が いれば、そちらを えらぶ
  const second = rest.find((id) => rarity(id) === rarity(top) && skills(id)[0]?.kind !== mainKind) ?? top;
  return [first, second];
}

/** てきの 出やすさ（★が高いほど めずらしい）。 */
export const ENEMY_WEIGHT: Record<Rarity, number> = { 1: 6, 2: 3, 3: 1 };

/** パーティにいる子は てきに ならない。 */
export function enemyPool(pool: readonly string[], party: readonly string[]): string[] {
  return pool.filter((id) => !party.includes(id));
}

/** ぼうけんの てき（count ひき・かぶりなし）。パーティの子は 出ない。 */
export function pickEnemies(
  rng: Rng,
  pool: readonly string[],
  party: readonly string[],
  count: number,
  rarity: (id: string) => Rarity = rarityOf,
): string[] {
  const rest = enemyPool(pool, party);
  const out: string[] = [];
  while (out.length < count && rest.length > 0) {
    const id = weightedPick(
      rng,
      rest,
      rest.map((r) => ENEMY_WEIGHT[rarity(r)]),
    );
    out.push(id);
    rest.splice(rest.indexOf(id), 1);
  }
  return out;
}

/* ───── バトル中の 無音の連携（コンボ連動）───── */

/**
 * なかまの うごき。
 * - hop: その場で 小ジャンプ（コンボ1〜2・やり直し正解）
 * - assist: 1体が 追撃（コンボ3〜4）
 * - allin: 全員集合（コンボ5以上 / フィーバー中）
 */
export type AllyMove = 'hop' | 'assist' | 'allin';

export function allyMove(e: { combo: number; fever: boolean; retry: boolean }): AllyMove {
  if (e.retry) return 'hop';
  if (e.fever || e.combo >= 5) return 'allin';
  if (e.combo >= 3) return 'assist';
  return 'hop';
}

/** 追撃する なかまの スロット（コンボごとに こうたい）。 */
export function assistSlot(combo: number, partySize: number): number {
  return partySize <= 1 ? 0 : combo % partySize;
}

export const CHEERS = ['だいじょうぶ！', 'いっしょに かぞえよ！', 'つぎは いけるよ！'] as const;
