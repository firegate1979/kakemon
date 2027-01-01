import { getOpLevel, tagZpd, type Zpd } from './zpd';
import { isOmiyage, makeOmiyageQuestions, makeRemainderQuestions } from './advanced';
import { dungeonRank, minionStars, type EncounterRank, type EnemyStars } from './enemyStars';
import { arithmeticBlend, type MathMix } from './curriculum';
import { divisionQuestion, makeDivisionQuestions, type DivisionSource } from './division';
import { markPrey, type MissedFact } from './battleBonuses';
import { makeSansu, sansuLevel, type SansuMode, type SansuProgress } from './sansu';
import { initialMastery, masteredCount, isUnseenMastered } from './mastery';
import { BRIDGE_KINDS, makeStructureBridge } from './structureBridge';
import { makeQuestion } from './questions';
import { shuffle, type Rng } from './rng';
import { STAGE_ORDER } from '../data/stages';
import type { MonType, Rarity } from '../data/monsters';
import { BASE_UNIT, hpUnitOf, islandPower, unitOf } from './scale';
import { DAN, isMultiplication, MULTIPLIERS, type MasteryMap, type Question, type QuestionLevel, type QuestionOp, type QuestionResult } from './types';

/** ぼうけん1回の問題数（かならず 12問 出る）。 */
export const SESSION_LENGTH = 12;
export const ADVENTURE_CHOICES = 3;
export const BOSS_CHOICES = 4;

/** てきの つよさ（保護者メニュー）: やさしい / ふつう / やりごたえ。 */
export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

/** てき1体ぶん。モヤ（HP）を はらしたら 次の てきが 出る。 */
export interface EnemyPlan {
  stars?: EnemyStars;
  /** モヤの量（HP） */
  hp: number;
  /** モヤモヤだまの つよさ */
  attack: number;
  /** だれか（ドロップで なかまに なる子）。わたさない時は ドロップなし */
  id?: string;
  /** ぞくせい（3すくみ）。わたさない時は ふつう */
  type?: MonType;
  /** レア度（ドロップの 確率） */
  rarity?: 1 | 2 | 3;
  /** ドロップの 乱数（0以上1未満・はじめに ふっておく）。小さいほど なかまに なりやすい */
  dropRoll?: number;
  /** はらした時の メダル（マスの つよさで ふえる）。わたさない時は いつもの +1 */
  defeatBonus?: number;
  /** つよさの レベル（ぼうけんマップの マス 1〜6・ダンジョンの ちか○かい）。わたさない時は 1 */
  level?: number;
  /** おおモヤに つつまれている（ぼうけんマップの 3つめ・6つめの マス） */
  big?: boolean;
  /** おとも（2体目以降の 敵）か */
  minion?: boolean;
  /** この敵 独自の 攻撃カウント（わたさない時は BattlePlan.attackEvery） */
  attackEvery?: number;
  /** このウェーブで 同時に出てくる おとも */
  minions?: EnemyPlan[];
}

/**
 * てきの つよさの だんかい（ぼうけんマップの マス・ダンジョンの ふかさ）。
 * かわるのは モヤ（HP）・モヤモヤだまの つよさ・はらした時の メダル だけ。
 * 出題・問題数・おぼえ度の 判定には いっさい さわらない。
 */
export interface EnemyTier {
  /** 1〜6（1 = いままでと 同じ つよさ） */
  level: number;
  /** モヤ（HP）の ばいりつ */
  hpMul: number;
  /** モヤモヤだまの ばいりつ */
  attackMul: number;
  /** はらした時の メダル */
  defeatBonus: number;
  /** おおモヤ（中ボスの ような マス） */
  big: boolean;
}

/** いままでと 同じ つよさ（マス 1）。 */
export const BASE_TIER: EnemyTier = { level: 1, hpMul: 1, attackMul: 1, defeatBonus: 1, big: false };

const round5 = (v: number) => Math.max(5, Math.round(v / 5) * 5);

/** だんかいを かけた つよさ（5のしまの 数字・5きざみ）。レベル 1 は そのまま。 */
export function applyTier(e: EnemyPlan, tier: EnemyTier): EnemyPlan {
  if (tier.hpMul === 1 && tier.attackMul === 1) return { ...e };
  return { ...e, hp: round5(e.hp * tier.hpMul), attack: round5(e.attack * tier.attackMul) };
}

/**
 * バトル1回ぶんの よてい。
 * てったいするまで、この ならびで 出題する（ぼうけん12問・ぬしは9問ずつ）。
 */
