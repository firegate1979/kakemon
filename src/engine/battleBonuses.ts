import { isOmiyage, isRemainderFact } from './advanced';
import { DIVISION_SPEED_MS, divisionQuestion, isDivisionFact } from './division';
import { SANSU_SPEED_MS, sansuQuestion } from './sansu';
import { isMultiplication, QUESTION_LEVELS, type Question, type QuestionLevel, type QuestionResult } from './types';
import type { Rng } from './rng';

export type QuickPace = 'relaxed' | 'normal';
const LEVEL_GROUPS = ['s0', 's1', 's2', 's3', 's4', 's5'] as const;
type TimeGroup = 'kuku' | 'continent' | 'div' | typeof LEVEL_GROUPS[number];
export type PersonalTimes = Partial<Record<TimeGroup, number>>;
export type MissedFact = Pick<Question, 'a' | 'b' | 'op' | 'level' | 'remainder'>;
const GROUPS = ['kuku', 'continent', ...LEVEL_GROUPS, 'div'] as const;
const LEGACY_TIME_GROUPS = ['kuku', 'continent', undefined, undefined, 'lv0', 'lv1', 'lv2', 'lv3'] as const;
const BASE_MS = [4000, 6000, ...SANSU_SPEED_MS, DIVISION_SPEED_MS];
const baseTime = (group: TimeGroup) => BASE_MS[GROUPS.indexOf(group)];
export const QUICK_MEDAL_CAP = 5;
const PREY_HISTORY_SIZE = 60;

function timeGroup(q: MissedFact): TimeGroup {
  if (q.op === 'div') return 'div';
  return isMultiplication(q.op) ? (q.a > 10 ? 'continent' : 'kuku') : LEVEL_GROUPS[q.level ?? 0];
}

export function quickThreshold(q: Question, pace: QuickPace, times: PersonalTimes): number {
  const group = timeGroup(q);
  const base = baseTime(group);
  const personal = times[group] ?? base;
  return Math.max(base * 0.85, Math.min(base * 1.5, personal)) * (pace === 'relaxed' ? 1.35 : 1);
}

export function isQuickAnswer(elapsedMs: number | undefined, threshold: number, retry: boolean, usedHint: boolean): boolean {
  return !retry && !usedHint && elapsedMs !== undefined && elapsedMs >= 0 && elapsedMs <= threshold;
}

export function recordTimes(times: PersonalTimes, questions: readonly Question[], results: readonly QuestionResult[]): PersonalTimes {
  const updated = { ...times };
  results.forEach((result, i) => {
    const question = questions[i];
    const ms = result.elapsedMs;
    if (!question || question.guest || !result.firstTryCorrect || result.usedHint || ms === undefined || ms < 250 || ms > 60000) return;
    const group = timeGroup(question);
    const previous = updated[group] ?? baseTime(group);
    updated[group] = Math.round(previous * 0.8 + ms * 0.2);
  });
  return updated;
}

export function cleanTimes(value?: PersonalTimes, legacy = false): PersonalTimes {
  const clean: PersonalTimes = {};
  GROUPS.forEach((group, i) => {
    const key = legacy ? LEGACY_TIME_GROUPS[i] : group;
    const ms = key && (value as Record<string, unknown> | undefined)?.[key];
    if (typeof ms === 'number' && Number.isFinite(ms) && ms >= 250 && ms <= 60000) clean[group] = ms;
  });
  return clean;
}

const factKey = (q: MissedFact) => [q.op ?? 'mul', q.a, q.b].join(':');

