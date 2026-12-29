import { makeSansu } from './sansu';
import { randInt, shuffle, type Rng } from './rng';
import type { Question } from './types';

export const BRIDGE_KINDS = ['operation', 'inverse', 'distribute'] as const;

export interface StructureBridge {
  kind: typeof BRIDGE_KINDS[number];
  prompt: string;
  hint: string;
  labels?: readonly string[];
}

export function bridgeChoice(bridge: StructureBridge, choice: number): string {
  return bridge.labels?.[choice] ?? String(choice);
}

export function makeStructureBridge(kind: StructureBridge['kind'], rng: Rng, divisionDans: readonly number[], round: number): Question {
  const a = 2 + randInt(rng, 8);
  const b = a === 2 ? 3 + randInt(rng, 7) : 2 + randInt(rng, 8);
  const expressions = (prompt: string, hint: string, labels: readonly string[]): Question => ({
    a, b, answer: 0, choices: shuffle(rng, [0, 1, 2]), bridge: { kind, prompt, hint, labels },
  });

  if (kind === 'operation') {
    const divisors = divisionDans.filter((dan) => dan > 1 && (dan !== 2 || b !== 2));
    const divisor = divisors[randInt(rng, divisors.length)];
    if (round % 2 === 1 && divisor !== undefined) {
      const total = divisor * b;
      return expressions(`クッキー ${total}こを ${divisor}人で\nおなじかずずつ わける しきは？`,
        'ぜんぶの かずを、人数で おなじかずずつ わけよう。',
        [`${total} ÷ ${divisor}`, `${total} − ${divisor}`, `${total} × ${divisor}`]);
    }
    return expressions(`1さらに りんごが ${a}こ。\n${b}さらの ぜんぶは どのしき？`,
      '1さらの かずと、さらの かずを みつけよう。',
      [`${a} × ${b}`, `${a} + ${b}`, `${b} − ${a}`]);
  }

  if (kind === 'distribute') {
    const rest = 1 + randInt(rng, 4);
    return expressions(`${a} × ${5 + rest} は、${a} × 5 と あと なに？`,
      `${5 + rest}を 5と のこりに わけよう。`,
      [`${a} × ${rest}`, `${a} × ${rest + 1}`, `${a - 1} × ${rest}`]);
  }

  const inverse = (answer: number, prompt: string, hint: string): Question => ({
    a, b, answer, choices: shuffle(rng, [answer, answer - 1, answer + 1]),
    bridge: { kind, prompt, hint },
  });
  if (round % 3 === 0) return inverse(a, `□ × ${b} = ${a * b}`, `${a * b}を ${b}こずつに わけると、なんくみ？`);
  const op = round % 3 === 1 ? 'add' : 'sub';
  const fact = makeSansu(rng, 1, a, op);
  if (op === 'add') return inverse(fact.a, `□ + ${fact.b} = ${fact.answer}`, `${fact.answer}から ${fact.b}を ひいてみよう。`);
  return inverse(fact.b, `${fact.a} − □ = ${fact.answer}`, `${fact.a}から ${fact.answer}を ひいた かずを かんがえよう。`);
}