export interface BattlePlan {
  firstAdventure?: boolean;
  dan?: number;
  difficulty?: Difficulty;
  /** かべバトル（おおモヤ③⑥・ぬし）の ルール。わたさない時は いつもの バトル */
  wall?: WallRules;
  defenseCap?: boolean;
  questions: Question[];
  deepQuestions?: Readonly<Partial<Record<number, Question>>>;
  /** 出てくる順。たりなくならないよう 問題数ぶん ある（1問で 1体 はらしても 足りる） */
  enemies: EnemyPlan[];
  /** てきが こうげきしてくる間かく（ぼうけん 3問ごと / ぬし 2問ごと） */
  attackEvery: number;
  /** ドロップの 確率の ばいりつ（わたさない時は 1） */
  dropMul?: number;
  /** いっぱつ せいかいで たまる ひっさつゲージ（わたさない時は 1） */
  gaugeGain?: number;
  /** はじめから たまっている ひっさつゲージ（わたさない時は 0） */
  gaugeStart?: number;
  nushiCheer?: "hp" | "limit";
}

/**
 * かべバトルの ルール（おおモヤ③⑥・ぬし）。
 *
 * ■ おおモヤ③⑥（9問しょうぶ）
 * - 9問目までに モヤを 0 に できたら かち（さいごの 問題で かってに はれない）。
 * - ふっかつの時は げんきを はんぶんに もどし、てきの モヤも すこし もどる。
 *
 * ■ ぬし（9問 × 2しゅう）
 * - 2しゅうで ×1〜×9 を 2回ずつ。18問で たおせなければ てったい。
 * - ぬしの モヤを 0 に できたら かち（1しゅうめの とちゅうで 0 に したら「ふらふら」。9問目の フィニッシュで おわる）。
 * - ふっかつと てったいの 回数の ルールは ほかの バトルと 同じ。
 *
 * ■ thrill（保護者メニューで ON/OFF）: かんがえこむと てきが ちからを ためる。
 */
export interface WallRules {
  /** げんきが 0 に なった時に もどる モヤ（さいだいの モヤに たいする わりあい）。nushi では つかわない */
  regen: number;
  /** スリル（じかん＆まちがい）が はたらくか */
  thrill: boolean;
  /** ぬしバトル: 2しゅうめで ほんきに なる。 */
  nushi?: boolean;
  /**
   * ぬしバトル: 1しゅう（9問）ごとに ぬしが おこって、モヤモヤだまが これだけ つよく なる（しまの たんいの 数字）。
   * ながびくほど きびしく なるので、まもる だけでは かてない（はやく・せいかくに こたえると ゆうり）。
   */
  rage?: number;
}

/** やせいの つよさ: ★1 やせい / ★2 レア / ★3 でんせつ。 */
export const ENEMY_STATS: Record<1 | 2 | 3, EnemyPlan> = {
  1: { hp: 80, attack: 10 },
  2: { hp: 100, attack: 20 },
  3: { hp: 120, attack: 30 },
};
/** ぬし ゴッチ。HP0 で「ふらふら」になり こうげきを やめる（さいごの問題で フィニッシュ）。 */
export const BOSS_STATS: EnemyPlan = { hp: 300, attack: 20 };
export const ADVENTURE_ATTACK_EVERY = 3;
export const BOSS_ATTACK_EVERY = 2;

/**
 * はじめての ぼうけん専用の モヤ（5×1 から じゅんばんに 出る 9問に 合わせてある）。
 * - 1体目 30 = 5+10+15: 3問目で はれる（さいしょの モヤモヤだまは とんでこない）
 * - 2体目 100: 6問目で はじめて こうげきを うけ、7問目で はれる
 * - 3体目 85 = 40+45: 9問目で はれる
 */
export const FIRST_ADVENTURE_HP: readonly number[] = [30, 100, 85];

/**
 * ふつうの マス・ダンジョンの てきの つよさ（5きざみ）。
 * 「やさしい」: モヤは 7わり・モヤモヤだまは はんぶん。「やりごたえ」: モヤ 1.15ばい・モヤモヤだま 1.25ばい。
 */
export function scaleEnemy(e: EnemyPlan, difficulty: Difficulty): EnemyPlan {
  if (difficulty === 'easy') return { ...e, hp: round5(e.hp * 0.7), attack: round5(e.attack / 2) };
  if (difficulty === 'hard') return { ...e, hp: round5(e.hp * 1.15), attack: round5(e.attack * 1.25) };
  return { ...e };
}

export function isFirstEver(mastery: MasteryMap): boolean {
  return MULTIPLIERS.every((b) => (mastery[b]?.seen ?? 0) === 0);
}

/** にがて順（おぼえ度が低い → まちがいが多い）にならべる。同点は乱数で。 */
export function byWeakness(mastery: MasteryMap, rng: Rng): number[] {
  return shuffle(rng, MULTIPLIERS).sort((x, y) => {
    const fx = mastery[x];
    const fy = mastery[y];
    const lv = (fx?.level ?? 0) - (fy?.level ?? 0);
    if (lv !== 0) return lv;
    return Number(isUnseenMastered(fy)) - Number(isUnseenMastered(fx)) || (fy?.wrong ?? 0) - (fx?.wrong ?? 0);
  });
}

function hasAdjacentDuplicate(order: readonly number[]): boolean {
  for (let i = 1; i < order.length; i++) if (order[i] === order[i - 1]) return true;
  return false;
}

