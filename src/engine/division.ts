import { updateFact, initialFact } from './mastery';
import { shuffle, type Rng } from './rng';
import { MULTIPLIERS, type MasteryMap, type Question, type QuestionLevel, type QuestionResult } from './types';

export const DIVISION_DANS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const DIVISION_SPEED_MS = 4800;
export type DivisionMastery = Partial<Record<number, MasteryMap>>;
type ClearedStages = Readonly<Partial<Record<number, { bossDefeated: boolean }>>>;

export function divisionUnlocked(stages: ClearedStages): boolean {
  return stages[2]?.bossDefeated === true && stages[5]?.bossDefeated === true;
}

export function divisionDans(stages: ClearedStages): number[] {
  return divisionUnlocked(stages) ? DIVISION_DANS.filter((dan) => stages[dan]?.bossDefeated) : [];
}

export function isDivisionFact(dividend: number, divisor: number): boolean {
  const quotient = dividend / divisor;
  return Number.isInteger(divisor) && divisor >= 1 && divisor <= 10 &&
    Number.isInteger(quotient) && quotient >= 1 && quotient <= 9;
}

export function makeDivChoices(quotient: number, rng: Rng): number[] {
  const nearby = shuffle(rng, MULTIPLIERS).filter((n) => n !== quotient)
    .sort((a, b) => Math.abs(a - quotient) - Math.abs(b - quotient));
  return shuffle(rng, [quotient, ...nearby.slice(0, 2)]);
}

export function divisionQuestion(divisor: number, quotient: number, rng: Rng): Question {
  return { op: 'div', a: divisor * quotient, b: divisor, answer: quotient, choices: makeDivChoices(quotient, rng) };
}

export interface DivisionSource {
  dans: readonly number[];
  mastery: DivisionMastery;
}

export function makeDivisionQuestions(source: DivisionSource, count: number, rng: Rng, band?: QuestionLevel): Question[] {
  // Never introduce an unearned divisor. Intro bands constrain quotient size
  // before the full inverse-fact pool; the established review/SOS schedule stays independent.
  const starter = band===0 || band===1 ? source.dans.filter(d=>[1,2,5,10].includes(d)) : source.dans;
  const divisors = starter.length ? starter : source.dans;
  const quotients = band===0 ? MULTIPLIERS.slice(0,5) : MULTIPLIERS;
  const facts = shuffle(rng, divisors.flatMap((divisor) => quotients.map((quotient) => ({ divisor, quotient }))));
  const mastery = ({ divisor, quotient }: typeof facts[number]) => source.mastery[divisor]?.[quotient];
  // 習いたての式を翌セッションで復習しながら、まだ会っていない式も広げる。
  const levels = [0, 1, 2].map((level) => facts.filter((fact) => (mastery(fact)?.level ?? 0) === level)
    .sort((a, b) => (mastery(a)?.seen ?? 0) - (mastery(b)?.seen ?? 0)));
  return Array.from({ length: Math.min(count, facts.length) }, (_, i) => {
    const preferred = i % 2 === 0 ? 1 : 0;
    const { divisor, quotient } = levels[preferred].shift() ?? levels[1 - preferred].shift() ?? levels[2].shift()!;
    return divisionQuestion(divisor, quotient, rng);
  });
}

export function divisionEncounter(mastery: DivisionMastery, q: Question): boolean {
  return q.op === 'div' && (mastery[q.b]?.[q.answer]?.level ?? 0) === 0;
}

export function recordDivision(mastery: DivisionMastery, questions: readonly Question[], results: readonly QuestionResult[], sessionId: number): DivisionMastery {
  let next = mastery;
  results.forEach((result, i) => {
    const q = questions[i];
    if (q?.op !== 'div' || q.remainder !== undefined || result.op !== 'div') return;
    const dan = next[q.b] ?? {};
    const state = updateFact(dan[q.answer] ?? initialFact(), { ...result, sessionId });
    next = { ...next, [q.b]: { ...dan, [q.answer]: state } };
  });
  return next;
}
