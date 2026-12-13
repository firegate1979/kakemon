import { describe, expect, it } from 'vitest';
import { PARTNERS, rarityOf, rolesOf, typeOf, type PartnerKey } from '../data/monsters';
import { stageOf } from '../data/stages';
import {
  activeField,
  answer,
  armSpecial,
  canArm,
  canUseAllySkill,
  chargeUp,
  createBattle,
  currentQuestion,
  enemyOrbsLit,
  orbsLit,
  selectTarget,
  targetEnemyIndex,
  useAllySkill,
  waveRemainingHp,
  type BattleState,
  type HitEvent,
} from './battle';
import { DUNGEON_MULTI_FLOOR, DUNGEON_TIERS, dungeonWaveSize } from './dungeon';
import { initialMastery } from './mastery';
import { SOLO_TEAM, teamStats } from './party';
import { seededRng } from './rng';
import { unitOf } from './scale';
import { buildAdventure, hpUnitOf, type BattlePlan } from './session';
import { buildWall, wallBase, wallEnemy } from './wall';
import { freshSave, mergeSave } from '../store/saveData';

const hit = (s: BattleState) => {
  const r = answer(s, currentQuestion(s).answer);
  return { state: r.state, event: r.event as HitEvent };
};

const miss = (s: BattleState) => answer(s, currentQuestion(s).answer + 1);

const smartAid = (s0: BattleState): BattleState => {
  let s = s0;
  const field = activeField(s);
  const skills = s.allySkills ?? [];
  const hasAoe = skills.some((sk) => sk.kind === 'atk');
  const minionAlive = field.findIndex((e, i) => i > 0 && e.hp > 0);
  if (!hasAoe && minionAlive > 0 && !canArm(s) && !s.armed) s = selectTarget(s, minionAlive);
  else if (field[0]?.hp > 0) s = selectTarget(s, 0);
  for (let i = 0; i < skills.length; i++) {
    if (!canUseAllySkill(s, i) || skills[i].armed) continue;
    if (skills[i].kind === 'hp' && s.partyHp > s.team.maxHp * 0.72) continue;
    const res = useAllySkill(s, i);
    if (res && res.event.action !== 'noop') s = res.state;
  }
  if (canArm(s)) s = armSpecial(s);
  return s;
};

