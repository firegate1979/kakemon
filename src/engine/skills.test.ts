import { describe, expect, it } from 'vitest';
import { BOSS_IDS, LEGEND_IDS, MONS, PARTNER_KEYS, partnerMonId, PARTNERS, rarityOf, rolesOf, typeOf, WILD_IDS } from '../data/monsters';
import {
  activeField,
  answer,
  armSpecial,
  canUseAllySkill,
  createBattle,
  currentQuestion,
  selectTarget,
  targetEnemyIndex,
  useAllySkill,
  type BattleState,
  type HitEvent,
} from './battle';
import { initialMastery } from './mastery';
import { SOLO_TEAM, teamStats } from './party';
import { seededRng } from './rng';
import { unitOf } from './scale';
import { buildAdventure, type BattlePlan } from './session';
import { skillAoeBonusValue, skillChargeText, skillHealValue, skillOf, skillShortDesc, skillTierOf, type SkillKind } from './skills';

const byKindTier = (kind: SkillKind, tier: 1 | 2 | 3 | 4): string => {
  const pool = [...WILD_IDS, ...LEGEND_IDS];
  const found = pool.find((id) => rolesOf(id)[0]?.kind === kind && rarityOf(id) === tier);
  if (!found) throw new Error(`missing mon for ${kind} ★${tier}`);
  return found;
};

const hit = (s: BattleState) => {
  const r = answer(s, currentQuestion(s).answer);
  return { state: r.state, event: r.event as HitEvent };
};

const miss = (s: BattleState) => answer(s, currentQuestion(s).answer + 1);

const customPlan = (hpList: number[], attackList: number[], attackEvery = 2): BattlePlan => {
  const base = buildAdventure(initialMastery(), seededRng(3));
  const [hp0, ...restHp] = hpList;
  const [atk0, ...restAtk] = attackList;
  return {
    ...base,
    attackEvery,
    enemies: [
      {
        hp: hp0,
        attack: atk0,
        id: 'futago',
        type: 'みず',
        ...(restHp.length > 0
          ? {
              minions: restHp.map((hp, i) => ({
                hp,
                attack: restAtk[i] ?? 10,
                id: i === 0 ? 'hitoha' : 'potsun',
                type: 'くさ',
                minion: true,
                attackEvery,
              })),
            }
          : {}),
      },
    ],
  };
};

describe('アクティブスキル定義と★段階スケーリング', () => {
  it('全やせい・全ぬし・全でんせつはスキルを持ち、あいぼう・未知IDは null', () => {
    const playableMons = [...WILD_IDS, ...BOSS_IDS, ...LEGEND_IDS];
    expect(playableMons.length).toBe(185);
    for (const id of playableMons) {
      const sk = skillOf(id);
      expect(sk, id).not.toBeNull();
      expect(sk!.kind).toBe(rolesOf(id)[0].kind);
    }
    for (const key of PARTNER_KEYS) {
      expect(skillOf(partnerMonId(key, 1))).toBeNull();
      expect(skillOf(partnerMonId(key, 2))).toBeNull();
      expect(skillOf(partnerMonId(key, 3))).toBeNull();
    }
    expect(skillOf('not-a-monster')).toBeNull();
  });

  it('★が高いほど必要ゲージが少なくなり（5→4→3）、効果も強い（ぬしは ★3 相当）', () => {
    const atk1 = skillOf(byKindTier('atk', 1))!;
    const atk2 = skillOf(byKindTier('atk', 2))!;
    const atk3 = skillOf(byKindTier('atk', 3))!;
    const atk4 = skillOf(byKindTier('atk', 4))!;
    expect([atk1.maxGauge, atk2.maxGauge, atk3.maxGauge, atk4.maxGauge]).toEqual([5, 4, 3, 3]);
    expect([atk1.aoeBonus, atk2.aoeBonus, atk3.aoeBonus, atk4.aoeBonus]).toEqual([0, 5, 10, 20]);

    const hp1 = skillOf(byKindTier('hp', 1))!;
    const hp2 = skillOf(byKindTier('hp', 2))!;
    const hp3 = skillOf(byKindTier('hp', 3))!;
    expect([hp1.healAmount, hp2.healAmount, hp3.healAmount]).toEqual([30, 45, 60]);

    const def1 = skillOf(byKindTier('def', 1))!;
    const def2 = skillOf(byKindTier('def', 2))!;
    const def3 = skillOf(byKindTier('def', 3))!;
    expect(def1.barrierHits).toBe(1);
    expect(def2).toMatchObject({ barrierHits: 1, barrierHalfHits: 1 });
    expect(def3).toMatchObject({ barrierHits: 2, barrierHalfHits: 0 });

    const sp1 = skillOf(byKindTier('sp', 1))!;
    const sp2 = skillOf(byKindTier('sp', 2))!;
    const sp4 = skillOf(byKindTier('sp', 4))!;
    expect([sp1.extraHits, sp2.extraHits, sp4.extraHits]).toEqual([1, 2, 3]);

    expect(skillTierOf('gotchi')).toBe(3);
    expect(skillOf('gotchi')!.maxGauge).toBe(3);
  });

  it('島の単位（unitOf(dan)）に合わせて回復量・追撃ボーナス・説明文が変わる', () => {
    const hp3 = skillOf(byKindTier('hp', 3))!;
    expect(skillHealValue(hp3, unitOf(1))).toBe(24);
    expect(skillHealValue(hp3, unitOf(5))).toBe(60);
    expect(skillHealValue(hp3, unitOf(9))).toBe(108);

    const atk3 = skillOf(byKindTier('atk', 3))!;
    expect(skillAoeBonusValue(atk3, unitOf(1))).toBe(4);
    expect(skillAoeBonusValue(atk3, unitOf(5))).toBe(10);
    expect(skillShortDesc(atk3, unitOf(5))).toContain('+10');
    expect(skillChargeText(atk3)).toBe('いっぱつ 3かい で OK');
  });
});

