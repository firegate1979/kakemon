import type { StructureBridge } from './structureBridge';

/** Phase 0 であつかう段。 */
export const DAN = 5;
/** かける数（5×1〜5×9）。 */
export const MULTIPLIERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** おぼえ度。0: まだ出会っていない / 1: 同じセッションで正解 / 2: 次のセッションでも正解 */
export type Mastery = 0 | 1 | 2;
export const MAX_MASTERY: Mastery = 2;

export interface FactState {
  level: Mastery;
  /** level が最後に変わったセッション番号（0 = まだ変わっていない） */
  levelSession: number;
  seen: number;
  correct: number;
  wrong: number;
}

/** かける数(1〜9) → その問題の状態 */
export type MasteryMap = Record<number, FactState>;

export type QuestionOp = 'mul' | 'add' | 'sub' | 'div';
export const QUESTION_LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type QuestionLevel = typeof QUESTION_LEVELS[number];

export function isMultiplication(op?: QuestionOp): boolean {
  return op === undefined || op === 'mul';
}

export interface Question {
  bridge?: StructureBridge;
  zpdLevel?: QuestionLevel;
  zpdFixed?: boolean;
  op?: QuestionOp;
  level?: QuestionLevel;
  a: number;
  b: number;
  prey?: boolean;
  guest?: string;
  answer: number;
  /** D3 only. The answer remains the quotient. */
  remainder?: number;
  choices: number[];
}

/** 1問ぶんの結果（最初の1回で正解できたか）。おぼえ度の更新に使う。 */
export interface QuestionResult {
  op?: QuestionOp;
  level?: QuestionLevel;
  elapsedMs?: number;
  quick?: boolean;
  preyCleared?: boolean;
  b: number;
  firstTryCorrect: boolean;
  usedHint: boolean;
}
