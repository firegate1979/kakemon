import { describe, expect, it } from 'vitest';
import { rarityOf } from '../data/monsters';
import { stageOf } from '../data/stages';
import { freshSave } from '../store/saveData';
import { answer, createBattle } from './battle';
import { markPrey } from './battleBonuses';
import { guestFor, scoutDan } from './challenge';
import { divisionQuestion } from './division';
import { initialMastery } from './mastery';
import { makeQuestion } from './questions';
import { dueDans, isDue, recordReviewCare, reviewInterval, sosDans } from './reviewCare';
import { seededRng } from './rng';
import { recordSansu, sansuQuestion } from './sansu';
import { buildAdventure } from './session';
import { isMultiplication, type Question } from './types';

describe('四則ミックスと復習', () => {
  it('固定ステップを出題に使い、自動昇降格を止めても正答率を記録する', () => {
    const progress = { level: 0 as const, recent: [], atLevel: [] };
    const planFor = (mix: 'focus' | 'standard' | 'generous') => buildAdventure(initialMastery(), seededRng(47), {
      dan: 2, firstAdventure: false, division: { dans: [2, 5], mastery: {} },
      sansu: { mode: 'normal', progress, fixed: 5, mix },
    }).questions.filter((q) => !isMultiplication(q.op));
    expect(['focus', 'standard', 'generous'].map((mix) => planFor(mix as 'focus' | 'standard' | 'generous').length)).toEqual([1, 2, 4]);
    expect(planFor('generous').filter((q) => q.op === 'div')).toHaveLength(2);
    expect(planFor('generous').filter((q) => q.op !== 'div').map((q) => q.level)).toEqual([5, 5]);
    const results = Array.from({ length: 5 }, () => ({ op: 'add' as const, level: 0 as const, b: 2, firstTryCorrect: true, usedHint: false, elapsedMs: 1000 }));
    expect(recordSansu(progress, results).level).toBe(1);
    expect(recordSansu(progress, results, 0)).toMatchObject({ level: 0, byOp: { add: Array(5).fill(true) } });
  });

  it('7完走で最大2島のSOSを点灯し、復習した段と新規クリアを追跡する', () => {
    const save = freshSave();
    for (const dan of [1, 10, 5]) Object.assign(save.stages[dan], { unlocked: true, bossDefeated: true, graduationCelebrated: true });
    const questions = [makeQuestion(3, 3, seededRng(1), 3), divisionQuestion(2, 3, seededRng(2))];
    const results = questions.map((q) => ({ b: q.b, firstTryCorrect: true, usedHint: false }));
    for (let i = 0; i < 6; i++) save.reviewCare = recordReviewCare(save, save.masteryByDan, questions, results, true, null, null);
    expect(sosDans(save)).toEqual([]);
    save.reviewCare = recordReviewCare(save, save.masteryByDan, questions, results, false, null, null);
    expect(save.reviewCare.completed).toBe(6);
    save.reviewCare = recordReviewCare(save, save.masteryByDan, questions, results, true, 5, null);
    expect(dueDans(save)).toEqual([1, 10]);
    expect(sosDans(save)).toEqual([1, 10]);
    expect(save.reviewCare.lastPlayed).toEqual({ 2: 7, 3: 7, 5: 7 });
    save.reviewCare.lastPlayed[5] = 0;
    expect(dueDans(save)).toEqual([1, 10, 5]);
    expect(sosDans(save)).toEqual([1, 10]);
  });

  it('widens only after observed independent visits, and resets after one wrong answer', () => {
    const save = freshSave();
    Object.assign(save.stages[7], { unlocked: true, bossDefeated: true, graduationCelebrated: true });
    const facts = initialMastery();
    for (const fact of Object.values(facts)) Object.assign(fact, { level: 2, seen: 2, correct: 2 });
    save.masteryByDan[7] = facts;
    const questions = [makeQuestion(8, 3, seededRng(1), 7)];
    const correct = { b: 8, firstTryCorrect: true, usedHint: false };
    const checkInterval = (n: number) => {
      expect(reviewInterval(save.reviewCare, facts, 7)).toBe(n);
      save.reviewCare.completed = (save.reviewCare.lastPlayed[7] ?? 0) + n - 1;
      expect(isDue(save, 7)).toBe(false);
      save.reviewCare.completed++;
      expect(isDue(save, 7)).toBe(true);
    };
    const visit = (result = correct, completed = true) => {
      save.reviewCare = recordReviewCare(save, save.masteryByDan, questions, [result], completed, null, null);
    };
    checkInterval(7);
    visit({ ...correct, usedHint: true });
    checkInterval(7);
    visit();
    checkInterval(16);
    visit();
    checkInterval(35);
    visit({ ...correct, firstTryCorrect: false }, false);
    checkInterval(7);
    visit();
    checkInterval(16);
    visit();
    facts[1].seen = 0;
    checkInterval(7);
    expect(save.stages[7].bossDefeated).toBe(true);
  });

  it.each([undefined, 'dungeon', 'calculation'] as const)('九九と逆算の組を優先し、苦手割り算で上書きしない（%s）', (venue) => {
    const plan = buildAdventure(initialMastery(), seededRng(7), {
      dan: 6, firstAdventure: false, arithmeticVenue: venue,
      care: { dan: 2, mastery: initialMastery(), setbacks: [7] },
      division: { dans: [2, 5], mastery: {} },
      sansu: { mode: 'normal', progress: { level: 0, recent: [], atLevel: [] }, mix: 'generous' },
      prey: { history: [{ op: 'div', a: 45, b: 5 }], limit: 2 },
    });
    expect(plan.questions).toHaveLength(12);
    expect(plan.questions).toEqual(expect.arrayContaining([
      expect.objectContaining({ a: 2, b: 7, answer: 14 }),
      expect.objectContaining({ op: 'div', a: 14, b: 2, answer: 7 }),
    ]));
  });

  it('SOSはその段の九九9問と、解禁済みの逆算3問を出す', () => {
    const plan = buildAdventure(initialMastery(), seededRng(12), {
      dan: 2, firstAdventure: false, care: { dan: 2, mastery: initialMastery(), sos: true },
      division: { dans: [2, 5], mastery: {} },
    });
    expect(plan.questions.filter((q) => q.op === 'div').map((q) => q.b)).toEqual([2, 2, 2]);
    expect(new Set(plan.questions.filter((q) => isMultiplication(q.op)).map((q) => q.b)).size).toBe(9);
  });

  it('四則すべてで苦手式を再出題し、一発正解をボーナスに数える', () => {
    const rng = seededRng(5);
    const facts = [makeQuestion(2, 3, rng, 2), sansuQuestion('add', 0, 2, 3, rng), sansuQuestion('sub', 0, 7, 3, rng), divisionQuestion(2, 4, rng)];
    const questions = [makeQuestion(1, 3, rng, 2), ...facts, makeQuestion(9, 3, rng, 2)];
    markPrey(questions, facts, 4, rng, [2]);
    const plan = buildAdventure(initialMastery(), rng, { dan: 2, firstAdventure: false });
    let battle = createBattle('adventure', { ...plan, questions });
    for (const q of questions) battle = answer(battle, q.answer).state;
    expect(battle.results.filter((r) => r.preyCleared)).toHaveLength(4);
  });
});