/**
 * 1セッション12問の出題順（かける数の列）を決める。
 *
 * - 9問は全部1回ずつ出る。のこり3問は にがてな問題のおかわり。
 * - はじめてのセッション: 5×1 から じゅんばん → 最後に おさらい3問。
 * - 2回目から: ばらばら。最初と最後は とくいな問題（気持ちよく始まり、気持ちよく終わる）。
 * - 同じ問題が2回つづくことはない。
 */
export function buildOrder(mastery: MasteryMap, rng: Rng): number[] {
  if (isFirstEver(mastery)) {
    for (;;) {
      const review = shuffle(rng, MULTIPLIERS).slice(0, SESSION_LENGTH - MULTIPLIERS.length);
      const order = [...MULTIPLIERS, ...review];
      if (!hasAdjacentDuplicate(order)) return order;
    }
  }

  const weak = byWeakness(mastery, rng);
  const extras = weak.slice(0, SESSION_LENGTH - MULTIPLIERS.length);
  const strong = weak.slice().reverse();
  const first = strong[0];
  const last = strong[1];

  const middle: number[] = [...MULTIPLIERS.filter((b) => b !== first && b !== last), ...extras];
  let order: number[] = [];
  for (let tries = 0; tries < 200; tries++) {
    order = [first, ...shuffle(rng, middle), last];
    if (!hasAdjacentDuplicate(order)) return order;
  }
  // まず起きないが、念のため: となり合う重複を後ろの要素と入れかえて直す
  for (let i = 1; i < order.length - 1; i++) {
    if (order[i] !== order[i - 1]) continue;
    for (let j = 1; j < order.length - 1; j++) {
      if (j === i) continue;
      const a = order[i];
      const b = order[j];
      const okAtI = b !== order[i - 1] && b !== order[i + 1];
      const okAtJ = a !== order[j - 1] && a !== order[j + 1];
      if (okAtI && okAtJ && Math.abs(i - j) > 1) {
        order[i] = b;
        order[j] = a;
        break;
      }
    }
  }
  return order;
}

/** 出てくる てき 1体ぶんの 正体（ドロップ・3すくみ用）。 */
export interface EnemyInfo {
  id: string;
  type?: MonType;
  /** レア度（★4 でんせつは てきに 出ないが、わたされたら ★3 として あつかう） */
  rarity?: Rarity;
}

const wildRarity = (r: Rarity | undefined): 1 | 2 | 3 => (r === undefined ? 1 : r >= 3 ? 3 : (r as 1 | 2));

export interface PlanOptions {
  zpd?: Zpd;
  bridgeRound?: number;
  encounter?: EncounterRank;
  sansu?: { mode: SansuMode; progress: SansuProgress; fixed?: QuestionLevel | null; mix?: MathMix };
  care?: ReviewSource & { setbacks?: readonly number[]; sos?: boolean };
  guest?: { dan: number; id: string };
  division?: DivisionSource;
  advanced?: { d3?: MasteryMap; m3?: MasteryMap; m3Full?: boolean };
  firstAdventure?: boolean;
  arithmeticVenue?: 'dungeon' | 'calculation';
  prey?: { history: readonly MissedFact[]; limit: number };
  /** 出てくる てきの レア度（順番どおり）。たりない分は ★1 */
  rarities?: readonly Rarity[];
  difficulty?: Difficulty;
  /** しまの だん（わたさない時は 5のだん）。問題の 作りかた・問題数は どの だんでも 同じ */
  dan?: number;
  /** 出てくる てきの 正体（順番どおり）。わたすと ドロップと 3すくみが はたらく。出題には 関係しない */
  enemyInfo?: readonly EnemyInfo[];
  /**
   * おさらい（ぼうけん だけ）: まえの しまの だんと その おぼえ度。
   * わたすと 12問 ＝ この だんの 9問 ＋ まえの しまの おさらい 3問（にがてな おかわりの かわり）。
   */
  review?: ReviewSource;
  /**
   * てきの つよさの だんかい（ぼうけん だけ）。1つ わたすと ぜんぶの てきが その つよさ（ぼうけんマップの マス）。
   * ならびを わたすと 出てくる順に つよく なる（ダンジョン。たりない分は さいごの だんかい）。わたさない時は いままでと 同じ。
   */
  tier?: EnemyTier | readonly EnemyTier[];
  /**
   * ミックス出題（ダンジョンの おさらいデー）: ひらいた しまの だんと おぼえ度。2つ以上 わたすと 12問を その中から 出す。
   * てきの つよさは 問題の だんの 平均に 合わせる（mixScaleDan）。
   */
  mix?: readonly ReviewSource[];
  /** ドロップの 確率の ばいりつ（ダンジョンの なかまデー）。わたさない時は 1 */
  dropMul?: number;
  /** ひっさつゲージ: いっぱつ せいかいで たまる ★の 数（ダンジョンの ひっさつデーは 2）。わたさない時は 1 */
  gaugeGain?: number;
  /** ひっさつゲージ: はじめから たまっている ★の 数（ひっさつデーは まんたん）。わたさない時は 0 */
  gaugeStart?: number;
  /** この かい（1はじまり）から 2〜3体 同時出現にする（きほんは なし＝いつも 1体） */
  multiFloorFrom?: number;
  /** おともに えらぶ モンスターの 候補（わたさない時は enemyInfo を つかう） */
  minionPool?: readonly EnemyInfo[];
}

