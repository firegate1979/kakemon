import { makeQuestion } from './questions';
import { shuffle, type Rng } from './rng';
import type { MonType } from '../data/monsters';
import { BASE_UNIT, unitOf } from './scale';
import { DAN, MULTIPLIERS, type MasteryMap, type Question, type QuestionResult } from './types';

/** ぼうけん1回の問題数（かならず 12問 出る）。 */
export const SESSION_LENGTH = 12;
export const ADVENTURE_CHOICES = 3;
export const BOSS_CHOICES = 4;

/** てきの つよさ（保護者メニュー）。 */
export type Difficulty = 'easy' | 'normal';

/** てき1体ぶん。モヤ（HP）を はらしたら 次の てきが 出る。 */
export interface EnemyPlan {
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
}

/**
 * バトル1回ぶんの よてい。
 * 問題は かならず ぜんぶ 出る（ぼうけん12問・ぬし9問）。てきの HP は 問題数を 変えない。
 */
export interface BattlePlan {
  questions: Question[];
  /** 出てくる順。たりなくならないよう 問題数ぶん ある（1問で 1体 はらしても 足りる） */
  enemies: EnemyPlan[];
  /** てきが こうげきしてくる間かく（ぼうけん 3問ごと / ぬし 2問ごと） */
  attackEvery: number;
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

/** 「やさしい」: モヤは 7わり（5きざみ）・モヤモヤだまは はんぶん。 */
export function scaleEnemy(e: EnemyPlan, difficulty: Difficulty): EnemyPlan {
  if (difficulty !== 'easy') return { ...e };
  return { hp: Math.max(5, Math.round((e.hp * 0.7) / 5) * 5), attack: Math.max(5, Math.round(e.attack / 2 / 5) * 5) };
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
    return (fy?.wrong ?? 0) - (fx?.wrong ?? 0);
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
  rarity?: 1 | 2 | 3;
}

export interface PlanOptions {
  /** 出てくる てきの レア度（順番どおり）。たりない分は ★1 */
  rarities?: readonly (1 | 2 | 3)[];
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
export function hpUnitOf(dan: number): number {
  return dan === 1 ? 1.4 : dan;
}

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

/** 出題 1問ぶん（どの だんの 何ばんか）。 */
interface Slot {
  dan: number;
  b: number;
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
export function resultsByDan(questions: readonly Question[], results: readonly QuestionResult[], fallbackDan: number): Map<number, QuestionResult[]> {
  const out = new Map<number, QuestionResult[]>();
  results.forEach((r, i) => {
    // 問題が わからない 結果は いまの しまの もの（1つも すてない）
    const dan = questions[i]?.a ?? fallbackDan;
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
  const first = isFirstEver(mastery);
  // おさらいなし（さいしょの しま）は いままでと まったく 同じ 出題。おさらいの 選択肢は その問題の だんから 作る
  const slots: Slot[] = opts.review ? buildReviewOrder(mastery, opts.review, dan, rng) : buildOrder(mastery, rng).map((b) => ({ dan, b }));
  const questions = slots.map((slot) => makeQuestion(slot.b, ADVENTURE_CHOICES, rng, slot.dan));
  const enemies = questions.map((_, i) => {
    const info = opts.enemyInfo?.[i];
    const rarity = info?.rarity ?? opts.rarities?.[i] ?? 1;
    // 「やさしい」は 5のしまの 数字で かけてから、しまの たんいに なおす（どの しまでも きれいな 数字）
    const e = scaleForDan(scaleEnemy(ENEMY_STATS[rarity], difficulty), dan);
    // はじめての ぼうけんは、とびかぞえの じゅんばんに 合わせた モヤ（つよさの せっていに よらない）
    return first && i < FIRST_ADVENTURE_HP.length ? { ...e, hp: (FIRST_ADVENTURE_HP[i] / DAN) * dan } : e;
  });
  // ドロップの 乱数は 出題の 乱数を ぜんぶ つかった あとに ふる（出題は てきの 正体に よらず 同じ）
  const named = opts.enemyInfo ? enemies.map((e, i) => withInfo(e, opts.enemyInfo?.[i], rng)) : enemies;
  return { questions, enemies: named, attackEvery: ADVENTURE_ATTACK_EVERY };
}

function withInfo(e: EnemyPlan, info: EnemyInfo | undefined, rng: Rng): EnemyPlan {
  return info ? { ...e, id: info.id, type: info.type, rarity: info.rarity ?? 1, dropRoll: rng() } : e;
}

/** ぬしバトル: だん×1〜だん×9 を1回ずつ（ばらばら）。ぬし 1体。ドロップは ない（たおすと なかまに なる）。 */
export function buildBoss(rng: Rng, opts: PlanOptions = {}): BattlePlan {
  const dan = opts.dan ?? DAN;
  const questions = shuffle(rng, MULTIPLIERS).map((b) => makeQuestion(b, BOSS_CHOICES, rng, dan));
  const boss = scaleForDan(scaleEnemy(BOSS_STATS, opts.difficulty ?? 'normal'), dan);
  const info = opts.enemyInfo?.[0];
  return { questions, enemies: [info ? { ...boss, id: info.id, type: info.type } : boss], attackEvery: BOSS_ATTACK_EVERY };
}