describe('あいぼうと迷いかけモン', () => {
  const readySave = () => {
    const save = freshSave();
    for (let b = 1; b <= 6; b++) save.masteryByDan[1][b].level = 2;
    return save;
  };

  it('開放済みの次島へだけ、7問定着または10問一発＋はやうち4回で誘う', () => {
    const save = readySave();
    expect(scoutDan(save, 1, true, 12, 12)).toBeNull();
    save.stages[10].unlocked = true;
    expect(scoutDan(save, 1, true, 10, 3)).toBeNull();
    expect(scoutDan(save, 1, false, 10, 4)).toBeNull();
    expect(scoutDan(save, 1, true, 10, 4)).toBe(10);
    save.stages[1].bossDefeated = true;
    expect(scoutDan(save, 1, true, 9, 4)).toBeNull();
    save.masteryByDan[1][7].level = 2;
    expect(scoutDan(save, 1, false, 0, 0)).toBe(10);
  });

  it('12問目だけに次島の★1が出て、ヒント付き＆誤答してもノーダメージ', () => {
    const save = readySave();
    const rng = seededRng(9);
    const guest = guestFor(save, 1, rng)!;
    expect(guest.dan).toBe(10);
    expect(stageOf(10).wildIds).toContain(guest.id);
    expect(rarityOf(guest.id)).toBe(1);
    const plan = buildAdventure(save.masteryByDan[1], rng, { dan: 1, firstAdventure: false, guest });
    expect(plan.questions.slice(0, -1).every((q) => !q.guest && q.a === 1)).toBe(true);
    const last = plan.questions.at(-1) as Question;
    expect(last).toMatchObject({ a: 10, guest: guest.id });
    expect([1, 2, 5]).toContain(last.b);
    let battle = createBattle('adventure', plan);
    for (const q of plan.questions.slice(0, -1)) battle = answer(battle, q.answer).state;
    for (let i = 0; i < 3; i++) {
      const before = battle.partyHp;
      battle = answer(battle, last.choices.find((c) => c !== last.answer)!).state;
      expect(battle.partyHp).toBe(before);
    }
    battle = answer(battle, last.answer).state;
    expect(battle.results.at(-1)).toMatchObject({ usedHint: true, firstTryCorrect: false });
    expect(battle.finished).toBe(true);
  });
});