/** おさらいの もと（まえの しまの だんと、その おぼえ度）。 */
export interface ReviewSource {
  dan: number;
  mastery: MasteryMap;
}

/** おさらいの 問題数（12問の うち）。 */
export const REVIEW_COUNT = SESSION_LENGTH - MULTIPLIERS.length;

/**
 * モヤ（てきの HP）の たんい。こたえの 数（だん×○）で へるので だんに 合わせる。
 * 1のしまだけは なかまの ついげき（たんい 2）のぶん すこし 多め（1.4）にして、すぐ はれすぎないように する
 * （5のしまと 同じ「2問で 1体・ぬしは 8問目ごろ ふらふら」の 手ごたえに なる 大きさ）。
 */
export { hpUnitOf } from './scale';

/**
 * だんに 合わせた つよさ。もとの 数字は ぜんぶ「5 × ○」なので「たんい × ○」に なおす（5のだんは そのまま）。
 * モヤは だん、モヤモヤだまは しまの たんい（scale.ts・1のしまは 2）。
 */
export function scaleForDan(e: EnemyPlan, dan: number): EnemyPlan {
  if (dan === DAN) return { ...e };
  return {
    ...e,
    hp: Math.max(1, Math.round((e.hp / BASE_UNIT) * hpUnitOf(dan))),
    attack: Math.max(1, Math.round((e.attack / BASE_UNIT) * unitOf(dan))),
  };
}

export function scaleEnemyForIsland(enemy: EnemyPlan, dan: number): EnemyPlan {
  const power = islandPower(dan);
  if (power === 1) return enemy;
  return {
    ...enemy,
    hp: Math.round(enemy.hp * power),
    attack: Math.round(enemy.attack * power),
    ...(enemy.minions ? { minions: enemy.minions.map((minion) => scaleEnemyForIsland(minion, dan)) } : {}),
  };
}

/** 出題 1問ぶん（どの だんの 何ばんか）。 */
export interface Slot {
  op?: QuestionOp;
  dan: number;
  b: number;
}

/** ミックス出題で 1つの だんから かならず 出す 問題数（その だんの にがてな 問題から）。 */
export const MIX_MIN_PER_DAN = 2;

/**
 * ミックス出題の 12問（ひらいた しまの だんから まぜて 出す。同じ 問題は 2回 出ない）。
 * - どの だんからも 2問ずつ（だんが 7つ以上の時は 入るだけ）。のこりは ぜんぶの 中で にがてな 問題から。
 * - さいしょと さいごは えらんだ 中で とくいな 問題（気持ちよく 始まり、気持ちよく 終わる）。
 * - だんが 1つだけの時は いつもの 12問（buildOrder）と 同じ。
 */
export function buildMixOrder(sources: readonly ReviewSource[], rng: Rng): Slot[] {
  if (sources.length === 0) throw new Error('buildMixOrder: no sources');
  if (sources.length === 1) return buildOrder(sources[0].mastery, rng).map((b) => ({ dan: sources[0].dan, b }));
  const key = (s: Slot) => `${s.dan}x${s.b}`;
  const fact = (s: Slot) => sources.find((x) => x.dan === s.dan)?.mastery[s.b];
  // にがて順（おぼえ度が 低い → まちがいが 多い。同点は 乱数）
  const weakFirst = (list: Slot[]) =>
    shuffle(rng, list).sort((x, y) => {
      const lv = (fact(x)?.level ?? 0) - (fact(y)?.level ?? 0);
      return lv !== 0 ? lv : (fact(y)?.wrong ?? 0) - (fact(x)?.wrong ?? 0);
    });
  const picked: Slot[] = [];
  const has = new Set<string>();
  const take = (s: Slot) => {
    if (picked.length >= SESSION_LENGTH || has.has(key(s))) return;
    has.add(key(s));
    picked.push(s);
  };
  const perDan = Math.min(MIX_MIN_PER_DAN, Math.floor(SESSION_LENGTH / sources.length));
  for (const src of sources) {
    weakFirst(MULTIPLIERS.map((b) => ({ dan: src.dan, b })))
      .slice(0, perDan)
      .forEach(take);
  }
  weakFirst(sources.flatMap((src) => MULTIPLIERS.map((b) => ({ dan: src.dan, b })))).forEach(take);
  const strong = weakFirst(picked).reverse();
  const first = strong[0];
  const last = strong[1];
  const middle = shuffle(rng, picked.filter((s) => s !== first && s !== last));
  return [first, ...middle, last];
}