describe('バトル中のスキルゲージ・誤操作防止・4系統の効果', () => {
  it('九九の まもりの 回復と バリア、しんわ編成でも こたえ・出題数・おぼえ度判定は 同じ', () => {
    const plan = customPlan([5000], [0], 10);
    const team = teamStats(['kukunokami', 'ryusei'], false, undefined, PARTNERS.fire.type);
    let battle = createBattle('adventure', plan, team);
    const solo = createBattle('adventure', plan, SOLO_TEAM);
    expect(battle.questions).toEqual(solo.questions);
    expect(battle.questions).toHaveLength(12);
    for (let i = 0; i < 3; i++) {
      const result = hit(battle);
      expect(result.event.damage).toBe(currentQuestion(battle).answer);
      expect(result.state.results.at(-1)).toMatchObject({ firstTryCorrect: true, usedHint: false });
      battle = result.state;
    }
    const use = useAllySkill({ ...battle, partyHp: 10 }, 0)!;
    expect(use.event).toMatchObject({ healed: 70, barrier: 2 });
    expect(use.state).toMatchObject({ partyHp: 80, barrier: 2 });
    expect(use.state.allySkills?.[0].gauge).toBe(0);
  });
  it('一発正解で仲間ゲージがたまり、やり直しでは増えない・スキルOK通知が出る', () => {
    const id1 = byKindTier('hp', 3); // maxGauge 3
    const id2 = byKindTier('atk', 1); // maxGauge 5
    const team = teamStats([id1, id2], true, undefined, PARTNERS.fire.type, unitOf(5));
    let s = createBattle('adventure', customPlan([5000], [0], 10), team);

    expect(canUseAllySkill(s, 0)).toBe(false);
    // やり直しでは増えない
    s = miss(s).state;
    s = hit(s).state;
    expect(s.allySkills![0].gauge).toBe(0);

    // 3回一発正解で slot 0 が満タン
    s = hit(s).state;
    s = hit(s).state;
    const r3 = hit(s);
    s = r3.state;
    expect(r3.event.skillJustReady).toEqual([0]);
    expect(s.allySkills![0].gauge).toBe(3);
    expect(s.allySkills![1].gauge).toBe(3);
    expect(canUseAllySkill(s, 0)).toBe(true);
    expect(canUseAllySkill(s, 1)).toBe(false);
  });

  it('❤ みんなで かいふく: 減った元気を回復・満タン時はゲージを消費しない（誤操作防止）', () => {
    const hpMon = byKindTier('hp', 2); // ★2 -> +45, maxGauge 4
    const team = teamStats([hpMon], true, undefined, PARTNERS.fire.type, unitOf(5));
    let s = createBattle('adventure', customPlan([5000], [40], 2), team);
    // 4回正解してゲージ4満タン（2, 4問目に敵攻撃40×2で元気減少）
    for (let i = 0; i < 4; i++) s = hit(s).state;
    const damagedHp = s.partyHp;
    expect(damagedHp).toBeLessThan(team.maxHp);

    const used = useAllySkill(s, 0)!;
    expect(used.event.action).toBe('triggered');
    expect(used.event.healed).toBe(Math.min(45, team.maxHp - damagedHp));
    expect(used.state.partyHp).toBe(Math.min(team.maxHp, damagedHp + 45));
    expect(used.state.allySkills![0].gauge).toBe(0);
    expect(used.state.skillsUsed).toBe(1);

    // 満タン状態で回復タップ → noop（ゲージ消費なし）
    const full = { ...used.state, partyHp: team.maxHp, allySkills: [{ ...used.state.allySkills![0], gauge: 4 }] };
    const noop = useAllySkill(full, 0)!;
    expect(noop.event.action).toBe('noop');
    expect(noop.state.allySkills![0].gauge).toBe(4);
    expect(noop.state.skillsUsed).toBe(used.state.skillsUsed);
  });

  it('🛡 てっぺきバリア: 次の攻撃を完全防御・半減防御でき、発動中に重複消費しない', () => {
    const defMon = byKindTier('def', 2); // ★2 -> 1回完全 + 1回半減, maxGauge 4
    const team = teamStats([defMon], false, undefined, PARTNERS.fire.type, unitOf(5));
    let s = createBattle('adventure', customPlan([5000], [0], 5), team);
    for (let i = 0; i < 4; i++) s = hit(s).state;

    const b1 = useAllySkill(s, 0)!;
    expect(b1.event.action).toBe('triggered');
    expect(b1.state).toMatchObject({ barrier: 1, barrierHalf: 1 });
    expect(b1.state.allySkills![0].gauge).toBe(0);

    // すでにバリア中なら noop（ゲージそのまま）
    const dupState = { ...b1.state, allySkills: [{ ...b1.state.allySkills![0], gauge: 4 }] };
    const noop = useAllySkill(dupState, 0)!;
    expect(noop.event.action).toBe('noop');
    expect(noop.state.allySkills![0].gauge).toBe(4);

    // 攻撃 30 を 1回目＝完全防御(0), 2回目＝半減防御(15) で受け止める
    let battle = {
      ...b1.state,
      attackEvery: 1,
      enemies: [{ ...b1.state.enemies[0], attack: 30 }],
    };
    const atk1 = hit(battle);
    expect(atk1.event.attack).toMatchObject({ damage: 0, barrierBlocked: true });
    expect(atk1.state).toMatchObject({ partyHp: b1.state.partyHp, barrier: 0, barrierHalf: 1 });

    const atk2 = hit(atk1.state);
    expect(atk2.event.attack).toMatchObject({ barrierHalved: true });
    expect(atk2.event.attack!.damage).toBeLessThan(30);
    expect(atk2.state).toMatchObject({ barrier: 0, barrierHalf: 0 });
  });

  it('⚔ ぜんたいアタック: 構え/解除トグルができ、次の正解で敵全員を同時攻撃＋追撃する', () => {
    const atkMon = byKindTier('atk', 3); // ★3 -> +10 bonus, maxGauge 3
    const team = teamStats([atkMon], true, undefined, PARTNERS.fire.type, unitOf(5));
    let s = createBattle('boss', customPlan([500, 300, 300], [5, 5, 5], 10), team);
    for (let i = 0; i < 3; i++) s = hit(s).state;

    // 構え → 解除 → もういちど構え
    const armed = useAllySkill(s, 0)!;
    expect(armed.event.action).toBe('armed');
    expect(armed.state.allySkills![0].armed).toBe(true);
    const unarmed = useAllySkill(armed.state, 0)!;
    expect(unarmed.event.action).toBe('unarmed');
    expect(unarmed.state.allySkills![0].armed).toBe(false);
    expect(unarmed.state.allySkills![0].gauge).toBe(3);

    const reArmed = useAllySkill(unarmed.state, 0)!.state;
    const beforeHp = activeField(reArmed).map((e) => e.hp);
    const r = hit(reArmed);
    expect(r.event.aoe).toBe(true);
    expect(r.event.hits).toHaveLength(3);
    expect(r.event.skillsFired).toEqual([0]);
    expect(r.state.allySkills![0]).toMatchObject({ gauge: 0, armed: false });
    // 大きなダメージ数字は答えそのまま
    expect(r.event.damage).toBe(currentQuestion(reArmed).answer);
    // 全3体の HP が答え + 追撃 + ボーナスぶん減っている
    const afterHp = activeField(r.state).map((e) => e.hp);
    for (let i = 0; i < 3; i++) {
      expect(afterHp[i]).toBeLessThan(beforeHp[i]);
      expect(r.event.hits![i].skillBonus).toBe(10);
    }
  });

  it('✨ パワーチャージ: 次の正解が連続ヒットになり、ひっさつと重ねることもできる', () => {
    const spMon = byKindTier('sp', 3); // ★3 -> +2ヒット, maxGauge 3
    const team = teamStats([spMon], true, undefined, PARTNERS.fire.type, unitOf(5));
    let s = createBattle('boss', customPlan([3000], [5], 10), team);
    for (let i = 0; i < 3; i++) s = hit(s).state;

    const armed = useAllySkill(s, 0)!.state;
    const r = hit(armed);
    expect(r.event.special).toEqual({ kind: 'skill', hits: 3 });
    expect(r.event.damage).toBe(currentQuestion(armed).answer);
    expect(r.event.hpBefore - r.event.hpAfterAnswer).toBe(currentQuestion(armed).answer * 3);
    expect(r.state.allySkills![0]).toMatchObject({ gauge: 0, armed: false });

    // あいぼう ひっさつ + パワーチャージの重ねがけ（★5たまるまで）
    let s2 = createBattle('boss', customPlan([5000], [5], 10), team);
    for (let i = 0; i < 5; i++) s2 = hit(s2).state;
    s2 = armSpecial(s2);
    s2 = useAllySkill(s2, 0)!.state;
    const rCombo = hit(s2);
    expect(rCombo.event.special).toEqual({ kind: 'special', hits: team.specialHits + 2 });
  });

  it('学習の芯不変: スキル発動ややり直しでも 大きな数字=答え・やり直しメダル0・おぼえ度不変', () => {
    const atkMon = byKindTier('atk', 4);
    const spMon = byKindTier('sp', 4);
    const team = teamStats([atkMon, spMon], true, undefined, PARTNERS.water.type, unitOf(5));
    let s = createBattle('boss', customPlan([5000, 5000], [0, 0], 10), team);
    for (let i = 0; i < 3; i++) s = hit(s).state;

    s = useAllySkill(s, 0)!.state; // ⚔
    s = useAllySkill(s, 1)!.state; // ✨
    // わざと1回まちがえてから正解
    s = miss(s).state;
    const qNow = currentQuestion(s);
    const medalsBefore = s.medalsEarned;
    const r = hit(s);
    expect(r.event.damage).toBe(qNow.answer);
    expect(r.event.retry).toBe(true);
    expect(r.event.medals).toBe(0);
    expect(r.state.medalsEarned).toBe(medalsBefore);
    expect(r.state.results.at(-1)).toEqual({ b: qNow.b, firstTryCorrect: false, usedHint: false });
    // ターゲット切替しても出題・results は変わらない
    const sTarget = selectTarget(r.state, 1);
    expect(targetEnemyIndex(sTarget)).toBe(1);
    expect(currentQuestion(sTarget)).toEqual(currentQuestion(r.state));
  });

  it('パーティ全員のHPや味方ステータスに合わせて teamStats が allyIds を正しく保持する', () => {
    expect(SOLO_TEAM.allyIds).toBeUndefined();
    const withPartner = teamStats(['ryusei', 'koinobon'], true, undefined, 'ほのお', 5);
    expect(withPartner.allyIds).toEqual(['ryusei', 'koinobon']);
    expect(MONS['ryusei'].name).toBeTruthy();
    expect(typeOf('ryusei')).toBe('ほのお');
  });
});

it('★5をパーティに入れると開幕のスキルゲージが1つたまる', () => {
  const plan = { ...customPlan([5000], [0]), gaugeStart: 0 };
  const team = teamStats(['honootori', 'ryusei'], false, undefined, PARTNERS.fire.type);
  const opening = createBattle('adventure', plan, team);
  expect(opening.gauge).toBe(1);
  expect(opening.partnerGauge).toBe(1);
  expect(opening.allySkills?.map((skill) => skill.gauge)).toEqual([1, 1]);
  const regular = createBattle('adventure', plan, teamStats(['ryusei'], false, undefined, PARTNERS.fire.type));
  expect(regular.allySkills?.[0]?.gauge).toBe(0);
  expect(opening.questions).toEqual(regular.questions);
});
