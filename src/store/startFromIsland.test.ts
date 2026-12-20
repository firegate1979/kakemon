import { beforeEach, describe, expect, it } from 'vitest';
import { merge3 } from '../cloud/merge3';
import { kakeRules } from '../cloud/kakeCloud';
import { divisionUnlocked } from '../engine/division';
import { isGraduated } from '../engine/challenge';
import { QUEST_STEPS, SUGOROKU_GOAL } from '../engine/quest';
import { MULTIPLIERS } from '../engine/types';
import { useGame } from './gameStore';
import { freshSave } from './saveData';

describe('startFromIsland', () => {
  beforeEach(() => {
    const base = freshSave();
    base.partner = 'fire';
    useGame.setState({ save: base, replay: null, screen: 'home' });
  });

  it('marks 1, 10, 5 cleared/graduated and sets currentDan to 2 without losing monsters/medals', () => {
    const s = useGame.getState().save;
    useGame.setState({
      save: {
        ...s,
        medals: 320,
        totalMedals: 500,
        collection: { m01: { seen: true, count: 3, shiny: false, kizuna: 0 } },
        party: ['m01'],
        familyResetEpoch: 2,
        masteryByDan: {
          ...s.masteryByDan,
          1: {
            ...s.masteryByDan[1],
            3: { seen: 4, correct: 3, wrong: 1, level: 1, levelSession: 2 },
          },
        },
      },
    });

    const ok = useGame.getState().startFromIsland(2);
    expect(ok).toBe(true);

    const next = useGame.getState().save;
    expect(next.currentDan).toBe(2);
    expect(next.familyResetEpoch).toBe(2);
    expect(next.medals).toBe(320);
    expect(next.totalMedals).toBe(500);
    expect(next.collection.m01?.count).toBe(3);
    expect(next.party).toEqual(['m01']);

    for (const dan of [1, 10, 5]) {
      expect(next.stages[dan]).toMatchObject({
        unlocked: true,
        adventureStarted: true,
        wall3: true,
        wall6: true,
        bossUnlocked: true,
        bossDefeated: true,
        graduationCelebrated: true,
        questBest: QUEST_STEPS,
        sugorokuNode: SUGOROKU_GOAL,
      });
      expect(isGraduated(next, dan)).toBe(true);
      expect(next.introDans).toContain(dan);
      for (const b of MULTIPLIERS) {
        expect(next.masteryByDan[dan][b].level).toBe(2);
      }
    }

    // Existing answer statistics preserved (not fabricated)
    expect(next.masteryByDan[1][3]).toMatchObject({ seen: 4, correct: 3, wrong: 1, level: 2, levelSession: 2 });
    expect(next.masteryByDan[5][1]).toMatchObject({ seen: 0, correct: 0, wrong: 0, level: 2 });

    // Target island 2 is unlocked, not defeated yet
    expect(next.stages[2].unlocked).toBe(true);
    expect(next.stages[2].bossDefeated).toBe(false);
    expect(divisionUnlocked(next.stages)).toBe(false);

    // Defeating 2の段's boss now unlocks division!
    const afterBoss2 = { ...next.stages, 2: { ...next.stages[2], bossDefeated: true } };
    expect(divisionUnlocked(afterBoss2)).toBe(true);
  });

  it('grants one-time starter departure bonus when totalMedals < 150 and guards against double grant', () => {
    expect(useGame.getState().startFromIsland(2)).toBe(true);
    const first = useGame.getState().save;
    expect(first.medals).toBe(150);
    expect(first.totalMedals).toBe(150);
    expect(first.islandCommandReceipts).toContain('starter-skip-bonus-v1');

    // Calling again (even on a later island) must NOT grant bonus again
    useGame.setState({ save: { ...first, medals: 20, totalMedals: 100 } });
    expect(useGame.getState().startFromIsland(3)).toBe(true);
    const second = useGame.getState().save;
    expect(second.medals).toBe(20);
    expect(second.totalMedals).toBe(100);
    expect(second.currentDan).toBe(3);
  });

  it('propagates cleanly through cloud v2 merge3 to another device', () => {
    const shadow = useGame.getState().save;
    useGame.getState().startFromIsland(2);
    const updated = useGame.getState().save;
    const otherDevice = { ...shadow };

    const merged = merge3(shadow, otherDevice, updated, { rules: kakeRules, preferLocal: false });
    expect(merged.currentDan).toBe(2);
    for (const dan of [1, 10, 5]) {
      expect(merged.stages[dan].bossDefeated).toBe(true);
      expect(merged.stages[dan].graduationCelebrated).toBe(true);
      expect(merged.masteryByDan[dan][1].level).toBe(2);
    }
    expect(merged.stages[2].unlocked).toBe(true);
    expect(merged.medals).toBe(150);
    expect(merged.totalMedals).toBe(150);
    expect(merged.islandCommandReceipts).toContain('starter-skip-bonus-v1');
    expect(merged.familyResetEpoch).toBe(shadow.familyResetEpoch);
  });
});
