import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STAGE_ORDER } from '../data/stages';
import { Mon } from '../monsters/Mon';
import { freshSave, mergeSave } from '../store/saveData';
import { awardEquipment, rollBossEquipment, rollEncounterEquipment, rollGachaEquipment } from './equipmentRewards';
import { equipmentEffects, EQUIPMENT_CATALOG, freshShop, itemAvailable, LIMITED_EQUIPMENT, maxUnlockedEquipRarity, SHOP_ITEMS } from './shop';

const samples = Array.from({ length: 1000 }, (_, index) => (index + 0.5) / 1000);

describe('そうびの レアどと ドロップ', () => {
  it('おみせ22品は★1〜4、限定8品は★3〜5で購入不可', () => {
    const save = freshSave();
    for (const dan of STAGE_ORDER) save.stages[dan].bossDefeated = true;
    expect(new Set(EQUIPMENT_CATALOG.map((item) => item.id)).size).toBe(30);
    expect(new Set(SHOP_ITEMS.map((item) => item.rarity))).toEqual(new Set([1, 2, 3, 4]));
    for (const item of LIMITED_EQUIPMENT) {
      expect(item.rarity).toBeGreaterThanOrEqual(3);
      expect(itemAvailable(item, save.stages, save.shop)).toBe(false);
    }
  });

  it.each([[0, 1], [1, 1], [2, 1], [3, 2], [4, 2], [5, 3], [9, 3], [10, 4], [12, 4], [13, 5]] as const)(
    '%i boss wins unlock up to rarity %i in every reward path', (wins, cap) => {
      const save = freshSave();
      for (const dan of STAGE_ORDER.slice(0, wins)) save.stages[dan].bossDefeated = true;
      expect(maxUnlockedEquipRarity(save.stages)).toBe(cap);
      for (const sample of samples) {
        const rng = () => sample;
        expect(rollGachaEquipment(cap, rng)?.rarity ?? 0).toBeLessThanOrEqual(cap);
        expect(rollBossEquipment('boss', true, cap, rng)?.rarity ?? 0).toBeLessThanOrEqual(cap);
        expect(rollBossEquipment('wall', true, cap, rng)?.rarity ?? 0).toBeLessThanOrEqual(cap);
        expect(rollEncounterEquipment(save.shop, cap, rng)?.rarity ?? 0).toBeLessThanOrEqual(cap);
      }
      for (const item of SHOP_ITEMS) expect(itemAvailable(item, save.stages, save.shop)).toBe(wins > 0 && item.rarity <= cap);
    },
  );

  it('keeps each equipment bucket unconditional, including absent and locked buckets', () => {
    const counts = (roll: (rng: () => number) => { rarity: number } | undefined) =>
      [1, 2, 3, 4, 5].map((rarity) => samples.filter((sample) => roll(() => sample)?.rarity === rarity).length);
    expect(counts((rng) => rollGachaEquipment(5, rng))).toEqual([25, 18, 8, 3, 1]);
    expect(counts((rng) => rollGachaEquipment(2, rng))).toEqual([25, 18, 0, 0, 0]);
    expect(counts((rng) => rollBossEquipment('wall', true, 5, rng))).toEqual([0, 0, 30, 8, 2]);
    expect(counts((rng) => rollBossEquipment('boss', true, 5, rng))).toEqual([0, 0, 60, 15, 4]);
    expect(counts((rng) => rollBossEquipment('boss', false, 5, rng))).toEqual([0, 0, 30, 7, 2]);
    const shop = { ...freshShop(), owned: LIMITED_EQUIPMENT.filter((item) => item.id !== 'myth-shield').map((item) => item.id) };
    expect(counts((rng) => rollEncounterEquipment(shop, 5, rng))).toEqual([0, 0, 0, 0, 2]);
  });

  it('ショップの同じ商品を引くと購入履歴を保ち、メダルで還元する', () => {
    const item = SHOP_ITEMS[0];
    const initial = { ...freshShop(), wish: item.id };
    const acquired = awardEquipment(initial, item);
    expect(acquired).toMatchObject({ shop: { owned: [item.id], wish: null }, reward: { duplicateMedals: 0 } });
    expect(acquired.shop).toMatchObject({ equipment: {}, lastPurchase: null });
    const duplicate = awardEquipment(acquired.shop, item);
    expect(duplicate.shop).toBe(acquired.shop);
    expect(duplicate.reward).toEqual({ id: item.id, duplicateMedals: 2 });
  });

  it.each(LIMITED_EQUIPMENT)('$name は旧セーブから引き継いで表示できる', (item) => {
    const save = freshSave();
    const equipment = { [item.slot]: item.id };
    const oldShop = { ...save.shop, owned: ['stick' as const, item.id], equipment };
    const restored = mergeSave(JSON.parse(JSON.stringify({ ...save, saveVersion: 6, shop: oldShop })));
    expect(restored.shop).toEqual(oldShop);
    for (const id of ['homuri', 'homurao', 'shizupi', 'shizuryu', 'happan', 'moripan']) {
      const svg = renderToStaticMarkup(createElement(Mon, { id, equipment: restored.shop.equipment }));
      expect(svg).toContain(`data-equipment="${item.id}"`);
      expect(svg).toContain(`data-equipment-glow="${item.id}"`);
    }
    expect(equipmentEffects(equipment)).toEqual(item.effect);
  });

  it('マントと盾、おうかんと剣の効果がそれぞれ加算される', () => {
    expect(equipmentEffects({ shield: 'myth-shield', costume: 'mist-cloak' })).toMatchObject({ defense: 15, openBarrier: true, counterGuard: true });
    expect(equipmentEffects({ weapon: 'legend-sword', costume: 'boss-crown' })).toMatchObject({ pursuit: 26, quickPursuit: 8 });
  });
});
