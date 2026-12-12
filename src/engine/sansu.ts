import { randInt, shuffle, type Rng } from './rng';
import type { Question, QuestionLevel, QuestionResult } from './types';

export type SansuMode = 'off' | 'easy' | 'normal' | 'more';
export type SansuOp = 'add' | 'sub';
export interface SansuProgress {
  level: QuestionLevel;
  recent: boolean[];
  atLevel: boolean[];
}
export const DEFAULT_SANSU: SansuProgress = { level: 0, recent: [], atLevel: [] };

export function cleanSansu(value?: Partial<SansuProgress>): SansuProgress {
  const level = value?.level;
  const scores = (v?: boolean[]) => Array.isArray(v) ? v.filter((x) => typeof x === 'boolean').slice(-10) : [];
  return { level: level === 1 || level === 2 || level === 3 ? level : 0, recent: scores(value?.recent), atLevel: scores(value?.atLevel) };
}

export function sansuCount(mode: SansuMode, progress: SansuProgress): number {
  if (mode === 'off') return 0;
  const { recent } = progress;
  return mode !== 'easy' && recent.length >= 5 && recent.filter(Boolean).length / recent.length >= 0.8 ? 2 : 1;
}

export function sansuLevel(mode: SansuMode, progress: SansuProgress): QuestionLevel {
  return mode === 'easy' && progress.level > 1 ? 1 : progress.level;
}

export function recordSansu(progress: SansuProgress, results: readonly QuestionResult[]): SansuProgress {
  const arithmetic = results.filter((r) => r.op === 'add' || r.op === 'sub');
  if (arithmetic.length === 0) return progress;
  let { level } = progress;
  const recent = [...progress.recent, ...arithmetic.map((r) => r.firstTryCorrect)].slice(-10);
  let atLevel = [...progress.atLevel, ...arithmetic.filter((r) => r.level === level).map((r) => r.firstTryCorrect)].slice(-5);
  if (atLevel.length >= 3 && level > 0 && atLevel.slice(-3).every((correct) => !correct)) {
    level = (level - 1) as QuestionLevel;
    atLevel = [];
  } else if (atLevel.length === 5 && level < 3 && atLevel.filter(Boolean).length >= 4) {
    level = (level + 1) as QuestionLevel;
    atLevel = [];
  }
  return { level, recent, atLevel };
}

export function sansuQuestion(op: SansuOp, level: QuestionLevel, a: number, b: number, rng: Rng): Question {
  const answer = op === 'add' ? a + b : a - b;
  const regroup = op === 'add' ? a % 10 + b % 10 >= 10 : a % 10 < b % 10;
  const familiarError = regroup
    ? (op === 'add' ? answer - 10 : answer + 10)
    : answer + (op === 'add' ? 10 : -10);
  const nearby = shuffle(rng, [answer - 1, answer + 1]);
  const choices = [...new Set([answer, familiarError, ...nearby, answer + 2].filter((n) => n > 0))].slice(0, 3);
  return { op, level, a, b, answer, choices: shuffle(rng, choices) };
}

export function makeSansu(rng: Rng, level: QuestionLevel, mode: SansuMode, dan: number, op: SansuOp = rng() < 0.5 ? 'add' : 'sub'): Question {
  const n = (min: number, max: number) => min + randInt(rng, max - min + 1);
  if (level === 0) {
    if (op === 'add' && dan >= 11 && dan <= 19) {
      // A continent fact splits into 10 × b and (dan − 10) × b.
      const min = Math.ceil(10 / (dan - 10));
      const max = Math.floor(99 / dan);
      const multiplier = n(Math.min(min, max), max);
      return sansuQuestion(op, level, 10 * multiplier, (dan - 10) * multiplier, rng);
    }
    const tens = n(2, op === 'add' ? 8 : 9) * 10;
    return op === 'add'
      ? sansuQuestion(op, level, tens, 10 * n(1, 9 - tens / 10) + n(1, 9), rng)
      : sansuQuestion(op, level, tens + n(1, 9), 10 * n(1, tens / 10 - 1), rng);
  }

  if (level === 3 && op === 'sub' && mode !== 'more') level = 2;
  const regroup = level >= 2;
  const x = n(regroup && op === 'add' ? 1 : 0, regroup && op === 'sub' ? 8 : 9);
  const y = op === 'add' ? (regroup ? n(10 - x, 9) : n(0, 9 - x)) : (regroup ? n(x + 1, 9) : n(0, x));
  if (level === 3 && op === 'sub') {
    return sansuQuestion(op, level, 100 + 10 * n(0, 4) + x, 10 * n(1, 9) + y, rng);
  }
  if (op === 'sub') {
    const tens = n(2, 9);
    return sansuQuestion(op, level, 10 * tens + x, 10 * n(1, tens - 1) + y, rng);
  }
  const tens = n(level === 3 ? 2 : 1, level === 3 ? 9 : regroup ? 7 : 8);
  const other = level === 3 ? n(Math.max(1, 9 - tens), 9) : n(1, (regroup ? 8 : 9) - tens);
  return sansuQuestion(op, level, 10 * tens + x, 10 * other + y, rng);
}

export const questionSymbol = (op?: Question['op']) => op === 'add' ? '+' : op === 'sub' ? '−' : '×';
