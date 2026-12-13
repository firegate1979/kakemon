import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STAGE_ORDER } from '../data/stages';
import { Mon } from '../monsters/Mon';
import { freshSave, mergeSave } from '../store/saveData';
import { awardEquipment, rollBossEquipment, rollGachaEquipment, type GachaEquipmentMode } from './equipmentRewards';
import { equipmentEffects, EQUIPMENT_CATALOG, freshShop, itemAvailable, LIMITED_EQUIPMENT, SHOP_ITEMS } from './shop';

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

  it.each<[GachaEquipmentMode, number, number, number]>([
    ['single', 95, 25, 2], ['daily', 105, 35, 4], ['five', 110, 35, 4],
  ])('%s の装備排出率とレア度の内訳', (mode, count, rare, myth) => {
    const items = samples.flatMap((sample) => rollGachaEquipment(mode, () => sample) ?? []);
    expect(items).toHaveLength(count);
    expect(items.filter((item) => item.rarity >= 3)).toHaveLength(rare);
    expect(items.filter((item) => item.rarity === 5)).toHaveLength(myth);
    expect(items.every((item) => item.source === (item.rarity >= 3 ? 'gacha' : 'shop'))).toBe(true);
  });

  it.each([
    ['wall', 120, 30, 150, 40],
    ['boss', 220, 60, 250, 70],
  ] as const)('%s のドロップ率と ノーミス・はやうち の上乗せ', (source, base, baseRare, boosted, boostedRare) => {
    const roll = (noMiss: boolean, quickHits: number) => samples.flatMap((sample) =>
      rollBossEquipment(source, noMiss, quickHits, () => sample) ?? [],
    );
    const normal = roll(false, 0);
    const perfect = roll(true, 3);
    expect(normal).toHaveLength(base);
    expect(normal.filter((item) => item.rarity >= 4)).toHaveLength(baseRare);
    expect(roll(true, 2)).toHaveLength(base + 15);
    expect(roll(false, 3)).toHaveLength(base + 15);
    expect(perfect).toHaveLength(boosted);
    expect(perfect.filter((item) => item.rarity >= 4)).toHaveLength(boostedRare);
    expect(perfect.every((item) => item.source === source)).toBe(true);
  });

  it('ショップの同じ商品を引くと購入履歴を保ち、メダルで還元する', () => {
    const item = SHOP_ITEMS[0];
    const initial = { ...freshShop(), wish: item.id };
    const acquired = awardEquipment(initial, item);
    expect(acquired).toMatchObject({ shop: { owned: [item.id], wish: null }, reward: { duplicateMedals: 0 } });
    expect(acquired.shop).toMatchObject({ equipment: {}, lastPurchase: null });
    const duplicate = awardEquipment(acquired.shop, item);
    expect(duplicate.shop).toBe(acquired.shop);
    expect(duplicate.reward).toEqual({ id: item.id, duplicateMedals: 5 });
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
