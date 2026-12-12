import { shuffle, weightedPick, type Rng } from './rng';
import { DAN, type Question } from './types';

/**
 * 選択肢をつくる。まちがいの候補は「同じ段のとなりの答え」（±5, ±10, ±15、ただし 5〜50 の中）だけ。
 * 近い答えほど選ばれやすい。正解はかならず1つだけ入る。
 */
export function makeChoices(b: number, count: number, rng: Rng, dan: number = DAN): number[] {
  const answer = dan * b;
  const max = dan * (dan > 10 ? 9 : 10); // たいりくでは ×1〜×9 の とびいしで みた 数
  const candidates: number[] = [];
  for (let reach = 3; candidates.length < count - 1; reach++) {
    candidates.length = 0;
    for (let k = -reach; k <= reach; k++) {
      const v = answer + k * dan;
      if (k !== 0 && v > 0 && v <= max) candidates.push(v);
    }
  }
  const chosen: number[] = [];
  const pool = candidates.slice();
  while (chosen.length < count - 1) {
    const weights = pool.map((v) => 1 / (Math.abs(v - answer) / dan));
    const v = weightedPick(rng, pool, weights);
    chosen.push(v);
    pool.splice(pool.indexOf(v), 1);
  }
  return shuffle(rng, [answer, ...chosen]);
}

export function makeQuestion(b: number, choiceCount: number, rng: Rng, dan: number = DAN): Question {
  return { a: dan, b, answer: dan * b, choices: makeChoices(b, choiceCount, rng, dan) };
}

/** やり直しのとき、同じ選択肢をならべかえる。 */
export function reshuffleChoices(q: Question, rng: Rng): Question {
  return { ...q, choices: shuffle(rng, q.choices) };
}

/** 出題直後の誤タップ防止ロック（ミリ秒）。 */
export const ANSWER_LOCK_MS = 400;

export function isAnswerLocked(shownAt: number, now: number): boolean {
  return now - shownAt < ANSWER_LOCK_MS;
}