/** ミックス出題の「つよさの だん」: 出る 問題の HP単位の 平均に いちばん近い しま。てきの モヤと 小さな数字を これに 合わせる。 */
export function mixScaleDan(slots: readonly Slot[], fallbackDan = DAN): number {
  const multiplication = slots.filter((slot) => isMultiplication(slot.op));
  if (multiplication.length === 0) return fallbackDan;
  const average = multiplication.reduce((sum, slot) => sum + hpUnitOf(slot.dan), 0) / multiplication.length;
  return STAGE_ORDER.reduce((closest, dan) =>
    Math.abs(hpUnitOf(dan) - average) < Math.abs(hpUnitOf(closest) - average) ? dan : closest,
  );
}

/** この よていの「つよさの だん」（ミックス出題は 平均の だん・それ以外は しまの だん）。パーティの 数字も これに 合わせる。 */
export function planScaleDan(questions: readonly Question[], dan: number, mixed: boolean): number {
  return mixed ? mixScaleDan(questions.map((q) => ({ dan: q.a, b: q.b, op: q.op })), dan) : dan;
}

/**
 * おさらい入りの 12問の ならび（この だんの 9問は 1回ずつ・まえの しまから 3問）。
 * - はじめての しま: だん×1 から じゅんばん → さいごに おさらい 3問。
 * - 2回目から: さいしょと さいごは この だんの とくいな問題。おさらいは あいだに はなして 入れる。
 * - おさらいは まえの しまの にがてな 問題から（同点は 乱数）。
 */
export function buildReviewOrder(mastery: MasteryMap, review: ReviewSource, dan: number, rng: Rng): Slot[] {
  const extras: Slot[] = byWeakness(review.mastery, rng)
    .slice(0, REVIEW_COUNT)
    .map((b) => ({ dan: review.dan, b }));
  if (isFirstEver(mastery)) return [...MULTIPLIERS.map((b) => ({ dan, b })), ...shuffle(rng, extras)];

  const strong = byWeakness(mastery, rng).reverse();
  const first = strong[0];
  const last = strong[1];
  const middle: Slot[] = shuffle(rng, MULTIPLIERS.filter((b) => b !== first && b !== last)).map((b) => ({ dan, b }));
  // おさらいを 入れる すきま（0 = さいしょの問題の すぐ あと … middle.length = さいごの問題の すぐ まえ）
  const gaps = shuffle(
    rng,
    Array.from({ length: middle.length + 1 }, (_, i) => i),
  )
    .slice(0, extras.length)
    .sort((x, y) => x - y);
  const queue = shuffle(rng, extras);
  const inner: Slot[] = [];
  for (let i = 0; i <= middle.length; i++) {
    if (gaps.includes(i)) inner.push(queue[gaps.indexOf(i)]);
    if (i < middle.length) inner.push(middle[i]);
  }
  return [{ dan, b: first }, ...inner, { dan, b: last }];
}

/** バトルの 結果を だんごとに わける（おさらいの 問題は まえの しまの おぼえ度に 入る）。 */
export function resultsByDan(questions: readonly Question[], results: readonly QuestionResult[], fallbackDan: number, repeat = false): Map<number, QuestionResult[]> {
  const out = new Map<number, QuestionResult[]>();
  results.forEach((r, i) => {
    // 問題が わからない 結果は いまの しまの もの（1つも すてない）
    const question = questions[repeat ? i % questions.length : i];
    if (question?.guest || question?.bridge || !isMultiplication(r.op) || !isMultiplication(question?.op) || (question && isOmiyage(question))) return;
    const dan = question?.a ?? fallbackDan;
    const list = out.get(dan);
    if (list) list.push(r);
    else out.set(dan, [r]);
  });
  return out;
}

/**
 * ぼうけん: 12問を とおしで 出す。モヤを はらしたら 次の てき。
 * 強い パーティほど 同じ 12問で 多くの てきを はらせる（問題数は へらない）。
 */
