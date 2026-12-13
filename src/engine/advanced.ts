import { CONTINENT_ORDER, FIRST_ISLAND_ORDER } from '../data/stages';
import type { DivisionMastery } from './division';
import { initialFact, updateFact } from './mastery';
import { shuffle, type Rng } from './rng';
import { sansuLevel, type SansuMode, type SansuProgress } from './sansu';
import { MULTIPLIERS, isMultiplication, type MasteryMap, type Question, type QuestionLevel, type QuestionResult } from './types';

export const ADVANCED_MODES = ['auto', 'on', 'off'] as const;
export type AdvancedMode = typeof ADVANCED_MODES[number];
export type AdvancedTopic = 'd3' | 'm3';

export interface AdvancedProgress {
  d3: MasteryMap;
  m3: MasteryMap;
  d3Mode: AdvancedMode;
  m3Mode: AdvancedMode;
  m3Full: boolean;
  d3Celebrated: boolean;
  templeCelebrated: boolean;
  templeCleared: boolean;
}

export function freshAdvanced(): AdvancedProgress {
  return { d3: {}, m3: {}, d3Mode: 'auto', m3Mode: 'auto', m3Full: false, d3Celebrated: false, templeCelebrated: false, templeCleared: false };
}

interface Progress {
  advanced: AdvancedProgress;
  stages: Readonly<Partial<Record<number, { bossDefeated: boolean }>>>;
  divMasteryByDan: DivisionMastery;
  sansuMode: SansuMode;
  sansu: SansuProgress;
  fixedSansuLevel?: QuestionLevel | null;
}

export const DIVISION_READY = Math.ceil(81 * 0.7);
export function divisionPracticed(mastery: DivisionMastery): number {
  return MULTIPLIERS.reduce((total, divisor) =>
    total + MULTIPLIERS.filter((q) => (mastery[divisor]?.[q]?.level ?? 0) >= 1).length, 0);
}

export function remainderUnlocked(save: Progress): boolean {
  const mode = save.advanced.d3Mode;
  if (mode !== 'auto') return mode === 'on';
  return FIRST_ISLAND_ORDER.every((dan) => save.stages[dan]?.bossDefeated) &&
    divisionPracticed(save.divMasteryByDan) >= DIVISION_READY &&
    sansuLevel(save.sansuMode, save.sansu, save.fixedSansuLevel) >= 3;
}

export function templeUnlocked(save: Progress): boolean {
  const mode = save.advanced.m3Mode;
  if (mode !== 'auto') return mode === 'on';
  return CONTINENT_ORDER.every((dan) => save.stages[dan]?.bossDefeated) ||
    (save.stages[19]?.bossDefeated === true && sansuLevel(save.sansuMode, save.sansu, save.fixedSansuLevel) >= 3);
}

export const OMIYAGE_NUMBERS = MULTIPLIERS.map((n) => n + 10);
export const REMAINDER_DIVISORS = MULTIPLIERS.slice(1);
export const advancedKey = (a: number, b: number) => a * 100 + b;

const omiyagePairs = OMIYAGE_NUMBERS.flatMap((a) => OMIYAGE_NUMBERS.map((b) => ({ a, b })));
const remainderPairs = REMAINDER_DIVISORS.flatMap((b) => MULTIPLIERS.flatMap((q) =>
  Array.from({ length: b - 1 }, (_, i) => ({ a: b * q + i + 1, b }))));

export const OMIYAGE_KEYS = omiyagePairs.map(({ a, b }) => advancedKey(a, b));
export const REMAINDER_KEYS = remainderPairs.map(({ a, b }) => advancedKey(a, b));
const omiyageIntro = omiyagePairs.filter(({ a, b }) => a <= 15 && b <= 15);
const remainderIntro = remainderPairs.filter(({ b }) => b <= 5);

function atLevel(mastery: MasteryMap, pairs: readonly { a: number; b: number }[], level: number) {
  return pairs.filter(({ a, b }) => (mastery[advancedKey(a, b)]?.level ?? 0) >= level).length;
}

export function omiyageExpanded(mastery: MasteryMap): boolean {
  return atLevel(mastery, omiyageIntro, 2) >= 18;
}

export function remainderExpanded(mastery: MasteryMap): boolean {
  return atLevel(mastery, remainderIntro, 1) >= 63;
}

export function isOmiyage(q: Pick<Question, 'a' | 'b' | 'op'>): boolean {
  return isMultiplication(q.op) && OMIYAGE_NUMBERS.includes(q.a) && OMIYAGE_NUMBERS.includes(q.b);
}

