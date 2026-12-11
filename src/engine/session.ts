import { makeQuestion } from './questions';
import { shuffle, type Rng } from './rng';
import { MULTIPLIERS, type MasteryMap, type Question } from './types';

export const BATTLES_PER_SESSION = 3;
export const QUESTIONS_PER_BATTLE = 4;
export const SESSION_LENGTH = BATTLES_PER_SESSION * QUESTIONS_PER_BATTLE; // 12
export const ADVENTURE_CHOICES = 3;
export const BOSS_CHOICES = 4;

export interface EnemyPlan {
  questions: Question[];
  /** HP = この敵に出る問題の答えの合計。全問正解でちょうど0になる。 */
  hp: number;
}

function isFirstEver(mastery: MasteryMap): boolean {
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

function toEnemy(bs: readonly number[], choiceCount: number, rng: Rng): EnemyPlan {
  const questions = bs.map((b) => makeQuestion(b, choiceCount, rng));
  return { questions, hp: questions.reduce((s, q) => s + q.answer, 0) };
}

/** ぼうけん: やせい3戦 × 4問。 */
export function buildAdventure(mastery: MasteryMap, rng: Rng): EnemyPlan[] {
  const order = buildOrder(mastery, rng);
  const enemies: EnemyPlan[] = [];
  for (let i = 0; i < BATTLES_PER_SESSION; i++) {
    enemies.push(toEnemy(order.slice(i * QUESTIONS_PER_BATTLE, (i + 1) * QUESTIONS_PER_BATTLE), ADVENTURE_CHOICES, rng));
  }
  return enemies;
}

/** ぬしバトル: 5×1〜5×9 を1回ずつ（ばらばら）。HPは答えの合計＝225。 */
export function buildBoss(rng: Rng): EnemyPlan[] {
  return [toEnemy(shuffle(rng, MULTIPLIERS), BOSS_CHOICES, rng)];
}
