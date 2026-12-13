import { describe, expect, it } from 'vitest';
import { rarityOf, typeOf } from '../data/monsters';
import { stageOf } from '../data/stages';
import { freshSave, mergeSave } from '../store/saveData';
import { answer, createBattle, enemyOrbsLit } from './battle';
import { adventureMedals, challengeReward, dungeonDans, nextPreviewDan } from './challenge';
import { DUNGEON_MULTI_FLOOR, DUNGEON_TIERS } from './dungeon';
import { dungeonRank, questRank, wallRank } from './enemyStars';
import { initialMastery } from './mastery';
import { teamPower, teamStats } from './party';
import { seededRng } from './rng';
import { EQUIPMENT_CATALOG, shopItem } from './shop';
import { applyTier, buildAdventure, ENEMY_STATS, scaleForDan } from './session';
import { isMultiplication } from './types';

describe('てきの★と つよさ', () => {
  it('入門、危険ルート、後半、大陸の編成を区別する', () => {
    expect(questRank(1, 5, true)).toEqual({ stars: 2, size: 1 });
    expect(wallRank(10, 7)).toEqual({ stars: 3, size: 1 });
    expect(questRank(5, 4, true)).toEqual({ stars: 3, size: 2 });
    expect(questRank(5, 5, true)).toEqual({ stars: 2, size: 1 });
    expect(questRank(3, 5, true)).toEqual({ stars: 3, size: 2 });
    expect(questRank(11, 1)).toEqual({ stars: 2, size: 1 });
    expect(questRank(11, 4)).toEqual({ stars: 3, size: 2 });
    expect(questRank(11, 4, true)).toEqual({ stars: 4, size: 3 });
    expect(wallRank(19, 7)).toEqual({ stars: 5, size: 3 });
  });

  it('ダンジョンの★と敵のHP予算配分、強敵の開幕たまを検証する', () => {
    const pool = stageOf(11).wildIds.map((id) => ({ id, rarity: rarityOf(id), type: typeOf(id) }));
    const options = { dan: 11, tier: DUNGEON_TIERS, firstAdventure: false, enemyInfo: Array(12).fill(pool.find((enemy) => enemy.rarity === 2)), minionPool: pool };
    const dungeon = buildAdventure(initialMastery(), seededRng(1), { ...options, multiFloorFrom: DUNGEON_MULTI_FLOOR });
    expect(dungeon.enemies.map((e) => e.stars)).toEqual([1, 1, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5]);
    dungeon.enemies.forEach((enemy, i) => {
      expect(1 + (enemy.minions?.length ?? 0)).toBe(dungeonRank(i + 1).size);
      if (i >= 5) expect(enemy.rarity).toBeGreaterThanOrEqual(2);
      const budget = scaleForDan(applyTier(ENEMY_STATS[enemy.rarity ?? 1], DUNGEON_TIERS[i]), 11).hp;
      expect(enemy.hp + (enemy.minions?.reduce((sum, minion) => sum + minion.hp, 0) ?? 0)).toBe(budget);
    });
    const strong = createBattle('adventure', { ...dungeon, enemies: dungeon.enemies.slice(5) });
    expect(strong.enemies[0].attackEvery).toBe(2);
    expect(enemyOrbsLit(strong)).toBe(1);
  });

  it('はつじょうりくでは誤答しても 反撃を受けない', () => {
    const plan = buildAdventure(initialMastery(), seededRng(10), { dan: 5, firstAdventure: true });
    const battle = createBattle('adventure', plan);
    expect(answer(battle, 999).state.partyHp).toBe(battle.team.maxHp);
    expect(plan.questions.slice(0, 9).map((q) => q.b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

describe('チームと報酬', () => {
  it('装備・強化値・出身島の実ステータスを反映', () => {
    const lateId = stageOf(19).wildIds[0];
    const sameRoles = () => [{ kind: 'atk' as const, level: 1 as const }];
    const early = teamPower(teamStats([stageOf(1).wildIds[0]], 1, sameRoles));
    const late = teamPower(teamStats([lateId], 1, sameRoles));
    const equipped = teamPower(teamStats([lateId], 1, sameRoles, undefined, 5,
      { weapon: 'stick', shield: 'shell-shield', charm: 'life' }, { [lateId]: 2 }));
    expect(late.attack).toBeGreaterThan(early.attack);
    expect(equipped.hp).toBeGreaterThan(late.hp);
    expect(equipped.attack).toBeGreaterThan(late.attack + 3);
    expect(equipped.defense).toBeGreaterThan(late.defense);
    expect(equipped.total).toBeGreaterThan(late.total);
  });

  it('最前線と卒業島のメダル、10個の装備と全所持時のかけら', () => {
    expect(adventureMedals(10, 8, true, true, false)).toBe(8);
    expect(adventureMedals(19, 12, true, true, false)).toBe(10);
    expect(adventureMedals(19, 12, true, false, true)).toBe(5);
    const { shop } = freshSave();
    const owned = EQUIPMENT_CATALOG.filter((item) => item.rarity === 1).map((item) => item.id);
    expect(challengeReward(shop, 9, 3, 1, () => 0))
      .toMatchObject({ stars: 2, reward: { id: 'stick', duplicateMedals: 0 }, shards: 0 });
    expect(challengeReward({ ...shop, owned }, 9, 1, 1, () => 0))
      .toMatchObject({ stars: 0, reward: null, shards: 1 });
    expect(challengeReward(shop, 8, 1, 5, () => 0)).toMatchObject({ stars: 9, reward: null, shards: 0 });
    const rarity = (cap: 3 | 4 | 5, sample: number) => shopItem(challengeReward(shop, 9, 1, cap, () => sample).reward?.id)?.rarity;
    expect(rarity(3, 0)).toBe(1);
    expect(rarity(4, 0.029)).toBe(4);
    expect(rarity(4, 0.032)).toBeLessThanOrEqual(3);
    expect(rarity(5, 0.032)).toBe(5);
    expect(rarity(5, 0.036)).toBeLessThanOrEqual(3);
  });

  it('旧セーブの複数クリア島を守り、未プレイ島のタマゴを残す', () => {
    const legacy = freshSave();
    for (const dan of [1, 10]) {
      legacy.stages[dan] = { unlocked: true, bossDefeated: true, bossUnlocked: true };
      for (const fact of Object.values(legacy.masteryByDan[dan])) fact.level = 2;
    }
    const migrated = mergeSave({ ...legacy, saveVersion: 9, currentDan: 1, medals: 31 });
    for (const dan of [1, 10]) expect(migrated.stages[dan]).toMatchObject({ landfallClaimed: true, graduationCelebrated: true });
    expect(migrated.stages[5].landfallClaimed).toBeUndefined();
    expect(migrated.medals).toBe(31);
    expect(migrated.challengerStars).toBe(0);
    expect(nextPreviewDan(migrated)).toBe(2);
    const dans = dungeonDans(migrated);
    const plan = buildAdventure(migrated.masteryByDan[5], seededRng(3), {
      dan: dans[0], arithmeticVenue: 'dungeon', mix: dans.map((dan) => ({ dan, mastery: migrated.masteryByDan[dan] })),
    });
    expect(new Set(plan.questions.filter((q) => isMultiplication(q.op)).map((q) => q.a))).toEqual(new Set([5, 10]));
  });
});
