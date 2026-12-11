import { NO_PERKS, type PartyPerks } from './party';
import type { EnemyPlan } from './session';
import type { Question, QuestionResult } from './types';

export type BattleMode = 'adventure' | 'boss';

/** コンボがこの数の倍数になるとフィーバー突入。 */
export const FEVER_COMBO = 5;
/** フィーバーがつづく問題数。 */
export const FEVER_LENGTH = 3;
/** コンボおまけメダルがつき始めるコンボ数。 */
export const COMBO_BONUS_FROM = 3;
export const DEFEAT_BONUS: Record<BattleMode, number> = { adventure: 1, boss: 5 };

export interface EnemyState {
  questions: Question[];
  maxHp: number;
  hp: number;
}

export interface BattleState {
  mode: BattleMode;
  enemies: EnemyState[];
  enemyIndex: number;
  /** いまの敵の中で何問目か */
  questionIndex: number;
  /** いまの問題で まちがえた回数 */
  misses: number;
  hintUsed: boolean;
  combo: number;
  maxCombo: number;
  /** フィーバーの残り問題数（0 = 通常） */
  feverLeft: number;
  medalsEarned: number;
  results: QuestionResult[];
  finished: boolean;
  /** なかまの とくいわざ（ダメージ・HPには いっさい関係しない） */
  perks: PartyPerks;
  /** コンボまもりの のこり回数 */
  guardsLeft: number;
  /** いまの問題で コンボまもりが はたらいたか */
  guarded: boolean;
  /** コンボまもりが はたらいた回数（リザルト用） */
  guardsUsed: number;
  /** なかまが あつめた おまけメダル（medalsEarned に ふくまれる。リザルト用） */
  allyMedals: number;
}

export type Onomatopoeia = 'ドン！' | 'ドドン！' | 'キラーン！' | 'ドッカーン！';

export interface HitEvent {
  type: 'hit';
  /** ダメージ = 答えの数 */
  damage: number;
  /** やり直しでの正解か（メダルなし・ダメージは入る） */
  retry: boolean;
  /** この正解で もらえるメダル（なかまの おまけメダルを ふくむ） */
  medals: number;
  /** そのうち、なかまの「メダルあつめ」で ふえた分（モヤを はらした時だけ） */
  allyMedals: number;
  /** この問題で コンボまもりが はたらいていた（やり直し正解でも コンボが のこる） */
  guarded: boolean;
  combo: number;
  /** この問題がフィーバー中だったか */
  fever: boolean;
  /** この正解でフィーバーに突入したか（次の問題から） */
  feverStarted: boolean;
  enemyDefeated: boolean;
  finished: boolean;
  hpAfter: number;
  word: Onomatopoeia;
}

export interface MissEvent {
  type: 'miss';
  chosen: number;
  correctAnswer: number;
  /** なかまの「コンボまもり」が はたらいて、コンボが きえなかった */
  guarded?: boolean;
  /** まもられた コンボ数 */
  combo?: number;
}

export type BattleEvent = HitEvent | MissEvent;

/** フィーバーの長さ（なかまの「フィーバーのばし」こみ）。 */
export function feverLength(s: Pick<BattleState, 'perks'>): number {
  return FEVER_LENGTH + s.perks.feverBonus;
}

export function createBattle(mode: BattleMode, plan: readonly EnemyPlan[], perks: PartyPerks = NO_PERKS): BattleState {
  return {
    mode,
    enemies: plan.map((e) => ({ questions: e.questions, maxHp: e.hp, hp: e.hp })),
    enemyIndex: 0,
    questionIndex: 0,
    misses: 0,
    hintUsed: false,
    combo: 0,
    maxCombo: 0,
    feverLeft: 0,
    medalsEarned: 0,
    results: [],
    finished: false,
    perks: { ...perks },
    guardsLeft: perks.guards,
    guarded: false,
    guardsUsed: 0,
    allyMedals: 0,
  };
}

export function currentEnemy(s: BattleState): EnemyState {
  return s.enemies[s.enemyIndex];
}

export function currentQuestion(s: BattleState): Question {
  return currentEnemy(s).questions[s.questionIndex];
}

export function totalQuestions(s: BattleState): number {
  return s.enemies.reduce((n, e) => n + e.questions.length, 0);
}

export function answeredCount(s: BattleState): number {
  return s.results.length;
}

export function isFever(s: BattleState): boolean {
  return s.feverLeft > 0;
}

/** ヒントを見た印をつける（おぼえ度2への昇格だけ止まる。コンボやメダルは減らない）。 */
export function markHint(s: BattleState): BattleState {
  return s.hintUsed ? s : { ...s, hintUsed: true };
}