export function buildAdventure(mastery: MasteryMap, rng: Rng, opts: PlanOptions = {}): BattlePlan {
  const difficulty = opts.difficulty ?? 'normal';
  const dan = opts.dan ?? DAN;
  // ミックス出題（だんが 2つ以上）: はじめての ぼうけん用の モヤは つかわない
  const mixed = (opts.mix?.length ?? 0) > 1;
  const first = !opts.arithmeticVenue && !mixed && (opts.firstAdventure ?? isFirstEver(mastery));
  // おさらいなし（さいしょの しま）は いままでと まったく 同じ 出題。おさらいの 選択肢は その問題の だんから 作る
  const care = first ? undefined : opts.care;
  const review = care && !care.sos && care.dan !== dan ? care : opts.review;
  const slots: Slot[] = mixed
    ? buildMixOrder(opts.mix ?? [], rng)
    : !first && review && !care?.sos
      ? buildReviewOrder(mastery, review, dan, rng)
      : buildOrder(first ? initialMastery() : mastery, rng).map((b) => ({ dan, b }));
  const questions = slots.map((slot) => makeQuestion(slot.b, ADVENTURE_CHOICES, rng, slot.dan));
  const reservedCare = new Set<number>();
  let pairedDivision = false;
  if (care) {
    const inner = slots.map((slot, i) => ({ ...slot, i })).slice(1, -1);
    const repeated = inner.filter((slot) => slots.filter((q) => q.dan === slot.dan && q.b === slot.b).length > 1);
    const eligible = opts.division?.dans.includes(care.dan) === true;
    const weak = byWeakness(care.mastery, rng).sort((a, b) =>
      Number(care.setbacks?.includes(b)) - Number(care.setbacks?.includes(a)));
    if (care.sos && eligible) {
      // SOS revisits all nine products and three inverses from the same island.
      const inverses = weak.slice(0, 3).map((b) => divisionQuestion(care.dan, b, rng));
      const products = shuffle(rng, MULTIPLIERS).map((b) => makeQuestion(b, ADVENTURE_CHOICES, rng, care.dan));
      questions.splice(0, SESSION_LENGTH, ...products.slice(0, 3), inverses[0], ...products.slice(3, 6), inverses[1],
        ...products.slice(6, 8), inverses[2], products[8]);
      [3, 7, 10].forEach((i) => reservedCare.add(i));
    } else {
      const home = inner.filter((slot) => slot.dan === care.dan);
      const candidates = [...home, ...repeated, ...inner];
      const product = home.find((slot) => slot.b === weak[0]) ?? candidates[0];
      const inverse = eligible ? candidates.find((slot) => slot.i !== product.i) : undefined;
      questions[product.i] = makeQuestion(weak[0], ADVENTURE_CHOICES, rng, care.dan);
      reservedCare.add(product.i);
      if (inverse) {
        questions[inverse.i] = divisionQuestion(care.dan, weak[0], rng);
        reservedCare.add(inverse.i);
        pairedDivision = true;
      }
    }
  }
  if (opts.sansu && !first && !care?.sos) {
    const { mode, progress, fixed, mix } = opts.sansu;
    const hasDivision = (opts.division?.dans.length ?? 0) > 0;
    const ops = arithmeticBlend(mode, progress, hasDivision, opts.arithmeticVenue ?? 'adventure', rng, mix);
    if (pairedDivision && ops.includes('div')) ops.splice(ops.indexOf('div'), 1);
    const level = sansuLevel(mode, progress, fixed);
    const available = slots.slice(1, -1).map((_, i) => i + 1).filter((i) => !reservedCare.has(i));
    ops.splice(available.length);
    const divisions = opts.division ? makeDivisionQuestions(opts.division, ops.filter((op) => op === 'div').length, rng, opts.zpd ? getOpLevel(opts.zpd,'div') : undefined) : [];
    // 島の未習得の九九を優先しながら、混ぜる問題をなるべく均等に置く。
    const reserved = new Set([slots[0], slots.at(-1)!].filter((slot) => slot.dan === dan).map((slot) => slot.b));
    const priority = slots.map(({ dan: slotDan, b }) =>
      slotDan === dan ? 1 + (2 - (mastery[b]?.level ?? 0)) - Math.min(0.5, (mastery[b]?.seen ?? 0) * 0.05) : 0);
    for (const i of available) {
      const { dan: slotDan, b } = slots[i];
      if (slotDan !== dan) continue;
      if (reserved.has(b)) priority[i] = 0;
      reserved.add(b);
    }
    const positions = ops.map((_, order) => {
      const desired = (order + 1) * (slots.length - 1) / (ops.length + 1);
      const score = (i: number) => Math.abs(i - desired) + (opts.arithmeticVenue ? 0 : priority[i] * slots.length);
      available.sort((a, b) => score(a) - score(b));
      return available.shift()!;
    }).sort((a, b) => a - b);
    positions.forEach((i, order) => {
      const op = ops[order];
      questions[i] = op === 'div' ? divisions.shift()! : makeSansu(rng, opts.zpd ? getOpLevel(opts.zpd,op) : level, dan, op);
    });
  }
  if (!first && !opts.arithmeticVenue && !care?.sos) {
    const d3 = opts.advanced?.d3;
    const m3 = opts.advanced?.m3;
    const divSlot = questions.findIndex((q, i) => q.op === 'div' && !reservedCare.has(i));
    const reviewSlots = questions.map((_, i) => i).filter((i) =>
      i > 0 && i < SESSION_LENGTH - 1 && !reservedCare.has(i) && slots[i].dan !== dan && isMultiplication(questions[i].op));
    if (d3 && (divSlot >= 0 || !opts.division?.dans.length || opts.sansu?.mode === 'off')) {
      const i = divSlot >= 0 ? divSlot : reviewSlots.pop() ?? SESSION_LENGTH - 2;
      if (!reservedCare.has(i)) {
        questions[i] = makeRemainderQuestions(d3, 1, rng)[0];
        reservedCare.add(i);
      }
    }
    if (m3 && dan >= 17 && reviewSlots.length > 0) {
      const i = reviewSlots.pop()!;
      questions[i] = makeOmiyageQuestions(m3, 1, rng, opts.advanced?.m3Full)[0];
      reservedCare.add(i);
    }
  }
  if (opts.prey && !first) markPrey(questions, opts.prey.history, opts.prey.limit, rng, opts.division?.dans, reservedCare);
  if (opts.guest && !first && !opts.arithmeticVenue && !care?.sos) {
    const entry = [1, 2, 5][Math.floor(rng() * 3)];
    questions[SESSION_LENGTH - 1] = { ...makeQuestion(entry, ADVENTURE_CHOICES, rng, opts.guest.dan), guest: opts.guest.id };
  }
  if (opts.bridgeRound !== undefined && !first && !mixed && !opts.arithmeticVenue && !care?.sos) {
    const limit = masteredCount(mastery) >= 6 ? 2 : 1;
    const positions = [3, 8].slice(0, limit);
    for (const [i, target] of positions.entries()) {
      const candidates = questions.flatMap((q, index) => {
        if (index === 0 || index === SESSION_LENGTH - 1 || reservedCare.has(index) || q.bridge || q.prey || q.a !== dan || q.op || isOmiyage(q)) return [];
        const repeated = questions.some((other, j) => j !== index && !other.bridge && !other.op && other.a === q.a && other.b === q.b);
        const fact = mastery[q.b];
        if (!repeated && !fact?.seen) return [];
        return [{ index, priority: repeated ? 0 : fact?.level === 2 ? 1 : 2 }];
      });
      candidates.sort((a, b) => a.priority - b.priority || Math.abs(a.index - target) - Math.abs(b.index - target));
      if (!candidates.length) break;
      const rotation = opts.bridgeRound + i;
      questions[candidates[0].index] = makeStructureBridge(BRIDGE_KINDS[rotation % BRIDGE_KINDS.length], rng,
        opts.division?.dans ?? [], Math.floor(rotation / BRIDGE_KINDS.length));
    }
  }
  // てきの モヤは こたえの 数と つりあう だんに 合わせる（ミックス出題は 平均の だん）
  const scaleDan = mixed ? mixScaleDan(slots) : dan;
  const tierAt = (i: number): EnemyTier | null => {
    if (!opts.tier) return null;
    const t = opts.tier as EnemyTier | readonly EnemyTier[];
    if (!Array.isArray(t)) return t as EnemyTier;
    const list = t as readonly EnemyTier[];
    return list.length === 0 ? null : list[Math.min(i, list.length - 1)];
  };
  const rankAt = (i: number) => opts.encounter ?? (
    opts.multiFloorFrom !== undefined ? dungeonRank(i + 1) : undefined
  );
  const pool = opts.minionPool?.length ? opts.minionPool : opts.enemyInfo ?? [];
  const rarePool = pool.filter((info) => info.rarity === 2 || info.rarity === 3);
  const leaders: (EnemyInfo | undefined)[] = [];
  for (let i = 0; i < questions.length; i++) {
    const info = opts.enemyInfo?.[i];
    const highRank = (rankAt(i)?.stars ?? 1) >= 4;
    const previous = leaders[i - 1]?.id;
    if (highRank && rarePool.length && (!info || info.rarity === 1 || info.id === previous)) {
      const candidates = rarePool.filter((candidate) => candidate.id !== previous);
      leaders.push(candidates.length ? candidates[i % candidates.length] : rarePool[0]);
    } else leaders.push(info);
  }
  const enemies = questions.map((_, i) => {
    const info = leaders[i];
    const rarity = wildRarity(info?.rarity ?? opts.rarities?.[i]);
    const tier = tierAt(i);
    // マスの つよさ → 「やさしい」の じゅんに 5のしまの 数字で かけてから、しまの たんいに なおす（どの しまでも きれいな 数字）
    const base = tier ? applyTier(ENEMY_STATS[rarity], tier) : ENEMY_STATS[rarity];
    const stars = rankAt(i)?.stars;
    const e: EnemyPlan = {
      ...scaleForDan(scaleEnemy(base, difficulty), scaleDan),
      ...(stars ? { stars } : {}),
      ...(stars && stars >= 4 ? { attackEvery: 2 } : {}),
    };
    const marked: EnemyPlan = tier ? { ...e, defeatBonus: tier.defeatBonus, level: tier.level, ...(tier.big ? { big: true } : {}) } : e;
    // はじめての ぼうけんは、とびかぞえの じゅんばんに 合わせた モヤ（つよさの せっていに よらない）
    return first && i < FIRST_ADVENTURE_HP.length ? { ...marked, hp: Math.round((FIRST_ADVENTURE_HP[i] / DAN) * (dan === 1 ? 1 : hpUnitOf(dan))) } : marked;
  });
  // ドロップの 乱数は 出題の 乱数を ぜんぶ つかった あとに ふる（出題は てきの 正体に よらず 同じ）
  const finalEnemies = enemies.map((base, i) => {
    const leader = withInfo(base, leaders[i], rng);
    const size = i + 1 < (opts.multiFloorFrom ?? 1) ? 1 : rankAt(i)?.size ?? 1;
    return splitEnemyWave(leader, size, pool, rng);
  });
  const plan: BattlePlan = {
    questions: opts.zpd ? questions.map(q=>tagZpd(q,opts.zpd!)) : questions, enemies: finalEnemies, attackEvery: ADVENTURE_ATTACK_EVERY, difficulty,
    ...(opts.sansu ? { dan } : {}),
    ...(first && opts.firstAdventure ? { firstAdventure: true } : {}),
  };
  if (opts.dropMul !== undefined && opts.dropMul !== 1) plan.dropMul = opts.dropMul;
  if (opts.gaugeGain !== undefined && opts.gaugeGain !== 1) plan.gaugeGain = opts.gaugeGain;
  if (opts.gaugeStart !== undefined && opts.gaugeStart > 0) plan.gaugeStart = opts.gaugeStart;
  return plan;
}

