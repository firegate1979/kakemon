import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OmiyageDiagram } from '../components/OmiyageDiagram';
import { ShareDiagram } from '../components/ShareDiagram';
import { CONTINENT_ORDER, FIRST_ISLAND_ORDER } from '../data/stages';
import { ParentMastery } from '../screens/ParentMastery';
import { useGame } from '../store/gameStore';
import { freshSave, mergeSave } from '../store/saveData';
import {
  advancedKey, answerLabel, correctChoice, freshAdvanced, isOmiyage, makeOmiyageQuestions, makeRemainderQuestions,
  OMIYAGE_KEYS, omiyageExpanded, omiyageQuestion, omiyageSteps, recordAdvanced, REMAINDER_KEYS, remainderChoice,
  remainderQuestion, remainderUnlocked, templeUnlocked,
} from './advanced';
import { answer, createBattle, currentQuestion } from './battle';
import { recordDivision } from './division';
import { initialFact, initialMastery } from './mastery';
import { buildTemple, resultsByDan, type BattlePlan } from './session';
import type { MasteryMap, QuestionResult } from './types';

const rng = () => 0.37;
const practiced = { ...initialFact(), level: 1 as const, seen: 1 };
const mastered = { ...practiced, level: 2 as const };
const stages = (dans: readonly number[]) => Object.fromEntries(dans.map((dan) => [dan, { unlocked: true, bossUnlocked: true, bossDefeated: true }]));
const result: QuestionResult = { op: 'div', b: 5, firstTryCorrect: true, usedHint: false };

describe('D3 あまりわり算', () => {
  it('requires all three automatic gates, excluding the separate division-by-ten row', () => {
    const save = freshSave();
    save.stages = stages(FIRST_ISLAND_ORDER);
    save.sansu = { ...save.sansu, level: 3 };
    save.divMasteryByDan = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [i + 1, Object.fromEntries(
      Array.from({ length: i === 6 ? 2 : 9 }, (_, j) => [j + 1, practiced]),
    )]));
    save.divMasteryByDan[10] = { 1: practiced };
    expect(remainderUnlocked(save)).toBe(false);
    save.divMasteryByDan[7]![3] = mastered;
    expect(remainderUnlocked(save)).toBe(true);
    save.sansu.level = 2;
    expect(remainderUnlocked(save)).toBe(false);
    save.fixedSansuLevel = 3;
    expect(remainderUnlocked(save)).toBe(true);
    save.stages[10].bossDefeated = false;
    expect(remainderUnlocked(save)).toBe(false);
  });

  it('offers unique nearby pairs and always checks both quotient and remainder', () => {
    for (const key of REMAINDER_KEYS) {
      const q = remainderQuestion(Math.floor(key / 100), key % 100, rng);
      expect(q.answer * q.b + q.remainder!).toBe(q.a);
      expect(q.answer).toBeGreaterThanOrEqual(1);
      expect(q.answer).toBeLessThanOrEqual(9);
      expect(q.remainder).toBeGreaterThan(0);
      expect(new Set(q.choices).size).toBe(3);
      expect(q.choices.filter((c) => c === correctChoice(q))).toHaveLength(1);
      for (const choice of q.choices) {
        const { quotient, remainder } = remainderChoice(choice);
        expect(quotient).toBeGreaterThanOrEqual(1);
        expect(quotient).toBeLessThanOrEqual(9);
        expect(remainder).toBeGreaterThanOrEqual(0);
        expect(remainder).toBeLessThan(q.b);
        expect(Math.abs(quotient - q.answer) + Math.abs(remainder - q.remainder!)).toBeLessThanOrEqual(1);
      }
    }
    const q = remainderQuestion(14, 5, rng);
    const initial = createBattle('adventure', { questions: [q], enemies: [{ hp: 100, attack: 10 }], attackEvery: 3 });
    expect(answer(initial, 23).event.type).toBe('miss');
    const hit = answer(initial, 24);
    expect(hit.event).toMatchObject({ type: 'hit', quotient: 2 });
    expect(hit.state.partnerGauge).toBe(2);
    expect(answerLabel(q)).toBe('2 あまり 4');
  });

  it('expands from ÷2–5 and records leftover facts separately', () => {
    const intro = makeRemainderQuestions({}, 400, rng);
    expect(intro).toHaveLength(90);
    expect(intro.every((q) => q.b <= 5)).toBe(true);
    const progress = Object.fromEntries(intro.slice(0, 63).map((q) => [advancedKey(q.a, q.b), practiced]));
    expect(makeRemainderQuestions(progress, 400, rng)).toHaveLength(324);
    const q = remainderQuestion(14, 5, rng);
    expect(recordDivision({}, [q], [result], 9)).toEqual({});
    expect(recordAdvanced(freshAdvanced(), [q], [result], 9).d3[1405]).toMatchObject({ level: 1, levelSession: 9 });
    const html = renderToStaticMarkup(createElement(ShareDiagram, { question: q }));
    expect(html.match(/class="share-tray"/g)).toHaveLength(5);
    expect(html.match(/class="share-block"/g)).toHaveLength(14);
    expect(html).toContain('👜 あまりポケット');
    expect(html).toContain('のこりが [ 4 ]');
    expect(html).toContain('2 あまり 4！');
  });
});

