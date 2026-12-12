import { describe, expect, it } from 'vitest';
import { BOSS_IDS, evolvesTo, ISLAND_MONS, LEGEND_IDS, MONS, MYTH_IDS, rarityOf, ROLE_VALUES, WILD_IDS } from '../data/monsters';
import { FIRST_ISLAND_ORDER } from '../data/stages';
import { drawWithTicket, freshDaily } from './daily';
import type { Collection } from './gacha';
import { seededRng } from './rng';
import { initialMastery } from './mastery';
import { matchesMonsterFilter, zukanNoOf } from './monsterFilter';
import { joinParty, normalizeParty, PARTY_POOL, pursuitOf, recommendParty, swapIn, teamStats } from './party';
import { awardKuku, freshShinwa, fuseMyth, grantMythShards } from './shinwa';
import { skillOf } from './skills';
import { MULTIPLIERS } from './types';
import { recommendForWall } from './wall';

const mon = (count = 1, shiny = false) => ({ count, shiny, kizuna: 0 });

describe('Phase 4A: しんわ', () => {
  it.each([
    ['gurenoh', 'ryusei', 'honootori'],
    ['minamigami', 'okutoh', 'shionami'],
    ['daijuoh', 'suginoo', 'morinushi'],
  ])('★4 %s を のこし、★3 の あまりと かけら5こで %s を そざいに %s に しんか', (base, material, target) => {
    const collection = { [base]: mon(1, true), [material]: mon(2), hokuto: mon(2), hitoden: mon(2) };
    expect(fuseMyth(collection, 4, base, material, target)).toBeNull();
    expect(fuseMyth(collection, 5, base, 'hokuto', target)).toBeNull();
    expect(fuseMyth(collection, 5, base, 'hitoden', target)).toBeNull();
    const next = fuseMyth(collection, 5, base, material, target)!;
    expect(next[target]).toMatchObject({ count: 1, shiny: true, seen: true });
    expect(next[base]).toEqual(collection[base]);
    expect(next[material].count).toBe(1);
    expect(collection[material].count).toBe(2);
    expect(fuseMyth(next, 5, base, material, target)).toBeNull();
  });

  it('ひかりと やみの とくべつがったいは 2ひきとも のこす', () => {
    const collection = { sunraio: mon(), tsukikagerou: mon(1, true) };
    expect(fuseMyth({ sunraio: mon() }, 5, 'sunraio', 'tsukikagerou', 'akebono')).toBeNull();
    const next = fuseMyth(collection, 5, 'sunraio', 'tsukikagerou', 'akebono');
    expect(next).toEqual({ ...collection, akebono: { ...mon(1, true), seen: true } });
  });

  it('90もん と ぬし10たいを そろえた時だけ ククノカミが 1ぴき くわわる', () => {
    const mastery = Object.fromEntries(FIRST_ISLAND_ORDER.map((dan) => [
      dan, Object.fromEntries(MULTIPLIERS.map((b) => [b, { ...initialMastery()[b], level: 2 as const }])),
    ]));
    const stages = Object.fromEntries(FIRST_ISLAND_ORDER.map((dan) => [dan, { bossDefeated: true }]));
    expect(MULTIPLIERS.length * FIRST_ISLAND_ORDER.length).toBe(90);
    const firstDan = FIRST_ISLAND_ORDER[0];
    expect(awardKuku({}, { ...stages, [firstDan]: { bossDefeated: false } }, mastery)).toEqual({});
    expect(awardKuku({}, stages, { ...mastery, [firstDan]: initialMastery() })).toEqual({});
    const reward = awardKuku({}, stages, mastery);
    expect(reward.kukunokami).toMatchObject({ count: 1, seen: true, shiny: true });
    expect(awardKuku(reward, stages, mastery)).toBe(reward);
  });

  it('かけら: ちか6かい と ぬし再戦は 1にちに 1こずつ、スタンプ完成は 2こ', () => {
    const today = { dungeonDay: '2026-12-13', rematchDay: '2026-12-13', stampCardCompleted: true };
    const earned = grantMythShards(freshShinwa(), today);
    expect(earned.mythShards).toBe(4);
    const sameDay = grantMythShards(earned, { ...today, stampCardCompleted: false });
    expect(sameDay).toEqual(earned);
    expect(grantMythShards(sameDay, { dungeonDay: '2026-12-12', stampCardCompleted: false })).toEqual(earned);
    expect(grantMythShards(sameDay, { rematchDay: '2026-12-14', stampCardCompleted: false }).mythShards).toBe(5);
  });

  it('きねんチケットは メダルなしで 使え、デイリーの チケットと 色違いボーナスは のこる', () => {
    const gacha = { collection: {}, medals: 0, dupStreak: 0 };
    const daily = { ...freshDaily(), dailyTickets: 1, shinyBoost: true, commemorativeTicket: true };
    const result = drawWithTicket(gacha, daily, WILD_IDS, seededRng(4));
    expect(result).toMatchObject({ free: true, rateUp: true, result: { shiny: true } });
    expect(result.daily).toEqual({ ...daily, commemorativeTicket: false });
  });

  it('編成・おすすめ・かべ用 おすすめ・セーブを よむ時も ★5 は 1ぴきまで', () => {
    const [first, second] = MYTH_IDS;
    const normal = 'gurenoh';
    const collection: Collection = { [first]: mon(), [second]: mon(), [normal]: mon() };
    expect(joinParty([first], second)).toEqual([first]);
    expect(swapIn([first, normal], 1, second)).toEqual([first, normal]);
    expect(swapIn([first, normal], 0, second)).toEqual([second, normal]);
    expect(normalizeParty([first, second, normal], collection, PARTY_POOL)).toEqual([first, normal]);
    expect(recommendParty(collection, PARTY_POOL)).toContain(normal);
    const ctx = { dan: 5, evolved: true, enemy: { hp: 700, attack: 48, type: 'みず' as const }, partnerType: 'ほのお' as const };
    expect(recommendForWall(collection, PARTY_POOL, ctx)).toContain(normal);
    expect(recommendForWall({ [first]: mon(), [second]: mon() }, PARTY_POOL, ctx)).toHaveLength(1);
  });

  it('Lv5 と 5系統の とくぎ。しんわの ちからは ほかの なかまの ついげきに かかる', () => {
    expect([ROLE_VALUES.atk[4], ROLE_VALUES.hp[4], ROLE_VALUES.def[4], ROLE_VALUES.sp[4]]).toEqual([40, 140, 25, 5]);
    const kinds = MYTH_IDS.map((id) => {
      expect(MONS[id].roles?.map((role) => role.level)).toEqual([5, 4]);
      const skill = skillOf(id)!;
      expect(skill).toMatchObject({ tier: 5, maxGauge: 3 });
      return skill.kind;
    });
    expect(new Set(kinds).size).toBe(5);
    expect(teamStats(['honootori', 'ryusei']).pursuits).toEqual([pursuitOf('honootori'), Math.round(pursuitOf('ryusei') * 1.5)]);
  });

  it('後半5しまの ★3 は 第2世代へ。旧ずかん番号は そのまま', () => {
    const recent = LEGEND_IDS.slice(5, 10);
    for (const dan of [4, 6, 7, 8, 9]) {
      for (const id of ISLAND_MONS[dan].wildIds.filter((monId) => rarityOf(monId) === 3)) {
        expect(recent).toContain(evolvesTo(id));
      }
    }
    expect(zukanNoOf('gurenoh')).toBe(87);
    expect(zukanNoOf('tsukikagerou')).toBe(91);
    expect(zukanNoOf('kukunokami')).toBe(101);
    expect([...WILD_IDS, ...BOSS_IDS, ...LEGEND_IDS, ...MYTH_IDS].filter((id) => matchesMonsterFilter(id, { rarity: 5, type: 'all' }))).toEqual(MYTH_IDS);
  });
});
