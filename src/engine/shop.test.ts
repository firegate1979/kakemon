import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { STAGE_ORDER } from '../data/stages';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { freshSave, mergeSave } from '../store/saveData';
import { answer, createBattle, currentQuestion } from './battle';
import { markPrey } from './battleBonuses';
import { powerMeters, teamStats } from './party';
import { seededRng } from './rng';
import type { BattlePlan } from './session';
import { equipmentEffects, freshShop, SHOP_ITEMS, shopOpen, type Equipment } from './shop';
import { forecastWall } from './wall';

const q = { a: 5, b: 3, answer: 15, choices: [15, 20, 25] };
const plan: BattlePlan = {
  questions: [q, q, q, q],
  enemies: [{ hp: 99999, attack: 36 }],
  attackEvery: 1,
  difficulty: 'hard',
};

function battle(equipment: Equipment = {}, override: Partial<BattlePlan> = {}) {
  return createBattle('adventure', { ...plan, ...override }, teamStats([], false, undefined, undefined, 5, equipment));
}

function setShopSave() {
  const save = freshSave();
  for (const dan of STAGE_ORDER) save.stages[dan].bossDefeated = true;
  useGame.setState({ save: { ...save, medals: 1000, totalMedals: 1337 } });
}

afterEach(() => useGame.setState({ save: freshSave() }));

describe('おみせ・セーブ', () => {
  it('商品は22品・5ぶき・4たて・6おまもり・7きせかえ', () => {
    expect(new Set(SHOP_ITEMS.map((item) => item.id)).size).toBe(22);
    expect(SHOP_ITEMS.filter((item) => item.slot === 'weapon')).toHaveLength(5);
    expect(SHOP_ITEMS.filter((item) => item.slot === 'shield')).toHaveLength(4);
    expect(SHOP_ITEMS.filter((item) => item.slot === 'charm')).toHaveLength(6);
    expect(SHOP_ITEMS.filter((item) => item.slot === 'costume')).toHaveLength(7);
  });

  it.each(SHOP_ITEMS.map((item) => [item.id, item] as const))('%s を購入・装備・描画・返金できる', (id, item) => {
    setShopSave();
    const actions = useGame.getState();
    actions.setShopWish(id);
    expect(actions.buyEquipment(id)).toBe(true);
    expect(actions.buyEquipment(id)).toBe(false);
    actions.equipItem(item.slot, id);
    const { save } = useGame.getState();
    expect(save.medals).toBe(1000 - item.price);
    expect(save.totalMedals).toBe(1337);
    expect(save.shop.wish).toBeNull();
    expect(save.shop.equipment[item.slot]).toBe(id);
    for (const partner of ['homuri', 'homurao', 'shizupi', 'shizuryu', 'happan', 'moripan']) {
      const svg = renderToStaticMarkup(createElement(Mon, { id: partner, equipment: save.shop.equipment }));
      expect(svg).toContain(`data-equipment="${id}"`);
      expect(svg).not.toContain('NaN');
    }
    expect(mergeSave(JSON.parse(JSON.stringify(save))).shop).toEqual(save.shop);
    expect(actions.undoShopPurchase()).toBe(true);
    expect(actions.undoShopPurchase()).toBe(false);
    expect(useGame.getState().save.shop).toEqual(freshShop());
    expect(useGame.getState().save.medals).toBe(1000);
  });

  it('旧セーブ・解放条件・残高・装備枠・不正なセーブ値を扱う', () => {
    const save = mergeSave({ saveVersion: 5, partner: 'fire', medals: 5 });
    expect(save.shop).toEqual(freshShop());
    expect(shopOpen(save.stages, save.shop)).toBe(false);
    const legacy = mergeSave({ saveVersion: 2, partner: 'fire', introDone: true });
    expect(shopOpen(legacy.stages, legacy.shop)).toBe(true);
    expect(shopOpen({ ...save.stages, 5: { ...save.stages[5], unlocked: true } }, save.shop)).toBe(false);
    const actions = useGame.getState();
    useGame.setState({ save: { ...save, medals: 100 } });
    expect(actions.buyEquipment('stick')).toBe(false);
    useGame.setState({ save: { ...save, stages: { ...save.stages, 1: { ...save.stages[1], bossDefeated: true } } } });
    expect(actions.buyEquipment('stick')).toBe(false);
    useGame.setState(({ save }) => ({ save: { ...save, medals: 100 } }));
    expect(actions.buyEquipment('ice-hammer')).toBe(false);
    expect(actions.buyEquipment('stick')).toBe(true);
    actions.equipItem('shield', 'stick');
    expect(useGame.getState().save.shop.equipment).toEqual({});
    const shop = { owned: ['stick', 'stick', 'xxx'], equipment: { shield: 'stick', weapon: 'ice-hammer' }, wish: 'xxx', lastPurchase: { id: 'stick', price: 999 } };
    expect(mergeSave({ ...save, shop } as unknown as typeof save).shop).toEqual({ ...freshShop(), owned: ['stick'] });
  });

  it('refunds the original price of an item bought before the rebalance', () => {
    const save = freshSave();
    const shop = { ...save.shop, owned: ['flame-sword' as const], lastPurchase: { id: 'flame-sword' as const, price: 28, previous: null } };
    useGame.setState({ save: mergeSave({ ...save, shop }) });
    expect(useGame.getState().undoShopPurchase()).toBe(true);
    expect(useGame.getState().save.medals).toBe(save.medals + 28);
  });

  it('さいごの購入だけを返金し、買う前に使っていた装備へ戻す', () => {
    setShopSave();
    const { buyEquipment, equipItem, undoShopPurchase } = useGame.getState();
    buyEquipment('stick');
    equipItem('weapon', 'stick');
    buyEquipment('flame-sword');
    equipItem('weapon', 'flame-sword');
    expect(undoShopPurchase()).toBe(true);
    expect(useGame.getState().save.shop).toMatchObject({ owned: ['stick'], equipment: { weapon: 'stick' }, lastPurchase: null });
    expect(undoShopPurchase()).toBe(false);
    expect(useGame.getState().save.medals).toBe(988);
  });
});