export function isRemainderFact(a: number, b: number): boolean {
  return Number.isInteger(a) && Number.isInteger(b) && b >= 2 && b <= 9 &&
    a >= b && a < b * 10 && a % b !== 0;
}

/** The existing answer controls use numbers. A D3 choice packs both single-digit values. */
const pairValue = (quotient: number, remainder: number) => quotient * 10 + remainder;

export function correctChoice(q: Question): number {
  return q.remainder === undefined ? q.answer : pairValue(q.answer, q.remainder);
}

export function remainderChoice(value: number) {
  return { quotient: Math.floor(value / 10), remainder: value % 10 };
}

export function answerLabel(q: Question, choice: number = correctChoice(q)): string {
  if (q.remainder === undefined) return String(choice);
  const { quotient, remainder } = remainderChoice(choice);
  return `${quotient} あまり ${remainder}`;
}

export function remainderQuestion(dividend: number, divisor: number, rng: Rng): Question {
  const answer = Math.floor(dividend / divisor);
  const remainder = dividend % divisor;
  const nextQuotient = answer === 1 ? 2 : answer === 9 ? 8 : answer + (rng() < 0.5 ? -1 : 1);
  const nearbyRemainder = remainder > 1 || divisor === 2 ? remainder - 1 : remainder + 1;
  const choices = shuffle(rng, [
    pairValue(answer, remainder),
    pairValue(nextQuotient, remainder),
    pairValue(answer, nearbyRemainder),
  ]);
  return { op: 'div', a: dividend, b: divisor, answer, remainder, choices };
}

export function omiyageSteps(a: number, b: number) {
  const leftOnes = a % 10;
  const gift = b % 10;
  const tens = a + gift;
  const bundles = tens * 10;
  const onesProduct = leftOnes * gift;
  return { leftOnes, gift, tens, bundles, onesProduct, total: bundles + onesProduct };
}

export function omiyageQuestion(a: number, b: number, rng: Rng): Question {
  const { total, bundles } = omiyageSteps(a, b);
  const candidates = total + 10 <= 361 ? [bundles, total + 10] : [bundles, total - 10];
  return { op: 'mul', a, b, answer: total, choices: shuffle(rng, [total, ...candidates]) };
}

function orderFacts(pairs: readonly { a: number; b: number }[], mastery: MasteryMap, rng: Rng) {
  const fact = ({ a, b }: typeof pairs[number]) => mastery[advancedKey(a, b)];
  const ordered = shuffle(rng, pairs).sort((a, b) =>
    (fact(b)?.wrong ?? 0) - (fact(a)?.wrong ?? 0) || (fact(a)?.seen ?? 0) - (fact(b)?.seen ?? 0));
  const levels = [0, 1, 2].map((level) => ordered.filter((pair) => (fact(pair)?.level ?? 0) === level));
  return ordered.map((_, i) => {
    const first = i % 2;
    return levels[first].shift() ?? levels[1 - first].shift() ?? levels[2].shift()!;
  });
}

export function makeRemainderQuestions(mastery: MasteryMap, count: number, rng: Rng): Question[] {
  const pool = remainderExpanded(mastery) ? remainderPairs : remainderIntro;
  return orderFacts(pool, mastery, rng).slice(0, count).map(({ a, b }) => remainderQuestion(a, b, rng));
}

export function makeOmiyageQuestions(mastery: MasteryMap, count: number, rng: Rng, full = false): Question[] {
  const pool = full || omiyageExpanded(mastery) ? omiyagePairs : omiyageIntro;
  return orderFacts(pool, mastery, rng).slice(0, count).map(({ a, b }) => omiyageQuestion(a, b, rng));
}

export function advancedFact(progress: AdvancedProgress, q: Question) {
  return progress[q.remainder === undefined ? 'm3' : 'd3'][advancedKey(q.a, q.b)];
}

export function recordAdvanced(progress: AdvancedProgress, questions: readonly Question[], results: readonly QuestionResult[], sessionId: number): AdvancedProgress {
  const next = { ...progress, d3: { ...progress.d3 }, m3: { ...progress.m3 } };
  results.forEach((result, i) => {
    const q = questions[i];
    if (!q || (q.remainder === undefined && !isOmiyage(q))) return;
    const mastery = next[q.remainder === undefined ? 'm3' : 'd3'];
    const id = advancedKey(q.a, q.b);
    mastery[id] = updateFact(mastery[id] ?? initialFact(), { ...result, sessionId });
  });
  next.m3Full ||= omiyageExpanded(progress.m3) || omiyageExpanded(next.m3);
  return next;
}
