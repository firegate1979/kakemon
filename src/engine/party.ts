/**
 * なかま（パーティ）の純粋なロジック（Vitest でテスト）。
 *
 * - あいぼう（固定）＋ なかま2体 ＝ 3体。ここで あつかうのは なかま2体ぶん（やせいモン と、たおした あとの ぬし）。
 * - なかまは「ロール」で パーティを 強くする（⚔ついげき・❤げんき・🛡ぼうぎょ・✨ひっさつ）。
 *   大きく出る こうげきの数字は いつも「答えの数」。出題・おぼえ度の判定には いっさい さわらない。
 * - ★が高いほど ロールが強い（★1: 1 / ★2: 2 / ★3: 3 ＋ もう1つ）。
 */
import { BOSS_ID, BOSS_IDS, LEGEND_IDS, MYTH_IDS, isMythId, rarityOf, rolesOf, roleValue, typeOf, WILD_IDS, type MonType, type Rarity, type Role, type RoleKind, type WildRarity } from '../data/monsters';
import { TRIANGLE } from './affinity';
import type { Collection } from './gacha';
import type { PlusLevels } from './fusion';
import { weightedPick, type Rng } from './rng';
import { equipmentEffects, type Equipment } from './shop';
import { BASE_UNIT, monsterPower, scaled } from './scale';

/** いっしょに行ける なかまの数（あいぼうは べつ）。 */
export const PARTY_SIZE = 2;

/** なかまの id（スロット順）。 */
export type Party = string[];

/** なかまに できる子: やせいモン ぜんぶ ＋ ぬし（たおした あと）＋ ★4 でんせつ（がったい しんかで あえた あと）。 */
export const PARTY_POOL: readonly string[] = [...WILD_IDS, ...BOSS_IDS, ...LEGEND_IDS, ...MYTH_IDS];

/**
 * なかま編成で つかう「もっている子」。ぬしは ガチャに 出ないので、
 * たおした あとだけ もっている ことにする（たおす前は いない）。
 * defeated: たおした ぬしの id（true は 5のしまの ゴッチ だけ・false は なし）。
 */
export function partyCollection(collection: Collection, defeated: boolean | readonly string[]): Collection {
  const beaten = defeated === true ? [BOSS_ID] : defeated === false ? [] : defeated;
  const out: Collection = {};
  for (const [id, entry] of Object.entries(collection)) if (!BOSS_IDS.includes(id)) out[id] = entry;
  for (const id of beaten) if (BOSS_IDS.includes(id)) out[id] = { count: 1, kizuna: 0, shiny: false };
  return out;
}

/* ───── パーティの ちから（ロールの合計）───── */

/* ここの 数字は 5のしま用（たんい 5）。ほかの しまでは「たんい × ○」に なる（scale.ts）。 */

/** あいぼうの もとの げんき（HP）。しんかすると ふえる。 */
export const BASE_HP = 100;
export const EVOLVED_HP = 120;
/** ひっさつわざの もとの ヒット数。しんかすると ふえる。 */
export const BASE_SPECIAL_HITS = 3;
export const EVOLVED_SPECIAL_HITS = 4;
/** ⚔ロールが ない なかまの ついげき。 */
export const BASE_PURSUIT = 5;
/** 🛡で ふせいでも、これだけは うける。 */
export const MIN_ENEMY_DAMAGE = 5;

/** バトルに わたす、パーティぜんたいの つよさ。 */
export interface TeamStats {
  /** みんなの げんき（HP）の さいだい */
  maxHp: number;
  /** なかま 1体ずつの ついげき（いっぱつ せいかいの 時だけ。スロット順） */
  pursuits: number[];
  /** モヤモヤだまを へらす量（🛡の合計） */
  defense: number;
  /** ひっさつわざの ヒット数 */
  specialHits: number;
  /** 3すくみ用: あいぼうの ぞくせい（わたさない時は ふつう） */
  partnerType?: MonType;
  /** 3すくみ用: なかまの ぞくせい（スロット順） */
  allyTypes?: MonType[];
  /** バトルの アクティブスキル用: なかまの id（スロット順） */
  allyIds?: string[];
  /** しまの「つよさの たんい」（わたさない時は 5 ＝ 5のしま） */
  unit?: number;
  gear?: ReturnType<typeof equipmentEffects>;
}

/** なかまなし・しんか前。 */
export const SOLO_TEAM: TeamStats = { maxHp: BASE_HP, pursuits: [], defense: 0, specialHits: BASE_SPECIAL_HITS };

