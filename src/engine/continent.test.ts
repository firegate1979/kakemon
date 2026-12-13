import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BlockDiagram } from '../components/BlockDiagram';
import { MapScreen } from '../screens/MapScreen';
import * as gameStore from '../store/gameStore';
import { useGame } from '../store/gameStore';
import { freshSave, mergeSave, stageProgress } from '../store/saveData';
import { KIWAMI_RECIPES } from './kiwami';
import { initialMastery } from './mastery';
import { makeQuestion } from './questions';
import { buildAdventure, buildBoss } from './session';
import { MULTIPLIERS } from './types';
import { answer, armSpecial, armPartnerSkill, canArm, canUseAllySkill, createBattle, currentQuestion, useAllySkill } from './battle';
import { teamStats } from './party';
import { seededRng } from './rng';
import { buildWall } from './wall';
import { unitOf } from './scale';

const fixed = () => 0.4;
const mastered = Object.fromEntries(MULTIPLIERS.map((b) => [b, { ...initialMastery()[b], level: 2 as const }]));

describe('でんせつの たいりく', () => {
  it('11〜19のだんは ×1〜×9。171まで 選択肢と ダメージが つながる', () => {
    for (let dan = 11; dan <= 19; dan++) {
      const plan = buildBoss(fixed, { dan });
      expect(plan.questions.map((q) => q.b).sort()).toEqual(MULTIPLIERS);
      for (const b of MULTIPLIERS) {
        const q = makeQuestion(b, 4, fixed, dan);
        expect(q.answer).toBe(dan * b);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
        expect(q.choices.every((choice) => choice >= dan && choice <= dan * 9)).toBe(true);
      }
    }
    const q = makeQuestion(9, 4, fixed, 19);
    const battle = createBattle('boss', { ...buildBoss(fixed, { dan: 19 }), questions: [q] });
    expect(answer(battle, 171).event).toMatchObject({ damage: 171 });
  });

  it('11のしまは 11の 9問と、9のだんから 3問を おさらい', () => {
    const { questions } = buildAdventure(mastered, fixed, { dan: 11, firstAdventure: false, review: { dan: 9, mastery: mastered } });
    expect(questions.filter((q) => q.a === 11).map((q) => q.b).sort()).toEqual(MULTIPLIERS);
    expect(questions.filter((q) => q.a === 9)).toHaveLength(3);
  });

  it.each([12, 15, 13, 14, 16, 18, 17, 19])('%sのしまは そだったパーティで かべと リベンジの ぬしを こえられる', (dan) => {
    const suggestedAllies: Partial<Record<number, string>> = { 13: 'gurenoh', 14: 'sasarion', 16: 'gurenoh', 18: 'uzumaking', 17: 'sasarion', 19: 'karyutei' };
    const allies = [suggestedAllies[dan] ?? 'uzumaking', 'sunraio'];
    for (const tile of [3, 6, 7] as const) {
      let wins = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const rng = seededRng(seed);
        const team = teamStats(allies, 3, undefined, 'みず', unitOf(dan),
          { weapon: 'rainbow-sword', shield: 'light-shield', charm: 'revive' }, Object.fromEntries(allies.map((id) => [id, 5])));
        let battle = createBattle('boss', buildWall(rng, { dan, tile, losses: tile === 7 ? 1 : 0 }), team, 10);
        for (let n = 0; !battle.finished && n < 100; n++) {
          for (const [slot, skill] of (battle.allySkills ?? []).entries()) {
            if (!canUseAllySkill(battle, slot) || skill.armed || (skill.kind === 'hp' && battle.partyHp > team.maxHp * 0.72)) continue;
            battle = useAllySkill(battle, slot)?.state ?? battle;
          }
          if (battle.partnerGauge >= 8) battle = armPartnerSkill(battle, 'burst');
          if (canArm(battle)) battle = armSpecial(battle);
          const correct = currentQuestion(battle).answer;
          const wrong = !battle.misses && rng() > 0.85;
          battle = answer(battle, wrong ? correct + 1 : correct, { elapsedMs: rng() < 0.4 ? 2000 : 8000, quickThresholdMs: 4000 }).state;
        }
        wins += Number(battle.won === true);
      }
      expect(wins, `wall ${tile}`).toBeGreaterThanOrEqual(14);
    }
  });

  it('12×7の ヒントで 70と14を べつの 色に ならべる', () => {
    const html = renderToStaticMarkup(createElement(BlockDiagram, { rows: 7, cols: 12, labels: true }));
    expect(html).toContain('10×7 と 2×7 に わける');
    expect(html.match(/background:#ffb957/g)).toHaveLength(70);
    expect(html.match(/background:#4dc3ff/g)).toHaveLength(14);
    expect(html).toContain('>84</span>');
  });

  it('古いセーブのぬし撃破から次の島を復元でき、保護者も新しい島を直接開ける', () => {
    const save = freshSave();
    useGame.setState({ save: mergeSave({ ...save, partner: 'fire', stages: { ...save.stages, 9: { unlocked: true, bossUnlocked: true, bossDefeated: true } } }) });
    expect(stageProgress(useGame.getState().save, 11)).toMatchObject({ unlocked: true, bossDefeated: false });
    expect(useGame.getState().unlockIsland(12)).toBe(true);
    expect(useGame.getState().unlockIsland(15)).toBe(true);
    const migrated = mergeSave({ ...save, currentDan: 15, stages: { ...save.stages, 15: { unlocked: true, bossUnlocked: true, bossDefeated: true, bossMarks: 2 } } });
    expect(migrated.currentDan).toBe(15);
    expect(stageProgress(migrated, 15).bossMarks).toBe(2);
    expect(stageProgress(migrated, 13).unlocked).toBe(true);
    expect(stageProgress(migrated, 14).unlocked).toBe(false);
    useGame.setState({ save: migrated });
    expect(useGame.getState().unlockIsland(14)).toBe(true);
    expect(useGame.getState().unlockIsland(16)).toBe(true);
    for (const dan of [18, 17, 19]) expect(useGame.getState().unlockIsland(dan)).toBe(true);
    const fromPhase4C = mergeSave({ ...save, partner: 'fire', partnerStage: 2,
      stages: { ...save.stages, 16: { unlocked: true, bossUnlocked: true, bossDefeated: true } } });
    expect(fromPhase4C.partnerStage).toBe(3);
    expect(stageProgress(fromPhase4C, 18).unlocked).toBe(true);
    expect(stageProgress(fromPhase4C, 17).unlocked).toBe(false);
  });

  it('ちずは今いる地域を開き、たいりくの9島が 地図に ならぶ', () => {
    const renderMap = (currentDan: number) => {
      const state = { ...useGame.getState(), save: { ...freshSave(), currentDan } };
      const hook = vi.spyOn(gameStore, 'useGame').mockImplementation((selector) => selector(state));
      try {
        return renderToStaticMarkup(createElement(MapScreen));
      } finally {
        hook.mockRestore();
      }
    };
    const first = renderMap(1);
    expect(first).toContain('aria-pressed="true">はじまりの しまじま');
    expect(first.match(/class="world-map-node"/g)).toHaveLength(10);
    const continent = renderMap(11);
    expect(continent).toContain('aria-pressed="true">でんせつの たいりく');
    expect(continent.match(/class="world-map-node"/g)).toHaveLength(9);
    expect(continent).not.toContain("じゅんびちゅう");
  });

  it.each(KIWAMI_RECIPES)('$dan のきわみは 同じ島の★4・おぼえ度・しるしを照合し、保存と取り消しができる', ({ dan, base, target }) => {
    const save = freshSave();
    const boss = { unlocked: true, bossUnlocked: true, bossDefeated: true, bossMarks: 3 };
    const collection = { [base]: { count: 1, kizuna: 0, shiny: true, seen: true } };
    const ready = { ...save, collection, stages: { ...save.stages, [dan]: boss }, masteryByDan: { ...save.masteryByDan, [dan]: mastered } };
    const attempt = () => useGame.getState().evolveKiwamiMon(target);
    useGame.setState({ save: { ...ready, collection: {} } });
    expect(attempt()).toBe(false);
    useGame.setState({ save: { ...ready, masteryByDan: { ...ready.masteryByDan, [dan]: initialMastery() } } });
    expect(attempt()).toBe(false);
    useGame.setState({ save: { ...ready, stages: { ...ready.stages, [dan]: { ...boss, bossMarks: 2 }, 9: boss } } });
    expect(attempt()).toBe(false);
    useGame.setState({ save: ready });
    expect(attempt()).toBe(true);
    expect(attempt()).toBe(false);
    const restored = mergeSave(useGame.getState().save);
    expect(restored.collection[target]).toMatchObject({ count: 1, shiny: true });
    expect(restored.collection[base]).toEqual(collection[base]);
    expect(restored.stages[dan].bossMarks ?? 0).toBe(0);
    expect(restored.lastFusion?.kiwami).toBe(true);
    useGame.setState({ save: restored });
    expect(useGame.getState().undoLastFusion()).toBe(true);
    expect(useGame.getState().save.stages[dan].bossMarks).toBe(3);
    expect(useGame.getState().save.collection[target].count).toBe(0);
  });
});
