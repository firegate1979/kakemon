import { describe, expect, it } from 'vitest';
import { STAGE_ORDER, stageOf } from '../data/stages';
import { rolesOf } from '../data/monsters';
import { activeField, answer, armPartnerSkill, createBattle, selectTarget } from './battle';
import { roleOf } from './party';
import { learnedPartnerSkills } from './partnerSkills';
import { islandPower } from './scale';
import { scaleEnemyForIsland, type BattlePlan } from './session';
import { skillOf } from './skills';

const question = { a: 4, b: 3, answer: 12, choices: [12, 16, 20] };
const foe = { hp: 999, attack: 0 };
const plan: BattlePlan = {
  questions: Array.from({ length: 12 }, () => question),
  enemies: [{ ...foe, minions: [foe, foe] }],
  attackEvery: 99,
};

describe('島が進むと、同じ段の単位で比べた敵と仲間が強くなる', () => {
  it('島順を使い、おともも同じ倍率になる', () => {
    expect(STAGE_ORDER.slice(0, 10).map(islandPower)).toEqual([1, 1, 1, 1.05, 1.05, 1.05, 1.05, 1.10, 1.10, 1.10]);
    const enemy = { hp: 100, attack: 20, minions: [{ hp: 40, attack: 10 }] };
    expect(scaleEnemyForIsland(enemy, 1)).toEqual(enemy);
    expect(scaleEnemyForIsland(enemy, 10)).toMatchObject({ hp: 105, attack: 21 });
    expect(scaleEnemyForIsland(enemy, 9)).toEqual({ hp: 110, attack: 22, minions: [{ hp: 44, attack: 11 }] });
  });

  it('ぬしの基礎パワーとスキルは出身の島で決まる', () => {
    const early = stageOf(5).bossId!;
    const late = stageOf(9).bossId!;
    expect(rolesOf(late)).toEqual(rolesOf(early));
    for (const kind of ['atk', 'hp', 'def'] as const) expect(roleOf(late, kind)).toBeGreaterThan(roleOf(early, kind));
    expect(skillOf(late)!.aoeBonus).toBeGreaterThan(skillOf(early)!.aoeBonus);
  });
});

describe('あいぼうのわざ', () => {
  it('0・3・5島で習得し、共通ゲージは一発正解で増えて8で止まる', () => {
    expect([0, 1, 2, 3, 4, 5, 10].map((clears) => learnedPartnerSkills(clears).map((skill) => skill.cost)))
      .toEqual([[3], [3], [3], [3, 5], [3, 5], [3, 5, 8], [3, 5, 8]]);
    let state = createBattle('adventure', plan);
    expect(armPartnerSkill(state, 'quick')).toBe(state);
    state = answer(answer(state, 16).state, 12).state;
    expect(state.partnerGauge).toBe(0);
    for (let i = 0; i < 9; i++) state = answer(state, 12).state;
    expect(state.partnerGauge).toBe(8);
    expect(armPartnerSkill(state, 'burst')).toBe(state);
  });

  it.each([
    ['quick', 3, [0, 24, 0]],
    ['sweep', 5, [12, 12, 12]],
    ['burst', 8, [0, 72, 0]],
  ] as const)('%s の消費とダメージ', (skill, cost, damage) => {
    const state = selectTarget(createBattle('adventure', { ...plan, gaugeStart: 8 }, undefined, 5), 1);
    const armed = armPartnerSkill(state, skill);
    expect(armed.partnerGauge).toBe(8 - cost);
    expect(armPartnerSkill(armed, 'quick')).toBe(armed);
    const miss = answer(armed, 16).state;
    expect(miss.partnerArmed).toBe(skill);
    const { event, state: after } = answer(miss, 12);
    expect(event).toMatchObject({ damage: 12, medals: 0, partnerSkill: skill });
    expect(activeField(after).map((enemy) => foe.hp - enemy.hp)).toEqual(damage);
    expect(after.partnerArmed).toBe(null);
    expect(after.partnerGauge).toBe(8 - cost);
  });
});