function splitEnemyWave(leader: EnemyPlan, size: number, pool: readonly EnemyInfo[], rng: Rng): EnemyPlan {
  if (size === 1 || leader.hp < size) return leader;
  const shares = size === 2 ? [0.28] : [0.21, 0.16];
  const remaining = pool.filter((candidate) => candidate.id !== leader.id);
  const minions = shares.map((share, index): EnemyPlan => {
    const [info] = remaining.splice(Math.floor(rng() * remaining.length), 1);
    return withInfo({
      hp: Math.max(1, Math.round(leader.hp * share)),
      attack: Math.max(1, Math.round(leader.attack * (index === 0 ? 0.4 : 0.3))),
      minion: true,
      attackEvery: 4 + index,
      ...(leader.stars ? { stars: minionStars(leader.stars) } : {}),
    }, info, rng);
  });
  return { ...leader, hp: leader.hp - minions.reduce((sum, enemy) => sum + enemy.hp, 0), minions };
}

/** てったい後の ぼうけん・ダンジョン 1回だけ、すべての モヤが 10% うすい。 */
export function buildTemple(mastery: MasteryMap, rng: Rng, opts: PlanOptions): BattlePlan {
  const d3 = opts.advanced?.d3;
  const m3 = opts.advanced?.m3 ?? {};
  const blends = new Map<number, Question>();
  if (opts.sansu && opts.sansu.mode !== 'off') {
    const level = sansuLevel(opts.sansu.mode, opts.sansu.progress, opts.sansu.fixed);
    blends.set(4, makeSansu(rng, 4, opts.dan ?? 19, 'add'));
    blends.set(9, makeSansu(rng, level === 5 ? 5 : 4, opts.dan ?? 19, 'sub'));
  }
  if (d3) blends.set(7, makeRemainderQuestions(d3, 1, rng)[0]);
  const multiplication = makeOmiyageQuestions(m3, SESSION_LENGTH - blends.size, rng, opts.advanced?.m3Full);
  const questions = Array.from({ length: SESSION_LENGTH }, (_, i) => blends.get(i) ?? multiplication.shift()!);
  if (opts.prey) markPrey(questions, opts.prey.history, opts.prey.limit, rng);
  const plan = buildAdventure(mastery, rng, { ...opts, firstAdventure: false, review: undefined,
    care: undefined, guest: undefined, sansu: undefined, advanced: undefined, prey: undefined, bridgeRound: undefined });
  return { ...plan, dan: opts.dan ?? 19, questions, defenseCap: true };
}

