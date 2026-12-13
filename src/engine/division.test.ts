import { describe, expect, it } from 'vitest';
import { answer, createBattle } from './battle';
import { cleanMissedFacts, markPrey, quickThreshold, recordMissedFacts } from './battleBonuses';
import { divisionDans, divisionEncounter, divisionQuestion, divisionUnlocked, makeDivisionQuestions, recordDivision } from './division';
import { initialMastery } from './mastery';
import { calculationTile } from './quest';
import { seededRng } from './rng';
import { DEFAULT_SANSU } from './sansu';
import { buildAdventure, type BattlePlan } from './session';
import type { Question, QuestionResult } from './types';
import { freshSave, mergeSave } from '../store/saveData';

const rng = seededRng(521);
const cleared = { bossDefeated: true };
const locked = { bossDefeated: false };
const stages = { 1: cleared, 2: cleared, 3: locked, 5: cleared, 10: cleared, 11: cleared };
const division = { dans: divisionDans(stages), mastery: {} };
const result: QuestionResult = { op: 'div', b: 5, firstTryCorrect: true, usedHint: true };

describe('わりざんの解禁と学習', () => {
  it('2と5のぬしを両方倒したときだけ解禁し、クリア済みの1〜10の段だけ出る', () => {
    expect(divisionUnlocked({ ...stages, 2: locked })).toBe(false);
    expect(divisionUnlocked({ ...stages, 5: locked })).toBe(false);
    expect(division.dans).toEqual([1, 2, 5, 10]);
    const questions = makeDivisionQuestions(division, 100, rng);
    expect(questions).toHaveLength(36);
    for (const q of questions) {
      expect(division.dans).toContain(q.b);
      expect(q.a / q.b).toBe(q.answer);
      expect(new Set(q.choices).size).toBe(3);
      expect(q.choices).toContain(q.answer);
      expect(q.choices.every((choice) => Math.abs(q.answer - choice) <= 2)).toBe(true);
    }
  });

  it('初回は配分図を表示し、別のセッションでヒントなしの一発正解ならおぼえ度2になる', () => {
    const q = divisionQuestion(5, 4, rng);
    expect(divisionEncounter({}, q)).toBe(true);
    const first = recordDivision({}, [q], [result], 1);
    expect(first[5]?.[4].level).toBe(1);
    expect(divisionEncounter(first, q)).toBe(false);
    const noHint = { ...result, usedHint: false };
    expect(recordDivision(first, [q], [noHint], 1)[5]?.[4].level).toBe(1);
    expect(recordDivision(first, [q], [result], 2)[5]?.[4].level).toBe(1);
    expect(recordDivision(first, [q], [noHint], 2)[5]?.[4].level).toBe(2);
    expect(makeDivisionQuestions({ ...division, mastery: first }, 1, rng)[0]).toMatchObject({ b: 5, answer: 4 });
  });

  it('古いセーブをそのまま解禁し、学習記録とお祝いの確認を保存できる', () => {
    const fresh = freshSave();
    const q = divisionQuestion(5, 4, rng);
    const old = mergeSave({
      ...fresh, saveVersion: 7, medals: 84,
      stages: { ...fresh.stages, 2: { ...fresh.stages[2], ...cleared }, 5: { ...fresh.stages[5], ...cleared } },
    });
    expect(divisionDans(old.stages)).toEqual([2, 5]);
    expect(old).toMatchObject({ medals: 84, divisionCelebrated: false, divMasteryByDan: {} });
    const updated = { ...old, divisionCelebrated: true, divMasteryByDan: recordDivision({}, [q], [result], 1) };
    expect(mergeSave(updated)).toMatchObject({ divisionCelebrated: true, divMasteryByDan: updated.divMasteryByDan });
    expect(calculationTile('n9', true, divisionUnlocked(old.stages))).toBe('division');
    expect(calculationTile('n9', true)).toBe('plus');
    expect(calculationTile('n9', false, true)).toBeUndefined();
  });

  it('割り算の苦手記録は対象の段だけ再出題し、専用のはやうち目安を使う', () => {
    const q = divisionQuestion(5, 4, rng);
    expect(quickThreshold(q, 'normal', {})).toBe(4800);
    const missed = cleanMissedFacts([...recordMissedFacts([], [q], [{ ...result, firstTryCorrect: false }]), { op: 'div', a: 21, b: 5 }]);
    expect(missed).toEqual([{ op: 'div', a: 20, b: 5 }]);
    const mul = { a: 1, b: 1, answer: 1, choices: [1, 2, 3] };
    const plan: Question[] = [mul, divisionQuestion(2, 3, rng), mul];
    markPrey(plan, missed, 1, rng, [2]);
    expect(plan[1].prey).toBeUndefined();
    markPrey(plan, missed, 1, rng, [2, 5]);
    expect(plan[1]).toMatchObject({ a: 20, b: 5, prey: true });
    expect(recordMissedFacts(missed, [plan[1]], [result])).toEqual([]);
  });
});