describe('そうびの バトル効果', () => {
  it.each([[2, 10, 3, 5], [3, 14, 5, 8], [5, 24, 8, 13], [19, 24, 8, 13]])(
    'unit %i scales only fixed equipment effects', (unit, pursuit, quickPursuit, defense) => {
      const gear = { weapon: 'legend-sword', shield: 'myth-shield', charm: 'life' } as const;
      const team = teamStats([], false, undefined, undefined, unit, gear);
      expect(team.gear).toMatchObject({ pursuit, quickPursuit, defense, hpBoost: true });
      expect(team.defense).toBe(defense);
      expect(team.maxHp).toBe(24 * unit);
      expect(equipmentEffects({ weapon: 'stick', shield: 'shell-shield' }, 2)).toEqual({ pursuit: 1, defense: 1 });
    },
  );

  it('ぶきは一発正解でついげき、いなずまのやりははやうちでさらに5', () => {
    for (const item of SHOP_ITEMS.filter((entry) => entry.slot === 'weapon')) {
      const start = battle({ weapon: item.id });
      expect(answer(start, 15).event).toMatchObject({ partnerPursuit: item.effect.pursuit });
      expect(answer(answer(start, 20).state, 15).event).toMatchObject({ partnerPursuit: 0 });
    }
    const start = battle({ weapon: 'lightning-spear' });
    expect(answer(start, 15, { elapsedMs: 2000, quickThresholdMs: 4000 }).event).toMatchObject({ quick: true, partnerPursuit: 13 });
  });

  it('限定装備のついげき・防御・おまもりが実戦に反映される', () => {
    const geared = battle({ weapon: 'legend-sword', shield: 'myth-shield', charm: 'miracle-feather', costume: 'boss-crown' });
    expect(geared.partyHp).toBe(120);
    expect(answer(geared, 15, { elapsedMs: 2000, quickThresholdMs: 4000 }).event)
      .toMatchObject({ quick: true, partnerPursuit: 34 });
    const guarded = answer(geared, 20);
    expect(guarded.event).toMatchObject({ counter: { damage: 0 } });
    expect(answer(guarded.state, 20).event).toMatchObject({ counter: { barrierHalved: true } });
    expect(answer(battle({ costume: 'mist-cloak' }), 15).state.partyHp)
      .toBeGreaterThan(answer(battle(), 15).state.partyHp);
  });

  it('たては通常攻撃とカウンターの両方を軽減する', () => {
    for (const item of SHOP_ITEMS.filter((entry) => entry.slot === 'shield')) {
      const start = battle({ shield: item.id });
      expect(answer(start, 15).state.partyHp).toBeGreaterThan(answer(battle(), 15).state.partyHp);
      expect(answer(start, 20).state.partyHp).toBeGreaterThan(answer(battle(), 20).state.partyHp);
    }
    const first = answer(battle({ shield: 'light-shield' }), 20);
    expect(first.event).toMatchObject({ counter: { barrierHalved: true, damage: 3 } });
    expect(first.state.barrierHalf).toBe(0);
    expect(answer(first.state, 20).event).toMatchObject({ counter: { damage: 5 } });
  });

  it('いのち・あんしん・はやうち・えものの効果', () => {
    expect(battle({ charm: 'life' }).partyHp).toBe(120);
    const peace = answer(battle({ charm: 'peace', shield: 'light-shield' }), 20);
    expect(peace.event).toMatchObject({ counter: { damage: 0 } });
    expect(peace.state.barrierHalf).toBe(1);
    expect(answer(peace.state, 20).event).toMatchObject({ counter: { barrierHalved: true } });
    const time = { elapsedMs: 4700, quickThresholdMs: 4000 };
    expect(answer(battle(), 15, time).event).not.toHaveProperty('quick');
    expect(answer(battle({ charm: 'quick' }), 15, time).event).toMatchObject({ quick: true });
    const questions = [q, { ...q, prey: true }, q, q];
    const clear = (equipment: Equipment) => answer(answer(battle(equipment, { questions }), 15).state, 15).event;
    expect(clear({})).toMatchObject({ preyCleared: true, medals: 2 });
    expect(clear({ charm: 'prey' })).toMatchObject({ preyCleared: true, medals: 3 });
    const varied = [1, 2, 3, 4, 5].map((b) => ({ ...q, b, answer: 5 * b }));
    const history = [2, 3, 4].map((b) => ({ op: 'mul' as const, a: 5, b }));
    markPrey(varied, history, 2 + Number(equipmentEffects({ charm: 'prey' }).preyBoost), seededRng(1));
    expect(varied.filter((question) => 'prey' in question)).toHaveLength(3);
  });

  it('ラッキーはバトルの獲得メダルに一度だけ10%・最低1を加える', () => {
    const play = (equipment: Equipment, total: number) => {
      let state = battle(equipment, { questions: Array.from({ length: total }, () => q), attackEvery: 100 });
      while (!state.finished) state = answer(state, currentQuestion(state).answer).state;
      return state.medalsEarned;
    };
    for (const total of [2, 22]) {
      const base = play({}, total);
      expect(play({ charm: 'lucky' }, total)).toBe(base + Math.max(1, Math.floor(base / 10)));
    }
  });

  it('ふっかつの はねは通常攻撃でもカウンターでも一回だけ全快', () => {
    const start = { ...battle({ charm: 'revive' }), partyHp: 2 };
    const saved = answer(start, 20);
    expect(saved.event).toMatchObject({ counter: { featherRevived: true, retreat: false, hpRevived: 100 } });
    expect(answer({ ...saved.state, partyHp: 2 }, 20).state.finished).toBe(true);
    const regular = answer(start, 15);
    expect(regular.event).toMatchObject({ attack: { featherRevived: true, retreat: false, hpRevived: 100 } });
    const normal = answer({ ...start, difficulty: 'normal' }, 20);
    expect(normal.state).toMatchObject({ partyHp: 50, gearReviveUsed: false });
    expect(answer({ ...normal.state, partyHp: 2 }, 20).state.partyHp).toBe(100);
  });

  it('4枠を一緒に描画し、ちからメーターと予報にも反映する', () => {
    const equipment = { weapon: 'rainbow-sword', shield: 'light-shield', charm: 'life', costume: 'season-aura' } as const;
    const svg = renderToStaticMarkup(createElement(Mon, { id: "homuri", equipment }));
    expect((svg.match(/data-equipment=/g) ?? [])).toHaveLength(4);
    const team = battle(equipment).team;
    expect(powerMeters(team).map((meter) => meter.text)).toEqual(['+20', '120', '−10 ◐', '×3']);
    const enemy = { attack: 55, hp: 600 };
    expect(forecastWall(team, enemy, 5).ratio).toBeGreaterThan(forecastWall(battle().team, enemy, 5).ratio);
  });
});