describe('複数体の敵（おおモヤ・ぬし・ダンジョン後半・通常マス単体）', () => {
  it('ふつうの ぼうけんマスは 従来どおり いつも 1体', () => {
    const plan = buildAdventure(initialMastery(), seededRng(1), { dan: 5 });
    expect(plan.enemies).toHaveLength(12);
    for (let i = 0; i < plan.enemies.length; i++) {
      expect(plan.enemies[i].minions).toBeUndefined();
    }
    const s = createBattle('adventure', plan, SOLO_TEAM);
    expect(activeField(s)).toHaveLength(1);
  });

  it('島と壁に応じておともが解禁され、合計HP予算を分ける', () => {
    const waves = [
      [1, [1, 1, 1]], [10, [1, 1, 1]], [5, [2, 2, 2]], [2, [2, 2, 2]],
      [3, [2, 2, 2]], [4, [2, 2, 2]], [6, [2, 3, 2]], [7, [2, 3, 3]],
      [8, [2, 3, 3]], [9, [2, 3, 3]], [11, [2, 3, 3]], [19, [2, 3, 3]],
    ] as const;
    for (const [dan, sizes] of waves) {
      ([3, 6, 7] as const).forEach((tile, index) => {
        const s = createBattle('boss', buildWall(seededRng(2), { dan, tile }), SOLO_TEAM);
        const field = activeField(s);
        const budget = Math.round(wallBase(dan, tile).hp * hpUnitOf(dan) / 5);
        expect(field, `dan=${dan} tile=${tile}`).toHaveLength(sizes[index]);
        expect(waveRemainingHp(s).maxHp).toBe(budget);
        const shares = field.length === 3 ? [0.14, 0.11] : [0.18];
        field.slice(1).forEach((minion, idx) => {
          expect(minion).toMatchObject({ minion: true, maxHp: Math.round(budget * shares[idx]), attackEvery: 4 + idx });
        });
      });
    }
  });

  it('通常攻撃・ひっさつ・パワーチャージ・9問目の余剰ダメージが隣へ貫通する', () => {
    const plan = buildWall(seededRng(2), { dan: 5, tile: 6 });
    const enemies = [{ hp: 1, attack: 0, minions: [{ hp: 1, attack: 0 }, { hp: 9999, attack: 0 }] }];
    const fresh = () => createBattle('boss', { ...plan, enemies }, SOLO_TEAM);
    const base = fresh();
    const ally = createBattle('boss', { ...plan, enemies }, teamStats(['ryusei'], false, undefined, PARTNERS.fire.type, unitOf(5)));
    expect(ally.allySkills?.[0]?.kind).toBe('sp');
    const skill = { ...ally, allySkills: ally.allySkills?.map((sk) => ({ ...sk, armed: true })) };
    for (const s of [base, { ...base, armed: true }, skill, { ...base, results: Array(8).fill({ firstTryCorrect: true }) }]) {
      const result = hit(s);
      expect(result.event.defeatedIndices).toEqual([0, 1]);
      const primary = result.event.hits![0];
      const raw = result.event.damage * primary.answerHits + primary.skillBonus + primary.partnerPursuit
        + primary.pursuit.reduce((sum, value) => sum + value, 0);
      expect(result.event.hits?.[2]).toMatchObject({ index: 2, hpAfter: 9999 - raw + 2 });
    }
  });

  it('きょうの ダンジョン: ちか1〜2は 1体・ちか3〜5は 2体・ちか6〜12は 3体', () => {
    expect(DUNGEON_MULTI_FLOOR).toBe(3);
    expect(Array.from({ length: 12 }, (_, i) => dungeonWaveSize(i + 1))).toEqual([1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3]);
    const pool = stageOf(5).wildIds.map((id) => ({ id, type: typeOf(id), rarity: rarityOf(id) }));
    const plan = buildAdventure(initialMastery(), seededRng(4), {
      dan: 5,
      tier: DUNGEON_TIERS,
      multiFloorFrom: DUNGEON_MULTI_FLOOR,
      enemyInfo: Array.from({ length: 12 }, (_, i) => pool[i % pool.length]),
      minionPool: pool,
    });
    for (let i = 0; i < 12; i++) {
      const expected = dungeonWaveSize(i + 1);
      const waveCount = 1 + (plan.enemies[i].minions?.length ?? 0);
      expect(waveCount, `floor=${i + 1}`).toBe(expected);
    }
    // ウェーブ撃破すると 3かいめで 2体に 増える
    let s = createBattle('adventure', plan, teamStats(['ryusei', 'koinobon'], true, undefined, PARTNERS.fire.type, unitOf(5)));
    while (!s.finished && s.enemyIndex < 2) s = hit(s).state;
    expect(s.enemyIndex).toBe(2); // ちか 3かい
    expect(activeField(s)).toHaveLength(2);
  });

  it('ターゲット切替（🎯）と 自動切替・おとも撃破で 敵からの こうげきが へる戦術性', () => {
    const plan: BattlePlan = {
      ...buildAdventure(initialMastery(), seededRng(1), { dan: 5 }),
      attackEvery: 2,
      enemies: [
        {
          hp: 400,
          attack: 25,
          id: 'gotchi',
          type: 'ひかり',
          minions: [
            { hp: 5, attack: 15, id: 'hitotsume', type: 'ほのお', minion: true, attackEvery: 2 },
            { hp: 5, attack: 15, id: 'hitoha', type: 'くさ', minion: true, attackEvery: 3 },
          ],
        },
      ],
    };
    const start = createBattle('boss', plan, { ...SOLO_TEAM, maxHp: 500 });
    expect(targetEnemyIndex(start)).toBe(0);

    // 不正インデックスは 無視される
    expect(selectTarget(start, -1)).toBe(start);
    expect(selectTarget(start, 9)).toBe(start);

    // おとも① を タップして狙い、1撃で たおす → ターゲットが 自動で 生きている敵へ 移り、以降の 攻撃が へる
    const t1 = selectTarget(start, 1);
    expect(targetEnemyIndex(t1)).toBe(1);
    const killMinion = hit(t1);
    expect(killMinion.event.defeatedIndices).toEqual([1]);
    expect(killMinion.event.enemyDefeated).toBe(false);
    expect(killMinion.event.cleared).toBe(0);
    expect(activeField(killMinion.state)[1].hp).toBe(0);
    expect(activeField(killMinion.state)[targetEnemyIndex(killMinion.state)].hp).toBeGreaterThan(0);
    expect(() => selectTarget(killMinion.state, 1)).not.toThrow();
    expect(targetEnemyIndex(selectTarget(killMinion.state, 1))).not.toBe(1);

    // 2問目: おとも①は 倒されたので リーダー（idx 0）しか 攻撃してこない
    const turn2 = hit(killMinion.state);
    expect(turn2.event.attacks).toHaveLength(1);
    expect(turn2.event.attacks![0].attackerIndex).toBeUndefined();

    // 同じ条件で おとも① を 放置した場合は 2体ぶん（リーダー＋おとも①）攻撃が飛んでくる
    const unkilled2 = hit(hit(start).state);
    expect(unkilled2.event.attacks).toHaveLength(2);
    expect(unkilled2.event.attacks!.map((a) => a.attackerIndex ?? 0)).toEqual([0, 1]);
  });

  it('おともの こうげきカウントと スリル charge は リーダーの 攻撃でだけ リセットされる', () => {
    const plan = buildWall(seededRng(5), { dan: 6, tile: 3, thrill: true });
    let s = createBattle('boss', { ...plan, enemies: [{ ...plan.enemies[0], hp: 9999, attack: 10, minions: [{ ...plan.enemies[0].minions![0], hp: 9999, attack: 5, attackEvery: 3 }] }] }, { ...SOLO_TEAM, maxHp: 500 });
    expect(enemyOrbsLit(s, 0)).toBe(0);
    expect(enemyOrbsLit(s, 1)).toBe(0);
    const missed = miss(s);
    expect([enemyOrbsLit(missed.state, 0), enemyOrbsLit(missed.state, 1)]).toEqual([1, 0]);
    expect(missed.state.partyHp).toBe(s.partyHp - 10);
    expect(miss(missed.state).event).toMatchObject({ orbAdvanced: false });
    s = hit(s).state;
    expect([enemyOrbsLit(s, 0), enemyOrbsLit(s, 1)]).toEqual([1, 1]);
    // 2問目: リーダーのみ攻撃
    const t2 = hit(s);
    expect(t2.event.attacks).toHaveLength(1);
    expect([enemyOrbsLit(t2.state, 0), enemyOrbsLit(t2.state, 1)]).toEqual([0, 2]);
    // ちからを ためて 3問目: おともだけ攻撃 → リーダー charge は 消えない
    let charged = chargeUp(t2.state);
    expect(charged.charge).toBe(1);
    const t3 = hit(charged);
    expect(t3.event.attacks).toHaveLength(1);
    expect(t3.event.attacks![0].attackerIndex).toBe(1);
    expect(t3.state.charge).toBe(1);
    // 4問目: リーダーが ためた攻撃を うつ → charge リセット
    const t4 = hit(t3.state);
    expect(t4.event.attacks![0].chargeBonus).toBeGreaterThan(0);
    expect(t4.state.charge).toBe(0);
  });

  it('ウェーブ単位の クリア数・waveRemainingHp・古い BattleState / セーブ互換を 保つ', () => {
    // 複数敵でも 1ウェーブ撃破で cleared === 1
    const base = buildAdventure(initialMastery(), seededRng(6), { dan: 5 });
    const singleWaveMulti: BattlePlan = {
      ...base,
      enemies: [{ hp: 5, attack: 0, minions: [{ hp: 5, attack: 0, minion: true }] }, ...base.enemies.slice(1)],
    };
    const atkId = Object.keys(stageOf(5).wildIds).length > 0 ? stageOf(5).wildIds.find((id) => rolesOf(id)[0]?.kind === 'atk') ?? 'hitotsume' : 'hitotsume';
    const atkTeam = teamStats([atkId], true, undefined, 'ほのお', 5);
    const w = createBattle('adventure', singleWaveMulti, atkTeam);
    expect(waveRemainingHp(w)).toEqual({ remaining: 10, maxHp: 10 });

    // field がない レガシー BattleState でも 動く
    const legacy = { ...w, field: undefined, allySkills: undefined, barrier: undefined, barrierHalf: undefined };
    expect(activeField(legacy)).toHaveLength(1);
    expect(waveRemainingHp(legacy)).toEqual({ remaining: 5, maxHp: 5 });
    expect(orbsLit(legacy)).toBe(0);
    expect(miss(legacy).event.type).toBe('miss');

    // セーブ後方互換（ひらいている しまの セーブが くずれずに よめる）
    const migrated = mergeSave({
      currentDan: 5,
      medals: 30,
      party: ['koinobon'],
      collection: { koinobon: { count: 1, kizuna: 0, shiny: false, seen: true } },
      stages: {
        1: { unlocked: true, bossUnlocked: true, bossDefeated: true },
        5: { unlocked: true, bossUnlocked: false, bossDefeated: false },
      },
    });
    expect(migrated.currentDan).toBe(5);
    expect(migrated.medals).toBe(30);
    expect(migrated.party).toEqual(['koinobon']);
    expect(migrated.difficulty).toBe(freshSave().difficulty);
  });
});

