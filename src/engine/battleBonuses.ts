import { sansuQuestion } from './sansu';
import { isMultiplication, type Question, type QuestionLevel, type QuestionResult } from './types';
import type { Rng } from './rng';

export type QuickPace = 'relaxed' | 'normal';
type TimeGroup = 'kuku' | 'continent' | 'lv0' | 'lv1' | 'lv2' | 'lv3';
export type PersonalTimes = Partial<Record<TimeGroup, number>>;
export type MissedFact = Pick<Question, 'a' | 'b' | 'op' | 'level'>;
const GROUPS: TimeGroup[] = ['kuku', 'continent', 'lv0', 'lv1', 'lv2', 'lv3'];
const BASE_MS: Record<TimeGroup, number> = { kuku: 4000, continent: 6000, lv0: 6000, lv1: 8000, lv2: 10000, lv3: 12000 };
const LEVEL_GROUPS: TimeGroup[] = ['lv0', 'lv1', 'lv2', 'lv3'];
export const QUICK_MEDAL_CAP = 5;
const PREY_HISTORY_SIZE = 60;

function timeGroup(q: MissedFact): TimeGroup {
  return isMultiplication(q.op) ? (q.a > 10 ? 'continent' : 'kuku') : LEVEL_GROUPS[q.level ?? 0];
}

export function quickThreshold(q: Question, pace: QuickPace, times: PersonalTimes): number {
  const group = timeGroup(q);
  const base = BASE_MS[group];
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
    if (!question || !result.firstTryCorrect || result.usedHint || ms === undefined || ms < 250 || ms > 60000) return;
    const group = timeGroup(question);
    const previous = updated[group] ?? BASE_MS[group];
    updated[group] = Math.round(previous * 0.8 + ms * 0.2);
  });
  return updated;
}

export function cleanTimes(value?: PersonalTimes): PersonalTimes {
  const clean: PersonalTimes = {};
  for (const group of GROUPS) {
    const ms = value?.[group];
    if (typeof ms === 'number' && Number.isFinite(ms) && ms >= 250 && ms <= 60000) clean[group] = ms;
  }
  return clean;
}

const factKey = (q: MissedFact) => [q.op ?? 'mul', q.a, q.b].join(':');

export function cleanMissedFacts(value: unknown): MissedFact[] {
  if (!Array.isArray(value)) return [];
  const facts = new Map<string, MissedFact>();
  for (const q of value.slice(-PREY_HISTORY_SIZE)) {
    if (!q || !Number.isInteger(q.a) || !Number.isInteger(q.b)) continue;
    const { op, a, b, level } = q;
    if (isMultiplication(op)) {
      if (a < 1 || a > 19 || b < 1 || b > 9) continue;
    } else {
      if (op !== 'add' && op !== 'sub') continue;
      if (a < 10 || a > 149 || b < (op === 'add' && level === 0 ? 1 : 10) || b > 99 || (op === 'sub' && a <= b)) continue;
      if (level !== 0 && level !== 1 && level !== 2 && level !== 3) continue;
    }
    const fact = { op, a, b, ...(isMultiplication(op) ? {} : { level }) };
    facts.set(factKey(fact), fact);
  }
  return [...facts.values()];
}

export function recordMissedFacts(previous: readonly MissedFact[], questions: readonly Question[], results: readonly QuestionResult[]): MissedFact[] {
  const updated = new Map(previous.map((q) => [factKey(q), q]));
  results.forEach((result, i) => {
    const q = questions[i];
    if (!q) return;
    const key = factKey(q);
    if (result.firstTryCorrect && !q.prey) return;
    updated.delete(key);
    if (!result.firstTryCorrect) updated.set(key, { op: q.op, a: q.a, b: q.b, level: q.level });
  });
  return [...updated.values()].slice(-PREY_HISTORY_SIZE);
}

export function markPrey(questions: Question[], history: readonly MissedFact[], limit: number, rng: Rng): void {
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
    if (fact.op !== 'add' && fact.op !== 'sub') continue;
    if (questions.some((q) => factKey(q) === factKey(fact))) continue;
    const i = questions.findIndex((q, index) => index > 0 && index < questions.length - 1 && !q.prey && q.op === fact.op && q.level === fact.level && (q.a < 100 || fact.a >= 100));
    if (i === -1 || (fact.a >= 100 && questions[i].a < 100)) continue;
    questions[i] = { ...sansuQuestion(fact.op, fact.level as QuestionLevel, fact.a, fact.b, rng), prey: true };
    remaining -= 1;
  }
}