export const POWER_UP_PERCENT = 8;

export function powerUpMultiplier(plus: number): number {
  return 1 + plus * POWER_UP_PERCENT / 100;
}

/** その子の ロールの数字（もっていなければ 0）。 */
export function roleOf(id: string, kind: RoleKind, roles: (id: string) => Role[] = rolesOf, unit: number = BASE_UNIT, plus = 0): number {
  const r = roles(id).find((x) => x.kind === kind);
  const value = r ? roleValue(r, unit, monsterPower(id)) : 0;
  if (kind === 'sp') return value;
  // Small island units can round away a pursuit or defense increase. Every level adds at least one HP.
  if (kind === 'hp') return Math.max(value + plus, Math.round(value * powerUpMultiplier(plus)));
  return Math.round(value * powerUpMultiplier(plus));
}

/** なかま 1体の ついげき（⚔ロールなら +10/+15/+20、ほかは +5。ほかの しまは たんい ぶん）。 */
export function pursuitOf(id: string, roles: (id: string) => Role[] = rolesOf, unit: number = BASE_UNIT, plus = 0): number {
  const value = Math.max(scaled(BASE_PURSUIT * monsterPower(id), unit), roleOf(id, 'atk', roles, unit));
  return Math.round(value * powerUpMultiplier(plus));
}

/**
 * パーティの つよさ。ロールは たし算。partnerType を わたすと 3すくみ（ぞくせい）も はたらく。
 * unit は しまの「つよさの たんい」（わたさない時は 5のしまの 数字）。
 */
export function teamStats(
  party: readonly string[],
  partnerStage: boolean | 1 | 2 | 3 = false,
  roles: (id: string) => Role[] = rolesOf,
  partnerType?: MonType,
  unit: number = BASE_UNIT,
  equipment?: Equipment,
  plus: PlusLevels = {},
): TeamStats {
  const evolved = partnerStage === true || partnerStage === 2;
  const awakened = partnerStage === 3;
  const members = party.slice(0, PARTY_SIZE);
  const mythBoost = members.some(isMythId);
  const sum = (kind: RoleKind) => members.reduce((n, id) => n + roleOf(id, kind, roles, unit, plus[id]), 0);
  const stats: TeamStats = {
    maxHp: scaled(awakened ? 150 : evolved ? EVOLVED_HP : BASE_HP, unit) + sum('hp'),
    pursuits: members.map((id) => Math.round(pursuitOf(id, roles, unit, plus[id]) * (mythBoost && !isMythId(id) ? 1.5 : 1))),
    defense: sum('def'),
    specialHits: (awakened ? 5 : evolved ? EVOLVED_SPECIAL_HITS : BASE_SPECIAL_HITS) + sum('sp'),
  };
  if (equipment) {
    const gear = equipmentEffects(equipment, unit);
    stats.gear = gear;
    stats.defense += gear.defense ?? 0;
    if (gear.hpBoost) stats.maxHp = Math.ceil(stats.maxHp * 1.2);
  }
  if (unit !== BASE_UNIT) stats.unit = unit;
  return partnerType ? { ...stats, partnerType, allyTypes: members.map((id) => typeOf(id)), allyIds: members.slice() } : stats;
}

export function teamPower(team: TeamStats) {
  const hp = team.maxHp;
  const attack = team.pursuits.reduce((sum, hit) => sum + hit, 0) + (team.gear?.pursuit ?? 0);
  const defense = team.defense;
  return { hp, attack, defense, total: hp + 4 * attack + 6 * defense };
}

export type TeamPower = ReturnType<typeof teamPower>;

/** モヤモヤだまで うける ダメージ（てきの こうげき − ぼうぎょ、さいてい 5。ほかの しまは たんい ぶん）。 */
export function damageTaken(attack: number, defense: number, unit: number = BASE_UNIT, wallRawAttack?: number): number {
  if (attack <= 0) return 0;
  const minimum = scaled(MIN_ENEMY_DAMAGE, unit);
  const floor = wallRawAttack === undefined ? Math.min(minimum, attack) : Math.max(minimum, Math.round(wallRawAttack * 0.35));
  return Math.max(floor, attack - defense);
}

/** 「パーティの ちから」メーター 4本（なかま画面）。 */
export interface PowerMeter {
  kind: RoleKind;
  /** メーターに出す みじかい数字（+15 / 140 / −10 / ×4） */
  text: string;
  /** 0〜1 */
  ratio: number;
}

/** メーターが まんたんに なる数字（いちばん強い編成より すこし上）。 */
export const POWER_MAX: Record<RoleKind, number> = { atk: 60, hp: 300, def: 40, sp: 12 };

