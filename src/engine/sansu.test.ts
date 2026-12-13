import { describe, expect, it } from 'vitest';
import { answer, createBattle, damageOf, markHint } from './battle';
import { cleanMissedFacts, isQuickAnswer, markPrey, quickThreshold, recordMissedFacts, recordTimes } from './battleBonuses';
import { initialMastery } from './mastery';
import { seededRng } from './rng';
import { DEFAULT_SANSU, makeSansu, recordSansu, sansuCount, sansuQuestion } from './sansu';
import { buildAdventure, resultsByDan, type BattlePlan } from './session';
import { isMultiplication, QUESTION_LEVELS, type Question, type QuestionLevel, type QuestionResult } from './types';

const rng = seededRng(733);
const result = (level: QuestionLevel, firstTryCorrect: boolean): QuestionResult => ({ b: 14, op: 'add', level, firstTryCorrect, usedHint: false, elapsedMs: 1000 });
const plan = (questions: Question[], hp = 1000): BattlePlan => ({
  questions, dan: 1, attackEvery: 8,
  enemies: questions.map(() => ({ hp, attack: 1, id: 'wild', rarity: 1, dropRoll: 0.5 })),
});

describe('たしひき', () => {
  it('S0〜S5 の計算範囲と正の異なる3択を守る', () => {
    for (const level of QUESTION_LEVELS) {
      for (const op of ['add', 'sub'] as const) {
        const variants = new Set<boolean>();
        for (let i = 0; i < 120; i++) {
          const q = makeSansu(rng, level, 5, op);
          expect(q.level).toBe(level);
          const adding = op === 'add';
          const regroup = adding ? q.a % 10 + q.b % 10 >= 10 : q.a % 10 < q.b % 10;
          if (level <= 1) {
            expect(q.b).toBeLessThan(10);
            expect(q.a).toBeLessThanOrEqual(adding ? 9 : level === 0 ? 10 : 18);
          } else {
            expect(q.a).toBeGreaterThanOrEqual(level === 5 && !adding ? 100 : 10);
            expect(q.b).toBeGreaterThanOrEqual(10);
            expect(q.b).toBeLessThan(100);
          }
          expect(q.answer).toBe(op === 'add' ? q.a + q.b : q.a - q.b);
          expect(q.choices).toContain(q.answer);
          expect(new Set(q.choices).size).toBe(3);
          expect(q.choices.every((n) => n > 0)).toBe(true);
          if (level === 0) variants.add((adding ? q.answer : q.a) === 10);
          if (level === 2) expect((adding ? q.a : q.b) % 10).toBe(0);
          if (level > 0) expect(regroup).toBe(level === 1 || level >= 4);
          if (adding) expect(q.answer > 100).toBe(level === 5);
          if (level === 5 && !adding) variants.add(q.a === 100);
        }
        if (level === 0 || (level === 5 && op === 'sub')) expect(variants.size).toBe(2);
      }
    }
    const bridge = makeSansu(() => 0.5, 2, 12, 'add');
    expect(bridge.answer).toBe(12 * bridge.a / 10);
  });

  it('S1 は5問中4問が速い一発正解で昇格し、ゆっくりの正解やヒントは連続ミスにならない', () => {
    const start = { ...DEFAULT_SANSU, level: 1 as const };
    const fast = { ...result(1, true), elapsedMs: 5500 };
    const slow = { ...fast, elapsedMs: 5501 };
    const hinted = { ...fast, usedHint: true };
    const wrong = result(1, false);
    expect(recordSansu(start, [fast, fast, fast, fast, slow, wrong]).level).toBe(2);
    expect(recordSansu(start, [fast, fast, fast, slow, hinted]).level).toBe(1);
    expect(recordSansu(start, [wrong, wrong, slow, wrong, wrong]).level).toBe(1);
    expect(recordSansu(recordSansu(start, [wrong, wrong]), [wrong, fast]).level).toBe(0);
    expect(recordSansu(start, [fast, fast, fast, fast, { ...fast, elapsedMs: undefined }]).level).toBe(2);
  });

  it('5問で80%なら昇格＆2枠、同レベルで3連続誤答なら戻す', () => {
    const promoted = recordSansu(DEFAULT_SANSU, [true, true, false, true, true].map((ok) => result(0, ok)));
    expect(promoted.level).toBe(1);
    expect(sansuCount('normal', promoted)).toBe(2);
    expect(sansuCount('normal', DEFAULT_SANSU)).toBe(1);
    expect(sansuCount('more', DEFAULT_SANSU)).toBe(2);
    expect(sansuCount('easy', promoted)).toBe(1);
    expect(sansuCount('off', promoted)).toBe(0);
    expect(recordSansu(promoted, [false, false, false].map((ok) => result(1, ok)))).toMatchObject({ level: 0, atLevel: [] });
  });

  it('前の島のおさらい有無・初回を問わず、島9問と両端を守る', () => {
    const ready = { level: 1 as const, recent: Array(5).fill(true), atLevel: [] };
    for (const isNew of [true, false]) {
      for (const review of [undefined, { dan: 2, mastery: initialMastery() }]) {
        const mastery = initialMastery();
        if (!isNew) mastery[1].seen = 1;
        for (const mode of ['off', 'easy', 'normal', 'more'] as const) {
          const { questions } = buildAdventure(mastery, rng, { dan: 5, review, sansu: { mode, progress: ready } });
          expect(questions).toHaveLength(12);
          expect(isMultiplication(questions[0].op)).toBe(true);
          expect(isMultiplication(questions[11].op)).toBe(true);
          expect(new Set(questions.filter((q) => isMultiplication(q.op) && q.a === 5).map((q) => q.b)).size).toBe(9);
          expect(questions.filter((q) => !isMultiplication(q.op))).toHaveLength(mode === 'off' ? 0 : mode === 'easy' ? 1 : 2);
        }
      }
    }
    const { questions } = buildAdventure(initialMastery(), rng, { dan: 5, sansu: { mode: 'normal', progress: ready, calcDay: true } });
    expect(questions.filter((q) => !isMultiplication(q.op))).toHaveLength(6);
    expect(questions.filter((q) => q.op === 'add')).toHaveLength(3);
    expect(questions.filter((q) => q.op === 'sub')).toHaveLength(3);
    expect(resultsByDan(questions, questions.map((q) => ({ b: q.b, op: q.op, firstTryCorrect: true, usedHint: false })), 5).get(5)).toHaveLength(6);
  });

  it('けいさんアタックは島のHP単位で、加算はゲージ、減算は玉に作用する', () => {
    const plus = sansuQuestion('add', 5, 68, 45, rng);
    const minus = sansuQuestion('sub', 5, 112, 45, rng);
    let battle = createBattle('adventure', plan([plus, minus, plus]));
    expect(damageOf(plus, 5)).toBe(39);
    const p = answer(battle, plus.answer);
    expect(p.event).toMatchObject({ damage: 11, calculation: 'add' });
    expect(p.state.gauge).toBe(2);
    expect(p.state.orbCount).toBe(1);
    battle = answer(p.state, minus.answer).state;
    expect(battle.orbCount).toBe(0);
    expect(battle.gauge).toBe(3);
  });
});