describe('四則の出題ブレンド', () => {
  const mastery = initialMastery();
  const progress = { ...DEFAULT_SANSU, recent: Array(5).fill(true) };
  const count = (plan: BattlePlan) => plan.questions.reduce((counts, q) => {
    counts[q.op ?? 'mul']++;
    return counts;
  }, { mul: 0, add: 0, sub: 0, div: 0 });

  it('けいさんデーは解禁前と解禁後でそれぞれ指定の12問になる', () => {
    const opts = { firstAdventure: false, dan: 5, sansu: { mode: 'normal', progress }, arithmeticVenue: 'calculation' } as const;
    expect(count(buildAdventure(mastery, rng, opts))).toEqual({ mul: 5, add: 4, sub: 3, div: 0 });
    expect(count(buildAdventure(mastery, rng, { ...opts, division }))).toEqual({ mul: 4, add: 2, sub: 2, div: 4 });
    const other = count(buildAdventure(mastery, rng, { ...opts, arithmeticVenue: 'dungeon', division }));
    expect(other).toMatchObject({ mul: 8, div: 1 });
    expect(other.add + other.sub).toBe(3);
  });

  it('通常のぼうけんは初回を守り、ふつうでは4〜5問、やさしいでは2問混ぜる', () => {
    const opts = { dan: 8, sansu: { mode: 'normal', progress }, division } as const;
    expect(count(buildAdventure(mastery, rng, { ...opts, firstAdventure: true }))).toEqual({ mul: 12, add: 0, sub: 0, div: 0 });
    expect(count(buildAdventure(mastery, rng, { ...opts, firstAdventure: false }))).toMatchObject({ mul: 7, div: 2 });
    expect(count(buildAdventure(mastery, rng, { ...opts, firstAdventure: false, sansu: { ...opts.sansu, progress: DEFAULT_SANSU } }))).toMatchObject({ mul: 8, div: 1 });
    expect(count(buildAdventure(mastery, rng, { ...opts, firstAdventure: false, sansu: { ...opts.sansu, mode: 'easy' } }))).toMatchObject({ mul: 10, div: 1 });
    expect(count(buildAdventure(mastery, rng, { ...opts, firstAdventure: false, sansu: { ...opts.sansu, mode: 'more' } }))).toMatchObject({ mul: 6, div: 2 });
    const oneWeak = Object.fromEntries(Object.entries(mastery).map(([b, fact]) => [b, { ...fact, level: +b === 9 ? 0 as const : 2 as const }]));
    expect(buildAdventure(oneWeak, rng, { ...opts, firstAdventure: false }).questions).toContainEqual(expect.objectContaining({ a: 8, b: 9 }));
  });
});

describe('わけるアタック', () => {
  const q = divisionQuestion(5, 4, rng);
  const enemy = { hp: 180, attack: 10, attackEvery: 5 };
  const plan = (enemies: BattlePlan['enemies']): BattlePlan => ({
    questions: [q, q], enemies, attackEvery: 5, difficulty: 'normal', dan: 5,
  });

  it('選んだ敵に100%、生きているほかの敵に50%ずつ与える', () => {
    const battle = createBattle('adventure', plan([{ ...enemy, minions: [enemy, enemy] }]));
    const { event } = answer({ ...battle, targetIndex: 1 }, 4);
    expect(event).toMatchObject({ type: 'hit', damage: 33, quotient: 4, aoe: true, moyaBreak: false });
    if (event.type !== 'hit') throw new Error('expected hit');
    expect(event.hits?.map((hit) => hit.hpBefore - hit.hpAfterAnswer)).toEqual([17, 33, 17]);
  });

  it('単体なら全員の追撃を1.5倍にして、チャージを1段階割る', () => {
    const battle = createBattle('adventure', plan([enemy]));
    const { state, event } = answer({ ...battle, team: { ...battle.team, pursuits: [4, 6] }, charge: 2 }, 4);
    expect(event).toMatchObject({ type: 'hit', damage: 33, quotient: 4, pursuit: [6, 9], moyaBreak: true });
    expect(state.charge).toBe(1);
  });
});