export function powerMeters(team: TeamStats): PowerMeter[] {
  const pursuit = team.pursuits.reduce((n, v) => n + v, 0) + (team.gear?.pursuit ?? 0);
  const unit = team.unit ?? BASE_UNIT;
  // ヒット数の ほかは しまの たんいで 大きさが かわるので、メーターの まんたんも 合わせる
  const max = (kind: RoleKind) => (kind === 'sp' ? POWER_MAX[kind] : scaled(POWER_MAX[kind], unit));
  const ratio = (v: number, kind: RoleKind) => Math.max(0, Math.min(1, v / max(kind)));
  return [
    { kind: 'atk', text: `+${pursuit}${team.gear?.quickPursuit ? ` ⚡+${team.gear.quickPursuit}` : ''}`, ratio: ratio(pursuit, 'atk') },
    { kind: 'hp', text: `${team.maxHp}`, ratio: ratio(team.maxHp, 'hp') },
    { kind: 'def', text: `−${team.defense}${team.gear?.openBarrier ? ' ◐' : ''}`, ratio: ratio(team.defense, 'def') },
    { kind: 'sp', text: `×${team.specialHits}`, ratio: ratio(team.specialHits, 'sp') },
  ];
}

/** その ロールを もつ なかま（演出で だれが 前に出るか）。強い順。 */
export function roleOwners(party: readonly string[], kind: RoleKind, roles: (id: string) => Role[] = rolesOf, unit = BASE_UNIT, plus: PlusLevels = {}): string[] {
  const value = (id: string) => roleOf(id, kind, roles, unit, plus[id]);
  return party.filter((id) => value(id) > 0).sort((x, y) => value(y) - value(x));
}

/** なかまの つよさ（ロールの レベル合計）。★1=1 / ★2=2 / ★3=4 / ぬし=4 / ★4 でんせつ=7。 */
export function rolePower(id: string, roles: (id: string) => Role[] = rolesOf, plus = 0): number {
  return roles(id).reduce((n, r) => n + r.level, 0) * powerUpMultiplier(plus);
}

/* ───── 編成 ───── */

const owned = (collection: Collection, id: string) => (collection[id]?.count ?? 0) > 0;