describe('バトルボーナス', () => {
  const q: Question = { op: 'mul', a: 5, b: 6, answer: 30, choices: [24, 30, 35] };
  it('制限時間は種類・個人タイム・設定で変わり、ヒントと再挑戦は対象外', () => {
    expect(quickThreshold(q, 'normal', {})).toBe(4000);
    expect(quickThreshold({ ...q, a: 12 }, 'normal', {})).toBe(6000);
    expect(QUESTION_LEVELS.map((level) => quickThreshold(makeSansu(rng, level, 5), 'normal', {})))
      .toEqual([4500, 5500, 6000, 8000, 10000, 12000]);
    const times = recordTimes({}, [q], [{ ...result(0, true), elapsedMs: 6000 }]);
    expect(quickThreshold(q, 'normal', times)).toBeGreaterThan(4000);
    expect(quickThreshold(q, 'relaxed', times)).toBeGreaterThan(quickThreshold(q, 'normal', times));
    expect(isQuickAnswer(4000, 4000, false, false)).toBe(true);
    expect(isQuickAnswer(4001, 4000, false, false)).toBe(false);
    expect(isQuickAnswer(1000, 4000, true, false)).toBe(false);
    const battle = markHint(createBattle('adventure', plan([q, q])));
    expect(answer(battle, 30, { elapsedMs: 500, quickThresholdMs: 4000 }).event).not.toHaveProperty('quick');
  });

  it('はやうちはダメージ1.5倍、ゲージ+1、追加メダルは5枚まで', () => {
    let fast = createBattle('adventure', plan(Array(8).fill(q)));
    let slow = fast;
    for (let i = 0; i < 7; i++) {
      const hit = answer(fast, 30, { elapsedMs: 1000, quickThresholdMs: 4000 });
      const normal = answer(slow, 30);
      expect(hit.event).toMatchObject({ damage: 45, quick: true });
      if (i === 0) expect(hit.state.gauge).toBe(normal.state.gauge + 1);
      fast = hit.state;
      slow = normal.state;
    }
    expect(fast.medalsEarned - slow.medalsEarned).toBe(5);
  });

  it('誤答は次のバトルに残り、上限まで金色のえものになり、克服後は消える', () => {
    const questions = Array.from({ length: 5 }, (_, i) => ({ ...q, b: i + 1 }));
    const wrong = questions.map((fact) => ({ ...result(0, false), op: 'mul' as const, b: fact.b }));
    const history = recordMissedFacts([], questions, wrong);
    expect(cleanMissedFacts(history)).toHaveLength(5);
    const adventure = questions.slice();
    markPrey(adventure, history, 2, rng);
    expect(adventure.filter((fact) => fact.prey)).toHaveLength(2);
    const dungeon = questions.slice();
    markPrey(dungeon, history, 3, rng);
    expect(dungeon.filter((fact) => fact.prey)).toHaveLength(3);

    const battle = createBattle('adventure', plan([{ ...q, prey: true }, q], 10));
    const hit = answer(battle, q.answer);
    expect(hit.event).toMatchObject({ preyCleared: true, medals: 5, drop: 'wild' });
    expect(answer(createBattle('adventure', plan([q, q], 10)), q.answer).event).toMatchObject({ medals: 2, drop: null });
    expect(recordMissedFacts([q], battle.questions, hit.state.results)).toEqual([]);
    const miss = answer(battle, 24).state;
    expect(answer(miss, 30).event).not.toHaveProperty('preyCleared');
  });
});
