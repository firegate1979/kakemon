import type { Rng } from './rng';
import { LIMITED_EQUIPMENT, SHOP_ITEMS, type EquipmentRarity, type ShopItem, type ShopItemId, type ShopState } from './shop';

export type GachaEquipmentMode = 'single' | 'daily' | 'five';
type Rates = Partial<Record<EquipmentRarity, number>>;

// Each row is an unconditional chance per draw in percent. The rest is no award.
const GACHA_RATES: Record<GachaEquipmentMode, Rates> = {
  single: { 1: 4, 2: 3, 3: 1.5, 4: 0.8, 5: 0.2 },
  daily: { 1: 4, 2: 3, 3: 2, 4: 1.1, 5: 0.4 },
  five: { 1: 4, 2: 3.5, 3: 2, 4: 1.1, 5: 0.4 },
};

function rollFrom(pool: readonly ShopItem[], rates: Rates, rng: Rng): ShopItem | undefined {
  const roll = rng() * 100;
  let boundary = 0;
  for (const [rarity, chance] of Object.entries(rates)) {
    boundary += chance;
    if (roll >= boundary) continue;
    const items = pool.filter((item) => item.rarity === Number(rarity));
    return items.length === 1 ? items[0] : items[Math.floor(rng() * items.length)];
  }
  return undefined;
}

const gachaPool = [
  ...SHOP_ITEMS.filter((item) => item.rarity <= 2),
  ...LIMITED_EQUIPMENT.filter((item) => item.source === 'gacha'),
];

export function rollGachaEquipment(mode: GachaEquipmentMode, rng: Rng): ShopItem | undefined {
  return rollFrom(gachaPool, GACHA_RATES[mode], rng);
}

export function rollBossEquipment(source: 'wall' | 'boss', noMiss: boolean, quickHits: number, rng: Rng): ShopItem | undefined {
  const bonus = Number(noMiss) + Number(quickHits >= 3);
  const rates = source === 'boss'
    ? { 3: 16 + bonus, 4: 5 + bonus * 0.5, 5: 1 }
    : { 3: 9 + bonus, 4: 3 + bonus * 0.5 };
  return rollFrom(LIMITED_EQUIPMENT.filter((item) => item.source === source), rates, rng);
}

/** 強敵の勝利報酬。所持済み装備をメダルに換えない。 */
export function rollEncounterEquipment(shop: ShopState, rng: Rng): ShopItem | undefined {
  const pool = LIMITED_EQUIPMENT.filter((item) => item.rarity >= 3 && !shop.owned.includes(item.id));
  return pool.length && rng() < 0.12 ? pool[Math.floor(rng() * pool.length)] : undefined;
}

const DUPLICATE_MEDALS = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 8 } as const;

export interface EquipmentReward {
  id: ShopItemId;
  duplicateMedals: number;
}

export function awardEquipment(shop: ShopState, item: ShopItem | undefined): { shop: ShopState; reward: EquipmentReward | null } {
  if (!item) return { shop, reward: null };
  if (shop.owned.includes(item.id)) {
    return { shop, reward: { id: item.id, duplicateMedals: DUPLICATE_MEDALS[item.rarity] } };
  }
  return {
    shop: { ...shop, owned: [...shop.owned, item.id], wish: shop.wish === item.id ? null : shop.wish },
    reward: { id: item.id, duplicateMedals: 0 },
  };
}