/** セーブから読んだ パーティを きれいにする（もっていない子・知らない id・重複を 外し、2体まで）。 */
export function normalizeParty(party: unknown, collection: Collection, pool: readonly string[]): Party {
  if (!Array.isArray(party)) return [];
  const out: Party = [];
  for (const id of party) {
    if (typeof id !== 'string' || !pool.includes(id) || !owned(collection, id) || out.includes(id)) continue;
    if (isMythId(id) && out.some(isMythId)) continue;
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

export function canPlaceMember(party: readonly string[], id: string, slot = party.length): boolean {
  return !isMythId(id) || party.every((member, i) => i === slot || member === id || !isMythId(member));
}

/**
 * なかまに くわえる。あいていれば 後ろに ならぶ。
 * もう いる子・あきが ない時は、そのまま返す（あきが ない時は swapIn で こうたい）。
 */
export function joinParty(party: readonly string[], id: string): Party {
  if (isInParty(party, id) || !hasRoom(party) || !canPlaceMember(party, id)) return party.slice();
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
  if (canPlaceMember(out, id, slot)) out[slot] = id;
  return out;
}

export function leaveParty(party: readonly string[], id: string): Party {
  return party.filter((p) => p !== id);
}

/** おすすめ編成の ぞくせいの 見かた。 */
export interface RecommendOptions {
  /** あいぼうの ぞくせい。わたすと 3すくみ（ほのお・みず・くさ）が かぶらない子を えらびやすくなる */
  partnerType?: MonType;
  typeOf?: (id: string) => MonType;
}

/**
 * おすすめ編成: もっている子から つよい順（ロールの レベル合計）に2体。
 * 同じ つよさなら、まだ パーティに いない 3すくみの ぞくせいの子（ガードできる あいてが ふえる）
 * → 1体目と ちがう ロールの子 → キズナが高い子 → ずかん順。
 * ぞくせいは「同じ つよさの中」でだけ 見る（★が 高い子が いつも 先）。
 */
export function recommendParty(
  collection: Collection,
  pool: readonly string[],
  power: (id: string) => number = rolePower,
  roles: (id: string) => Role[] = rolesOf,
  opts: RecommendOptions = {},
): Party {
  const types = opts.typeOf ?? typeOf;
  const mine = pool.filter((id) => owned(collection, id));
  // まだ いない 3すくみの ぞくせいを もつ子か
  const covers = (id: string, have: readonly MonType[]) => (opts.partnerType !== undefined && TRIANGLE.includes(types(id)) && !have.includes(types(id)) ? 1 : 0);
  const rankWith = (have: readonly MonType[]) => (id: string) => power(id) * 1000 + covers(id, have) * 100 + (collection[id]?.kizuna ?? 0);
  const sortBy = (ids: readonly string[], rank: (id: string) => number) => ids.slice().sort((x, y) => rank(y) - rank(x) || pool.indexOf(x) - pool.indexOf(y));
  const team: MonType[] = opts.partnerType !== undefined ? [opts.partnerType] : [];
  const first = sortBy(mine, rankWith(team))[0];
  if (!first) return [];
  const mainKind = roles(first)[0]?.kind;
  const rank2 = rankWith([...team, types(first)]);
  const rest = sortBy(mine.filter((id) => id !== first && canPlaceMember([first], id)), rank2);
  const top = rest[0];
  if (!top) return [first];
  // 同じ つよさ（と 同じ ぞくせいの 見かた）の中に ちがう ロールの子が いれば、そちらを えらぶ
  const tier = (id: string) => Math.floor(rank2(id) / 100);
  const second = rest.find((id) => tier(id) === tier(top) && roles(id)[0]?.kind !== mainKind) ?? top;
  return [first, second];
}

/* ───── てきの抽選 ───── */

/** てきの 出やすさ（★が高いほど めずらしい）。 */
export const ENEMY_WEIGHT: Record<WildRarity, number> = { 1: 6, 2: 3, 3: 1 };
/** レアな子が 出やすい ならび（おおモヤの マス・ダンジョンの なかまデー）。 */
export const RARE_ENEMY_WEIGHT: Record<WildRarity, number> = { 1: 4, 2: 4, 3: 2 };

const weightOf = (r: Rarity, weights: Record<WildRarity, number>) => weights[r >= 3 ? 3 : (r as WildRarity)];

/** party に わたした子を のぞく（いまは パーティの子も てきに 出るので、ふつうは 空を わたす）。 */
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
  weights: Record<WildRarity, number> = ENEMY_WEIGHT,
): string[] {
  const rest = enemyPool(pool, party);
  const out: string[] = [];
  while (out.length < count && rest.length > 0) {
    const id = weightedPick(
      rng,
      rest,
      rest.map((r) => weightOf(rarity(r), weights)),
    );
    out.push(id);
    rest.splice(rest.indexOf(id), 1);
  }
  return out;
}

/**
 * ぼうけん1回ぶんの てきの ならび（count ひき）。
 * モヤを はらすたびに 次の子が 出るので、多めに ならべておく。
 * ひとまわり するまで かぶらず、ふたまわり目も 同じ子が つづけては 出ない。
 */
export function pickLineup(
  rng: Rng,
  pool: readonly string[],
  party: readonly string[],
  count: number,
  rarity: (id: string) => Rarity = rarityOf,
  weights: Record<WildRarity, number> = ENEMY_WEIGHT,
): string[] {
  const out: string[] = [];
  const size = enemyPool(pool, party).length;
  if (size === 0) return out;
  while (out.length < count) {
    let round = pickEnemies(rng, pool, party, size, rarity, weights);
    // ひとまわり目の さいごと、次の さいしょが 同じに ならないように する
    if (out.length > 0 && round.length > 1 && round[0] === out[out.length - 1]) round = [...round.slice(1), round[0]];
    out.push(...round);
  }
  return out.slice(0, count);
}

/**
 * ぼうけん1回ぶんの てきの ならび。
 * パーティにいる子も てきに 出る（モヤを はらして なかまに すれば、がったいの そざいに なる）。
 * はじめての ぼうけんは ★1 の子だけ。weights で レアな子の 出やすさを かえられる（おおモヤの マス・なかまデー）。
 */
export function adventureLineup(
  rng: Rng,
  pool: readonly string[],
  firstEver: boolean,
  count: number,
  rarity: (id: string) => Rarity = rarityOf,
  weights: Record<WildRarity, number> = ENEMY_WEIGHT,
): string[] {
  const from = firstEver ? pool.filter((id) => rarity(id) === 1) : pool;
  return pickLineup(rng, from, [], count, rarity, weights);
}

export const CHEERS = ['だいじょうぶ！', 'いっしょに かぞえよ！', 'つぎは いけるよ！'] as const;
