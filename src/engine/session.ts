import { makeQuestion } from './questions';
import { shuffle, type Rng } from './rng';
import { MULTIPLIERS, type MasteryMap, type Question } from './types';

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
function byWeakness(mastery: MasteryMap, rng: Rng): number[] {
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

export interface PlanOptions {
  /** 出てくる てきの レア度（順番どおり）。たりない分は ★1 */
  rarities?: readonly (1 | 2 | 3)[];
  difficulty?: Difficulty;
}

/**
 * ぼうけん: 12問を とおしで 出す。モヤを はらしたら 次の てき。
 * 強い パーティほど 同じ 12問で 多くの てきを はらせる（問題数は へらない）。
 */
export function buildAdventure(mastery: MasteryMap, rng: Rng, opts: PlanOptions = {}): BattlePlan {
  const difficulty = opts.difficulty ?? 'normal';
  const first = isFirstEver(mastery);
  const questions = buildOrder(mastery, rng).map((b) => makeQuestion(b, ADVENTURE_CHOICES, rng));
  const enemies = questions.map((_, i) => {
    const e = scaleEnemy(ENEMY_STATS[opts.rarities?.[i] ?? 1], difficulty);
    // はじめての ぼうけんは、5とびの じゅんばんに 合わせた モヤ（つよさの せっていに よらない）
    return first && i < FIRST_ADVENTURE_HP.length ? { ...e, hp: FIRST_ADVENTURE_HP[i] } : e;
  });
  return { questions, enemies, attackEvery: ADVENTURE_ATTACK_EVERY };
}

/** ぬしバトル: 5×1〜5×9 を1回ずつ（ばらばら）。ゴッチ 1体。 */
export function buildBoss(rng: Rng, opts: PlanOptions = {}): BattlePlan {
  const questions = shuffle(rng, MULTIPLIERS).map((b) => makeQuestion(b, BOSS_CHOICES, rng));
  return { questions, enemies: [scaleEnemy(BOSS_STATS, opts.difficulty ?? 'normal')], attackEvery: BOSS_ATTACK_EVERY };
}