export function withAdventureRevenge(plan: BattlePlan): BattlePlan {
  if (plan.wall) return plan;
  const weaken = (enemy: EnemyPlan): EnemyPlan => ({
    ...enemy,
    hp: Math.max(1, Math.round(enemy.hp * 0.9)),
    ...(enemy.minions ? { minions: enemy.minions.map(weaken) } : {}),
  });
  return { ...plan, enemies: plan.enemies.map(weaken) };
}

function withInfo(e: EnemyPlan, info: EnemyInfo | undefined, rng: Rng): EnemyPlan {
  return info ? { ...e, id: info.id, type: info.type, rarity: wildRarity(info.rarity), dropRoll: rng() } : e;
}

/** ぬしバトル: だん×1〜だん×9 を1回ずつ（ばらばら）。ぬし 1体。ドロップは ない（たおすと なかまに なる）。 */
export function buildBoss(rng: Rng, opts: PlanOptions = {}): BattlePlan {
  const dan = opts.dan ?? DAN;
  const questions = shuffle(rng, MULTIPLIERS).map((b) => makeQuestion(b, BOSS_CHOICES, rng, dan));
  const boss = scaleForDan(scaleEnemy(BOSS_STATS, opts.difficulty ?? 'normal'), dan);
  const info = opts.enemyInfo?.[0];
  return { questions, enemies: [info ? { ...boss, id: info.id, type: info.type } : boss], attackEvery: BOSS_ATTACK_EVERY, difficulty: opts.difficulty ?? 'normal' };
}
