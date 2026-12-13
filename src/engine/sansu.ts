import { randInt, shuffle, type Rng } from './rng';
import { QUESTION_LEVELS, type Question, type QuestionLevel, type QuestionResult } from './types';

export type SansuMode = 'off' | 'easy' | 'normal' | 'more';
export type SansuOp = 'add' | 'sub';
export interface SansuProgress {
  level: QuestionLevel;
  recent: boolean[];
  byOp?: Partial<Record<SansuOp, boolean[]>>;
  atLevel: boolean[];
  missStreak?: number;
}
export const DEFAULT_SANSU: SansuProgress = { level: 0, recent: [], atLevel: [] };
export const SANSU_SPEED_MS = [4500, 5500, 6000, 8000, 10000, 12000] as const;

export function cleanSansu(value?: Partial<SansuProgress>, legacy = false): SansuProgress {
  const level = value?.level;
  const scores = (v: unknown, limit: number) => Array.isArray(v) ? v.filter((x) => typeof x === 'boolean').slice(-limit) : [];
  const recent = scores(value?.recent, 10);
  if (legacy) {
    // Old scores have no timing information. Keep the history but start a fresh speed window.
    const proven = recent.length >= 5 && recent.filter(Boolean).length >= recent.length * 0.8;
    const mapped = level === 1 ? 3 : level === 2 ? 4 : level === 3 ? 5 : 1;
    return { level: proven ? mapped : 1, recent, atLevel: [] };
  }
  const missStreak = value?.missStreak;
  const add = scores(value?.byOp?.add, 10);
  const sub = scores(value?.byOp?.sub, 10);
  return {
    level: level !== undefined && QUESTION_LEVELS.includes(level) ? level : 0,
    recent,
    ...(add.length || sub.length ? { byOp: { add, sub } } : {}),
    atLevel: scores(value?.atLevel, 5),
    ...(missStreak === 1 || missStreak === 2 ? { missStreak } : {}),
  };
}

export function sansuLevel(mode: SansuMode, progress: SansuProgress, fixed?: QuestionLevel | null): QuestionLevel {
  if (fixed != null) return fixed;
  return mode === 'easy' && progress.level > 3 ? 3 : progress.level;
}

export function recordSansu(progress: SansuProgress, results: readonly QuestionResult[], fixed?: QuestionLevel | null): SansuProgress {
  const arithmetic = results.filter((r) => r.op === 'add' || r.op === 'sub');
  if (arithmetic.length === 0) return progress;
  let { level, atLevel, missStreak = 0 } = progress;
  const recent = [...progress.recent, ...arithmetic.map((r) => r.firstTryCorrect)].slice(-10);
  const byOp = { ...progress.byOp };
  for (const op of ['add', 'sub'] as const) {
    byOp[op] = [...(byOp[op] ?? []), ...arithmetic.filter((r) => r.op === op).map((r) => r.firstTryCorrect)].slice(-10);
  }
  if (fixed != null) return { ...progress, recent, byOp };
  for (const result of arithmetic) {
    if (result.level !== level) continue;
    missStreak = result.firstTryCorrect ? 0 : missStreak + 1;
    const ms = result.elapsedMs;
    const fast = result.firstTryCorrect && !result.usedHint && ms !== undefined && ms >= 0 && ms <= SANSU_SPEED_MS[level];
    atLevel = [...atLevel, fast].slice(-5);
    if (missStreak === 3) {
      if (level > 0) {
        level = QUESTION_LEVELS[level - 1];
        atLevel = [];
      }
      missStreak = 0;
    } else if (level < 5 && atLevel.length === 5 && atLevel.filter(Boolean).length >= 4) {
      level = QUESTION_LEVELS[level + 1];
      atLevel = [];
      missStreak = 0;
    }
  }
  return { level, recent, byOp, atLevel, ...(missStreak ? { missStreak } : {}) };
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

export function makeSansu(rng: Rng, level: QuestionLevel, dan: number, op: SansuOp = rng() < 0.5 ? 'add' : 'sub'): Question {
  const n = (min: number, max: number) => min + randInt(rng, max - min + 1);
  if (level === 0) {
    const complement = rng() < 0.5;
    const a = complement && op === 'sub' ? 10 : n(op === 'add' && !complement ? 1 : 2, op === 'add' && !complement ? 8 : 9);
    const b = op === 'sub' ? n(1, a - 1) : complement ? 10 - a : n(1, 9 - a);
    return sansuQuestion(op, level, a, b, rng);
  }
  if (level === 1) {
    if (op === 'add') {
      const a = n(2, 9);
      return sansuQuestion(op, level, a, n(11 - a, 9), rng);
    }
    const ones = n(1, 8);
    return sansuQuestion(op, level, 10 + ones, n(ones + 1, 9), rng);
  }
  if (level === 2) {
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

  const regroup = level >= 4;
  const x = n(regroup && op === 'add' ? 1 : 0, regroup && op === 'sub' ? 8 : 9);
  const y = op === 'add' ? (regroup ? n(10 - x, 9) : n(0, 9 - x)) : (regroup ? n(x + 1, 9) : n(0, x));
  if (level === 5 && op === 'sub') {
    const a = rng() < 0.5 ? 100 : 100 + 10 * n(x === 0 ? 1 : 0, 4) + x;
    return sansuQuestion(op, level, a, 10 * n(1, 9) + y, rng);
  }
  if (op === 'sub') {
    const tens = n(2, 9);
    return sansuQuestion(op, level, 10 * tens + x, 10 * n(1, tens - 1) + y, rng);
  }
  const tens = n(1, level === 5 ? 9 : regroup ? 7 : 8);
  const other = level === 5 ? n(Math.max(1, (x + y === 10 ? 10 : 9) - tens), 9) : n(1, (regroup ? 8 : 9) - tens);
  return sansuQuestion(op, level, 10 * tens + x, 10 * other + y, rng);
}

export const questionSymbol = (op?: Question['op']) => op === 'add' ? '+' : op === 'sub' ? '−' : op === 'div' ? '÷' : '×';