describe('M3 てっぺん神殿', () => {
  it('starts with 25 pairs and expands to all 81 with valid three-digit choices', () => {
    const intro = makeOmiyageQuestions({}, 81, rng);
    expect(intro).toHaveLength(25);
    expect(intro.every((q) => q.a <= 15 && q.b <= 15)).toBe(true);
    const progress: MasteryMap = Object.fromEntries(intro.slice(0, 18).map((q) => [advancedKey(q.a, q.b), mastered]));
    expect(omiyageExpanded(progress)).toBe(true);
    const latched = recordAdvanced({ ...freshAdvanced(), m3: progress }, [], [], 9);
    expect(latched.m3Full).toBe(true);
    expect(makeOmiyageQuestions({}, 81, rng, latched.m3Full)).toHaveLength(81);
    const full = makeOmiyageQuestions(progress, 81, rng);
    expect(new Set(full.map((q) => advancedKey(q.a, q.b)))).toEqual(new Set(OMIYAGE_KEYS));
    for (const q of full) {
      expect(q.answer).toBe(q.a * q.b);
      expect(new Set(q.choices).size).toBe(3);
      expect(q.choices).toContain(q.answer);
      expect(q.choices.every((x) => x >= 100 && x <= 361)).toBe(true);
    }
    expect(omiyageQuestion(19, 19, rng).answer).toBe(361);
  });

  it('shows both calculations and their combined total', () => {
    expect(omiyageSteps(13, 14)).toEqual({ leftOnes: 3, gift: 4, tens: 17, bundles: 170, onesProduct: 12, total: 182 });
    const html = renderToStaticMarkup(createElement(OmiyageDiagram, { question: omiyageQuestion(13, 14, rng) }));
    expect(html).toContain('(13 ＋ 4) × 10 ＝ <b>170</b>');
    expect(html).toContain('3 × 4 ＝ <b>12</b>');
    expect(html).toContain('170 ＋ 12 ＝ <b>182</b>');
  });

  it('gates the temple, uses advanced facts in its own battle and preserves island progression', () => {
    const original = useGame.getState();
    try {
      const save = freshSave();
      save.sansu = { ...save.sansu, level: 2 };
      save.stages = stages([19]);
      expect(templeUnlocked(save)).toBe(false);
      save.sansu = { ...save.sansu, level: 3 };
      expect(templeUnlocked(save)).toBe(true);
      save.sansu.level = 2;
      save.stages = stages(CONTINENT_ORDER);
      expect(templeUnlocked(save)).toBe(true);

      const early = { ...freshSave(), partner: 'fire' as const };
      useGame.setState({ save: early, screen: 'map' });
      useGame.getState().startBattle('adventure', { kind: 'temple' });
      expect(useGame.getState().screen).toBe('map');
      const markup = renderToStaticMarkup(createElement(ParentMastery, { save: early }));
      expect(markup).toContain('M3 おみやげ算・てっぺん神殿');
      expect(markup).toContain('D3 あまりわり算');
      useGame.getState().setAdvancedMode('m3', 'on');
      useGame.getState().setAdvancedMode('d3', 'on');
      useGame.getState().celebrateAdvanced('d3');
      useGame.getState().celebrateAdvanced('m3');
      useGame.getState().startBattle('adventure', { kind: 'temple' });
      expect(useGame.getState().screen).toBe('battle');
      const plan = buildTemple(initialMastery(), rng, {
        dan: 19, advanced: { m3: {}, d3: {} },
        sansu: { mode: 'normal', progress: early.sansu },
      });
      expect(plan.questions.filter(isOmiyage)).toHaveLength(9);
      expect(plan.questions.filter((q) => q.level === 4)).toHaveLength(2);
      expect(plan.questions.filter((q) => q.remainder !== undefined)).toHaveLength(1);
      let battle = createBattle('adventure', { ...plan, difficulty: 'easy' });
      while (!battle.finished) battle = answer(battle, correctChoice(currentQuestion(battle))).state;
      expect(resultsByDan(battle.questions, battle.results, 19).size).toBe(0);
      useGame.getState().completeBattle(battle, 30);
      const after = useGame.getState().save;
      expect(after.currentDan).toBe(early.currentDan);
      expect(after.stages).toEqual(early.stages);
      expect(after.medals - early.medals).toBeGreaterThanOrEqual(15);
      expect(after.medals - early.medals).toBeLessThanOrEqual(16);
      expect(after.advanced).toMatchObject({ templeCleared: true, templeCelebrated: true, d3Celebrated: true });
      expect(Object.keys(after.advanced.m3)).toHaveLength(9);
      useGame.getState().setAdvancedMode('m3', 'off');
      useGame.getState().setAdvancedMode('d3', 'off');
      expect(templeUnlocked(useGame.getState().save)).toBe(false);
      expect(remainderUnlocked(useGame.getState().save)).toBe(false);
      expect(mergeSave(useGame.getState().save).advanced.templeCleared).toBe(true);
    } finally {
      useGame.setState(original);
    }
  });

  it('replaces a question only after the party reaches the scheduled deep floor', () => {
    const q = omiyageQuestion(13, 14, rng);
    const base = { a: 19, b: 1, answer: 19, choices: [19, 38, 57] };
    const plan: BattlePlan = {
      questions: Array(12).fill(base), enemies: Array(12).fill({ hp: 1, attack: 1 }),
      attackEvery: 3, deepQuestions: { 6: q },
    };
    let battle = createBattle('adventure', plan);
    for (let i = 0; i < 5; i++) {
      expect(currentQuestion(battle)).toBe(base);
      battle = answer(battle, 19).state;
    }
    expect(battle.enemyIndex).toBe(5);
    expect(currentQuestion(battle)).toBe(q);
    expect(plan.questions[5]).toBe(base);
  });

  it('migrates old saves and cleans advanced settings and mastery keys', () => {
    const old = mergeSave({ saveVersion: 11, medals: 123, partner: 'water' });
    expect(old).toMatchObject({ medals: 123, partner: 'water', advanced: freshAdvanced() });
    const updated = mergeSave({
      ...old,
      advanced: { ...freshAdvanced(), d3Mode: 'on', m3Mode: 'off', templeCleared: true,
        m3: { 1314: mastered, 1310: mastered }, d3: { 1405: practiced, 1505: practiced } },
    });
    expect(updated.advanced).toEqual({
      ...freshAdvanced(), d3Mode: 'on', m3Mode: 'off', templeCleared: true,
      m3: { 1314: mastered }, d3: { 1405: practiced },
    });
  });
});