describe('おおモヤ・ぬし戦の 手ごたえバランス（ふつう vs やさしい・スキル活用）', () => {
  const simulateWall = (dan: number, tile: 3 | 6 | 7, difficulty: 'easy' | 'normal', party: string[], partner: PartnerKey, evolved: boolean, useSkills: boolean, seed: number) => {
    const rng = seededRng(seed);
    const plan = buildWall(rng, { dan, tile, difficulty });
    let s = createBattle('boss', plan, teamStats(party, evolved, undefined, PARTNERS[partner].type, unitOf(dan),
      party.length ? { weapon: 'stick', shield: 'shell-shield', charm: 'life' } : {}, Object.fromEntries(party.map((id) => [id, 2]))));
    let guard = 0;
    while (!s.finished && guard++ < 500) {
      if (useSkills) s = smartAid(s);
      else if (canArm(s)) s = armSpecial(s);
      if (s.misses === 0 && rng() > 0.85) s = miss(s).state;
      else s = answer(s, currentQuestion(s).answer, { elapsedMs: rng() < 0.4 ? 2000 : 8000, quickThresholdMs: 4000 }).state;
    }
    return s;
  };

  it('おおモヤ③（1のしま）・おおモヤ⑥（5のしま）: スキル＋なかま で しっかり勝てて、やさしい は さらに突破しやすい', () => {
    const rate = (dan: number, tile: 3 | 6, diff: 'easy' | 'normal', party: string[], evolved: boolean, useSkills: boolean) => {
      let w = 0;
      for (let seed = 1; seed <= 40; seed++) if (simulateWall(dan, tile, diff, party, 'fire', evolved, useSkills, seed).won) w++;
      return w / 40;
    };
    expect(rate(1, 3, 'normal', ['pikaichi', 'hitoha'], false, true)).toBeGreaterThan(0.75);
    expect(rate(1, 3, 'easy', ['pikaichi'], false, true)).toBeGreaterThanOrEqual(0.8);
    expect(rate(5, 6, 'normal', ['ryusei', 'koinobon'], true, true)).toBeGreaterThan(0.6);
    expect(wallEnemy(5, 6, 'easy').hp).toBeLessThan(wallEnemy(5, 6, 'normal').hp);
  });

  it('ぬし（5のしま）: なかまなしでの 勝ちは むずかしく、スキルを使いこなせばしっかり勝てる', () => {
    const wins = (party: string[], evolved: boolean, useSkills: boolean, diff: 'easy' | 'normal' = 'normal') => {
      let w = 0;
      for (let seed = 1; seed <= 60; seed++) if (simulateWall(5, 7, diff, party, 'fire', evolved, useSkills, seed).won) w++;
      return w / 60;
    };
    expect(wins([], false, false)).toBeLessThan(0.15);
    expect(wins(['ryusei', 'koinobon'], true, false)).toBeGreaterThan(0.6);
    expect(wins(['ryusei', 'koinobon'], true, true)).toBeGreaterThan(0.6);
    expect(wins(['hitoden', 'hanago'], false, true, 'easy')).toBeGreaterThanOrEqual(wins(['hitoden', 'hanago'], false, false, 'normal'));
  });
});