export function cleanMissedFacts(value: unknown, legacy = false): MissedFact[] {
  if (!Array.isArray(value)) return [];
  const facts = new Map<string, MissedFact>();
  for (const q of value.slice(-PREY_HISTORY_SIZE)) {
    if (!q || !Number.isInteger(q.a) || !Number.isInteger(q.b)) continue;
    const { op, a, b } = q;
    let { level } = q;
    if (isMultiplication(op)) {
      if (a < 1 || a > 19 || b < 1 || (b > 9 && !isOmiyage(q))) continue;
    } else if (op === 'div') {
      if (q.remainder === undefined ? !isDivisionFact(a, b) : !isRemainderFact(a, b) || q.remainder !== a % b) continue;
    } else {
      if (op !== 'add' && op !== 'sub') continue;
      if (!QUESTION_LEVELS.includes(level) || (legacy && level > 3)) continue;
      if (legacy) level += 2;
      if (a < 1 || a > 149 || b < 1 || b > 99 || (op === 'sub' && a <= b)) continue;
      const oneDigit = level <= 1;
      if (oneDigit && (b > 9 || a > (op === 'add' ? 9 : level === 0 ? 10 : 18))) continue;
      if (level === 0 && op === 'add' && a + b > 10) continue;
      if (level === 1 && (op === 'add' ? a + b <= 10 : a < 11 || a % 10 >= b)) continue;
      if (!oneDigit && (a < 10 || (b < 10 && !(op === 'add' && level === 2)))) continue;
    }
    const fact = { op, a, b, ...(op === 'div' && q.remainder !== undefined ? { remainder: q.remainder } : {}), ...(op === 'add' || op === 'sub' ? { level } : {}) };
    facts.set(factKey(fact), fact);
  }
  return [...facts.values()];
}

export function recordMissedFacts(previous: readonly MissedFact[], questions: readonly Question[], results: readonly QuestionResult[]): MissedFact[] {
  const updated = new Map(previous.map((q) => [factKey(q), q]));
  results.forEach((result, i) => {
    const q = questions[i];
    if (!q || q.guest) return;
    const key = factKey(q);
    if (result.firstTryCorrect && !q.prey) return;
    updated.delete(key);
    if (!result.firstTryCorrect) updated.set(key, { op: q.op, a: q.a, b: q.b, level: q.level, ...(q.remainder === undefined ? {} : { remainder: q.remainder }) });
  });
  return [...updated.values()].slice(-PREY_HISTORY_SIZE);
}

export function markPrey(questions: Question[], history: readonly MissedFact[], limit: number, rng: Rng, eligibleDivisionDans: readonly number[] = [], protectedSlots: ReadonlySet<number> = new Set()): void {
  let remaining = limit;
  // A fact already in this plan can become prey without replacing any island question.
  for (const fact of history.slice().reverse()) {
    if (remaining === 0) break;
    const key = factKey(fact);
    const i = questions.findIndex((q, index) => index > 0 && index < questions.length - 1 && !q.prey && factKey(q) === key);
    if (i === -1) continue;
    questions[i] = { ...questions[i], prey: true };
    remaining -= 1;
  }
  // Revisit past addition/subtraction in arithmetic slots at the same level and operation.
  for (const fact of history.slice().reverse()) {
    if (remaining === 0) break;
    if (questions.some((q) => factKey(q) === factKey(fact))) continue;
    if (fact.op === 'div') {
      if (!eligibleDivisionDans.includes(fact.b) || !isDivisionFact(fact.a, fact.b)) continue;
      const i = questions.findIndex((q, i) => q.op === 'div' && q.remainder === undefined && !q.prey && !protectedSlots.has(i));
      if (i === -1) continue;
      questions[i] = { ...divisionQuestion(fact.b, fact.a / fact.b, rng), prey: true };
      remaining -= 1;
      continue;
    }
    if (fact.op !== 'add' && fact.op !== 'sub') continue;
    const i = questions.findIndex((q, index) => index > 0 && index < questions.length - 1 && !q.prey && !protectedSlots.has(index) && q.op === fact.op && q.level === fact.level && (q.a < 100 || fact.a >= 100));
    if (i === -1 || (fact.a >= 100 && questions[i].a < 100)) continue;
    questions[i] = { ...sansuQuestion(fact.op, fact.level as QuestionLevel, fact.a, fact.b, rng), prey: true };
    remaining -= 1;
  }
}
