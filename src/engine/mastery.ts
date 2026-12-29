import { isMultiplication, MAX_MASTERY, MULTIPLIERS, type FactState, type MasteryMap, type QuestionOp, type QuestionResult } from './types';

export function initialFact(): FactState {
  return { level: 0, levelSession: 0, seen: 0, correct: 0, wrong: 0 };
}

export function initialMastery(): MasteryMap {
  const m: MasteryMap = {};
  for (const b of MULTIPLIERS) m[b] = initialFact();
  return m;
}

export interface FactOutcome {
  /** 最初の1回で正解したか */
  firstTryCorrect: boolean;
  /** ヒント（ブロック図）を見て答えたか */
  usedHint: boolean;
  /** いまのセッション番号（1から） */
  sessionId: number;
}

/**
 * 1問ぶんの結果で おぼえ度を更新する（もとの値は書きかえない）。
 *
 * - 最初の1回で正解: 0→1。ヒントなし かつ「1になったセッションより後」のセッションなら 1→2。
 * - ヒントを見て正解: 0→1 まで（2には上がらない）。
 * - 最初の1回でまちがい: 2→1 にもどる。0と1はそのまま（責めない）。
 */
export function updateFact(fact: FactState, o: FactOutcome): FactState {
  const next: FactState = {
    ...fact,
    seen: fact.seen + 1,
    correct: fact.correct + (o.firstTryCorrect ? 1 : 0),
    wrong: fact.wrong + (o.firstTryCorrect ? 0 : 1),
  };
  if (o.firstTryCorrect) {
    if (fact.level === 0) {
      next.level = 1;
      next.levelSession = o.sessionId;
    } else if (fact.level === 1 && !o.usedHint && o.sessionId > fact.levelSession) {
      next.level = 2;
      next.levelSession = o.sessionId;
    }
  } else if (fact.level === 2) {
    next.level = 1;
    next.levelSession = o.sessionId;
  }
  return next;
}

/** セッションの結果をまとめて反映する。 */
export function applyResults(mastery: MasteryMap, results: readonly QuestionResult[], sessionId: number): MasteryMap {
  const next: MasteryMap = { ...mastery };
  for (const r of results) {
    next[r.b] = updateFact(next[r.b] ?? initialFact(), {
      firstTryCorrect: r.firstTryCorrect,
      usedHint: r.usedHint,
      sessionId,
    });
  }
  return next;
}

/** 9問すべてが おぼえ度2 → ぬしバトル解放。 */
export function allMastered(mastery: MasteryMap): boolean {
  return MULTIPLIERS.every((b) => (mastery[b]?.level ?? 0) >= MAX_MASTERY);
}

export const isUnseenMastered = (fact: FactState | undefined): boolean =>
  fact?.level === MAX_MASTERY && fact.seen === 0;

export function masteredCount(mastery: MasteryMap): number {
  return MULTIPLIERS.filter((b) => (mastery[b]?.level ?? 0) >= MAX_MASTERY).length;
}

/** おぼえ度0の問題は、ブロック図ヒントを最初から見せる（であい）。 */
export function needsAutoHint(fact: FactState | undefined, op?: QuestionOp): boolean {
  if (!isMultiplication(op)) return false;
  return !fact || fact.level === 0;
}