export function pickWord(e: { combo: number; fever: boolean; retry: boolean; enemyDefeated: boolean }): Onomatopoeia {
  if (e.enemyDefeated) return 'ドッカーン！';
  if (!e.retry && (e.fever || e.combo >= FEVER_COMBO)) return 'キラーン！';
  if (!e.retry && e.combo >= COMBO_BONUS_FROM) return 'ドドン！';
  return 'ドン！';
}

/**
 * 答えを1つ受けとって、次の状態と演出用イベントを返す（もとの状態は書きかえない）。
 *
 * - 正解: 答えの数がそのままダメージ。最初の1回で正解ならメダルとコンボ。
 * - まちがい: 減点なし。コンボだけ静かに0にもどり、同じ問題をもう一度。
 *
 * なかまの とくいわざ（perks）は ダメージ・HP・おぼえ度の記録を いっさい変えない:
 * - メダルあつめ: モヤを はらした時の おまけメダルが ふえる。
 * - コンボまもり: まちがえても コンボが きえない（やり直し正解のメダル0・「最初の1回ではない」は そのまま）。
 * - フィーバーのばし: フィーバーの問題数が ふえる。
 */
export function answer(s: BattleState, choice: number): { state: BattleState; event: BattleEvent } {
  if (s.finished) throw new Error('battle already finished');
  const q = currentQuestion(s);

  if (choice !== q.answer) {
    // コンボまもり: まもるコンボが ある時だけ 1回つかう。同じ問題の中では つかい直さない。
    if (s.guarded) {
      return {
        state: { ...s, misses: s.misses + 1 },
        event: { type: 'miss', chosen: choice, correctAnswer: q.answer },
      };
    }
    if (s.guardsLeft > 0 && s.combo > 0) {
      return {
        state: { ...s, misses: s.misses + 1, guardsLeft: s.guardsLeft - 1, guarded: true, guardsUsed: s.guardsUsed + 1 },
        event: { type: 'miss', chosen: choice, correctAnswer: q.answer, guarded: true, combo: s.combo },
      };
    }
    return {
      state: { ...s, misses: s.misses + 1, combo: 0 },
      event: { type: 'miss', chosen: choice, correctAnswer: q.answer },
    };
  }

  const retry = s.misses > 0;
  const fever = s.feverLeft > 0;
  // やり直し正解: コンボは0（コンボまもりが はたらいた時だけ、ふえずに のこる）
  const combo = retry ? (s.guarded ? s.combo : 0) : s.combo + 1;

  const enemy = currentEnemy(s);
  const hpAfter = Math.max(0, enemy.hp - q.answer);
  const lastOfEnemy = s.questionIndex === enemy.questions.length - 1;
  const enemyDefeated = lastOfEnemy;
  const finished = enemyDefeated && s.enemyIndex === s.enemies.length - 1;

  let medals = 0;
  if (!retry) {
    medals = 1 + (combo >= COMBO_BONUS_FROM ? 1 : 0);
    if (fever) medals *= 2;
  }
  if (enemyDefeated) medals += DEFEAT_BONUS[s.mode];
  // なかまの「メダルあつめ」: モヤを はらすたびに おまけ
  const allyMedals = enemyDefeated ? s.perks.medalBonus : 0;
  medals += allyMedals;

  let feverLeft = fever ? s.feverLeft - 1 : 0;
  let feverStarted = false;
  if (!retry && !finished && feverLeft === 0 && combo > 0 && combo % FEVER_COMBO === 0) {
    feverLeft = feverLength(s);
    feverStarted = true;
  }

  const enemies = s.enemies.map((e, i) => (i === s.enemyIndex ? { ...e, hp: lastOfEnemy ? 0 : hpAfter } : e));
  const state: BattleState = {
    ...s,
    enemies,
    enemyIndex: enemyDefeated && !finished ? s.enemyIndex + 1 : s.enemyIndex,
    questionIndex: enemyDefeated ? (finished ? s.questionIndex : 0) : s.questionIndex + 1,
    misses: 0,
    hintUsed: false,
    guarded: false,
    combo,
    maxCombo: Math.max(s.maxCombo, combo),
    feverLeft,
    medalsEarned: s.medalsEarned + medals,
    allyMedals: s.allyMedals + allyMedals,
    results: [...s.results, { b: q.b, firstTryCorrect: !retry, usedHint: s.hintUsed }],
    finished,
  };

  const event: HitEvent = {
    type: 'hit',
    damage: q.answer,
    retry,
    medals,
    allyMedals,
    guarded: s.guarded,
    combo,
    fever,
    feverStarted,
    enemyDefeated,
    finished,
    hpAfter: lastOfEnemy ? 0 : hpAfter,
    word: pickWord({ combo, fever, retry, enemyDefeated }),
  };
  return { state, event };
}
