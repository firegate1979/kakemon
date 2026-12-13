import type { Rng } from './rng';
import { LIMITED_EQUIPMENT, SHOP_ITEMS, type EquipmentRarity, type ShopItem, type ShopItemId, type ShopState } from './shop';

type Rates = Partial<Record<EquipmentRarity, number>>;

const GACHA_RATES: Rates = { 1: 2.5, 2: 1.8, 3: 0.8, 4: 0.3, 5: 0.1 };
const ENCOUNTER_RATES: Rates = { 3: 3, 4: 0.8, 5: 0.2 };
const BOSS_RATES: Rates = { 3: 6, 4: 1.5, 5: 0.4 };
const BOSS_REMATCH_RATES: Rates = { 3: 3, 4: 0.75, 5: 0.2 };

/** Keep each rarity's probability even when its bucket is locked or empty. */
export function rollEquipment(pool: readonly ShopItem[], rates: Rates, maxRarity: EquipmentRarity, rng: Rng): ShopItem | undefined {
  const roll = rng() * 100;
  let boundary = 0;
  for (const rarity of [1, 2, 3, 4, 5] as const) {
    boundary += rates[rarity] ?? 0;
    if (roll >= boundary) continue;
    if (rarity > maxRarity) return undefined;
    const items = pool.filter((item) => item.rarity === rarity);
    if (!items.length) return undefined;
    return items.length === 1 ? items[0] : items[Math.floor(rng() * items.length)];
  }
  return undefined;
}

const gachaPool = [
  ...SHOP_ITEMS.filter((item) => item.rarity <= 2),
  ...LIMITED_EQUIPMENT.filter((item) => item.source === 'gacha'),
];

export function rollGachaEquipment(maxRarity: EquipmentRarity, rng: Rng): ShopItem | undefined {
  return rollEquipment(gachaPool, GACHA_RATES, maxRarity, rng);
}

export function rollBossEquipment(source: 'wall' | 'boss', firstWin: boolean, maxRarity: EquipmentRarity, rng: Rng): ShopItem | undefined {
  const pool = LIMITED_EQUIPMENT.filter((item) => item.source === source || (source === 'wall' && item.rarity === 5));
  const rates = source === 'wall' ? ENCOUNTER_RATES : firstWin ? BOSS_RATES : BOSS_REMATCH_RATES;
  return rollEquipment(pool, rates, maxRarity, rng);
}

/** 強敵の勝利報酬。所持済み装備をメダルに換えない。 */
export function rollEncounterEquipment(shop: ShopState, maxRarity: EquipmentRarity, rng: Rng): ShopItem | undefined {
  const pool = LIMITED_EQUIPMENT.filter((item) => !shop.owned.includes(item.id));
  return rollEquipment(pool, ENCOUNTER_RATES, maxRarity, rng);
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
