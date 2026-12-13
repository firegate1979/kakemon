import { CONTINENT_ORDER, START_DAN, STAGE_ORDER } from '../data/stages';
import { BASE_UNIT } from './scale';

export const SHOP_SLOTS = ['weapon', 'shield', 'charm', 'costume'] as const;
export type ShopSlot = (typeof SHOP_SLOTS)[number];
export const SLOT_LABELS: Record<ShopSlot, string> = {
  weapon: '⚔ ぶき', shield: '🛡 たて', charm: '🍀 おまもり', costume: '👑 あたま',
};

type ShopEffect = {
  pursuit?: number;
  quickPursuit?: number;
  defense?: number;
  openBarrier?: boolean;
  lucky?: boolean;
  hpBoost?: boolean;
  counterGuard?: boolean;
  quickMs?: number;
  preyBoost?: boolean;
  revive?: boolean;
};

export type EquipmentRarity = 1 | 2 | 3 | 4 | 5;
export type EquipmentSource = 'shop' | 'gacha' | 'wall' | 'boss';

export const EQUIPMENT_HINTS = {
  gacha: 'ガチャから まれに でる！',
  wall: 'おおモヤに かつと まれに でる！',
  boss: 'ぬしバトルに かつと まれに でる！',
} as const;

interface CatalogItem {
  id: string;
  slot: ShopSlot;
  name: string;
  rarity: EquipmentRarity;
  source: EquipmentSource;
  price: number;
  wins: number;
  description: string;
  effect?: ShopEffect;
}

export const SHOP_ITEMS = [
  { id: 'stick', slot: 'weapon', name: 'きのぼう', rarity: 1, source: 'shop', price: 12, wins: 1, description: 'いっぱつ せいかいで ついげき +3', effect: { pursuit: 3 } },
  { id: 'flame-sword', slot: 'weapon', name: 'ほのおのけん', rarity: 2, source: 'shop', price: 38, wins: 3, description: 'いっぱつ せいかいで ついげき +6', effect: { pursuit: 6 } },
  { id: 'lightning-spear', slot: 'weapon', name: 'いなずまのやり', rarity: 2, source: 'shop', price: 52, wins: 3, description: 'ついげき +8・はやうちで さらに +5', effect: { pursuit: 8, quickPursuit: 5 } },
  { id: 'ice-hammer', slot: 'weapon', name: 'こおりのハンマー', rarity: 3, source: 'shop', price: 85, wins: 5, description: 'いっぱつ せいかいで ついげき +14', effect: { pursuit: 14 } },
  { id: 'rainbow-sword', slot: 'weapon', name: 'にじのけん', rarity: 4, source: 'shop', price: 98, wins: 10, description: 'いっぱつ せいかいで ついげき +20', effect: { pursuit: 20 } },
  { id: 'shell-shield', slot: 'shield', name: 'かいがらのたて', rarity: 1, source: 'shop', price: 12, wins: 1, description: 'こうげきと はんげきを −2', effect: { defense: 2 } },
  { id: 'guard-shield', slot: 'shield', name: 'まもりのたて', rarity: 2, source: 'shop', price: 38, wins: 3, description: 'こうげきと はんげきを −4', effect: { defense: 4 } },
  { id: 'dragon-shield', slot: 'shield', name: 'ドラゴンのたて', rarity: 3, source: 'shop', price: 72, wins: 5, description: 'こうげきと はんげきを −7', effect: { defense: 7 } },
  { id: 'light-shield', slot: 'shield', name: 'ひかりのたて', rarity: 4, source: 'shop', price: 88, wins: 10, description: 'ダメージ −10・さいしょの 1かいは さらに はんぶん', effect: { defense: 10, openBarrier: true } },
  { id: 'lucky', slot: 'charm', name: 'ラッキーおまもり', rarity: 1, source: 'shop', price: 20, wins: 1, description: 'ぼうけんの メダルが さいだい +1', effect: { lucky: true } },
  { id: 'life', slot: 'charm', name: 'いのちのおまもり', rarity: 1, source: 'shop', price: 26, wins: 1, description: 'さいだい げんきが 20% アップ', effect: { hpBoost: true } },
  { id: 'peace', slot: 'charm', name: 'あんしんおまもり', rarity: 2, source: 'shop', price: 42, wins: 3, description: 'バトルごとに はんげきを 1かい ふせぐ', effect: { counterGuard: true } },
  { id: 'quick', slot: 'charm', name: 'はやうちおまもり', rarity: 2, source: 'shop', price: 42, wins: 3, description: 'はやうちの めやすが 1びょう のびる', effect: { quickMs: 1000 } },
  { id: 'prey', slot: 'charm', name: 'えもののおまもり', rarity: 3, source: 'shop', price: 65, wins: 5, description: 'えもの +1もん・こくふく メダルが さらに +2', effect: { preyBoost: true } },
  { id: 'revive', slot: 'charm', name: 'ふっかつの はね', rarity: 4, source: 'shop', price: 80, wins: 10, description: 'てったいの かわりに 1かいだけ げんき まんたん', effect: { revive: true } },
  { id: 'ribbon', slot: 'costume', name: 'おおきな リボン', rarity: 1, source: 'shop', price: 10, wins: 1, description: 'あたまに ピンクの リボン' },
  { id: 'star-hat', slot: 'costume', name: 'ほしの ぼうし', rarity: 1, source: 'shop', price: 18, wins: 1, description: 'あたまに キラキラの ほしぼうし' },
  { id: 'sunglasses', slot: 'costume', name: 'おしゃれ サングラス', rarity: 2, source: 'shop', price: 24, wins: 3, description: 'まんまる レンズで おしゃれ' },
  { id: 'flower-crown', slot: 'costume', name: 'おはなの かんむり', rarity: 2, source: 'shop', price: 30, wins: 3, description: 'あたまに いろとりどりの おはな' },
  { id: 'gold-crown', slot: 'costume', name: 'きんの かんむり', rarity: 2, source: 'shop', price: 48, wins: 3, description: 'ぴかぴかの おうかん' },
  { id: 'rainbow-cape', slot: 'costume', name: 'にじの マント', rarity: 3, source: 'shop', price: 64, wins: 5, description: 'せなかに ふわりと にじの マント' },
  { id: 'season-aura', slot: 'costume', name: 'ほのおと ゆきの オーラ', rarity: 4, source: 'shop', price: 90, wins: 10, description: 'ほのおと ゆきが あいぼうを つつむ' },
] as const satisfies readonly CatalogItem[];

export const LIMITED_EQUIPMENT = [
  { id: 'comet-spear', slot: 'weapon', name: 'すいせいの やり', rarity: 3, source: 'gacha', price: 0, wins: 0, description: 'ついげき +11・はやうちで さらに +15', effect: { pursuit: 11, quickPursuit: 15 } },
  { id: 'miracle-feather', slot: 'charm', name: 'きせきの はねおまもり', rarity: 4, source: 'gacha', price: 0, wins: 0, description: 'さいだい げんき +20%・てったいまえに 1かい ぜんかい', effect: { hpBoost: true, revive: true } },
  { id: 'legend-sword', slot: 'weapon', name: 'でんせつの たいけん', rarity: 5, source: 'gacha', price: 0, wins: 0, description: 'ついげき +24・はやうちで さらに +8', effect: { pursuit: 24, quickPursuit: 8 } },
  { id: 'mist-cloak', slot: 'costume', name: 'おおモヤの マント', rarity: 3, source: 'wall', price: 0, wins: 0, description: 'モヤの マントで こうげきと はんげきを −2', effect: { defense: 2 } },
  { id: 'moon-shield', slot: 'shield', name: 'つきの たて', rarity: 4, source: 'wall', price: 0, wins: 0, description: 'ダメージ −8・はんげきを 1かい ふせぐ', effect: { defense: 8, counterGuard: true } },
  { id: 'boss-crown', slot: 'costume', name: 'ぬしの おうかん', rarity: 3, source: 'boss', price: 0, wins: 0, description: 'ぬしの おうかんで いっぱつ せいかいの ついげき +2', effect: { pursuit: 2 } },
  { id: 'sun-shield', slot: 'shield', name: 'たいようの たて', rarity: 4, source: 'boss', price: 0, wins: 0, description: 'ダメージ −11・さいしょの 1かいは さらに はんぶん', effect: { defense: 11, openBarrier: true } },
  { id: 'myth-shield', slot: 'shield', name: 'しんわの たて', rarity: 5, source: 'boss', price: 0, wins: 0, description: 'ダメージ −13・さいしょは はんぶん・はんげきを 1かい ふせぐ', effect: { defense: 13, openBarrier: true, counterGuard: true } },
] as const satisfies readonly CatalogItem[];

export const EQUIPMENT_CATALOG = [...SHOP_ITEMS, ...LIMITED_EQUIPMENT];
export type ShopItemId = (typeof EQUIPMENT_CATALOG)[number]['id'];
export type ShopItem = CatalogItem & { id: ShopItemId };
export type Equipment = Partial<Record<ShopSlot, ShopItemId>>;

export interface ShopState {
  legacyAccess: boolean;
  owned: ShopItemId[];
  equipment: Equipment;
  wish: ShopItemId | null;
  lastPurchase: { id: ShopItemId; price: number; previous: ShopItemId | null } | null;
}

export function shopItem(id: unknown): ShopItem | undefined {
  return EQUIPMENT_CATALOG.find((item) => item.id === id);
}

export function freshShop(): ShopState {
  return { legacyAccess: false, owned: [], equipment: {}, wish: null, lastPurchase: null };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

// A price change keeps an older purchase refundable at the amount paid.
const PREVIOUS_PRICES: Readonly<Partial<Record<ShopItemId, number>>> = {
  'flame-sword': 28,
  'lightning-spear': 48,
  'ice-hammer': 68,
  'guard-shield': 28,
  'dragon-shield': 58,
  peace: 34,
  prey: 55,
};

export function cleanShop(value: unknown): ShopState {
  const raw = record(value);
  const owned = EQUIPMENT_CATALOG.filter((item) => Array.isArray(raw.owned) && raw.owned.includes(item.id)).map((item) => item.id);
  const equipment: Equipment = {};
  for (const slot of SHOP_SLOTS) {
    const item = shopItem(record(raw.equipment)[slot]);
    if (item?.slot === slot && owned.includes(item.id)) equipment[slot] = item.id;
  }
  const wishItem = shopItem(raw.wish);
  const wish = wishItem?.source === 'shop' ? wishItem.id : null;
  const purchase = record(raw.lastPurchase);
  const bought = shopItem(purchase.id);
  const previous = shopItem(purchase.previous);
  return {
    legacyAccess: raw.legacyAccess === true,
    owned, equipment, wish: wish && !owned.includes(wish) ? wish : null,
    lastPurchase: bought?.source === 'shop' && owned.includes(bought.id) && typeof purchase.price === 'number'
      && (purchase.price === bought.price || purchase.price === PREVIOUS_PRICES[bought.id])
      ? { id: bought.id, price: purchase.price, previous: previous?.slot === bought.slot && previous.id !== bought.id && owned.includes(previous.id) ? previous.id : null }
      : null,
  };
}

export type EquipmentProgress = Readonly<Record<number, { bossDefeated: boolean }>>;
type Progress = Readonly<Record<number, { bossDefeated: boolean; unlocked: boolean }>>;

export function shopWins(stages: EquipmentProgress): number {
  return STAGE_ORDER.filter((dan) => stages[dan]?.bossDefeated).length;
}

export function maxUnlockedEquipRarity(stages: EquipmentProgress): EquipmentRarity {
  if (CONTINENT_ORDER.filter((dan) => stages[dan]?.bossDefeated).length >= 3) return 5;
  const wins = shopWins(stages);
  return wins >= 10 ? 4 : wins >= 5 ? 3 : wins >= 3 ? 2 : 1;
}

export function legacyShopAccess(stages: Progress): boolean {
  return STAGE_ORDER.some((dan) => dan !== START_DAN && stages[dan]?.unlocked);
}

export function shopOpen(stages: Progress, shop: ShopState): boolean {
  return stages[START_DAN]?.bossDefeated === true || shop.legacyAccess;
}

export function itemAvailable(item: ShopItem, stages: Progress, shop: ShopState): boolean {
  return item.source === 'shop' && shopOpen(stages, shop) && item.rarity <= maxUnlockedEquipRarity(stages) && Math.max(1, shopWins(stages)) >= item.wins;
}

export function equipmentEffects(equipment: Equipment, unit: number = BASE_UNIT): ShopEffect {
  const effects: ShopEffect = {};
  const scale = Math.min(1, unit / BASE_UNIT);
  const fixed = (value: number) => Math.max(1, Math.round(value * scale));
  for (const slot of SHOP_SLOTS) {
    const item = shopItem(equipment[slot]);
    if (item?.slot !== slot || !item.effect) continue;
    const { pursuit, quickPursuit, defense, ...flags } = item.effect;
    Object.assign(effects, flags);
    if (pursuit !== undefined) effects.pursuit = (effects.pursuit ?? 0) + fixed(pursuit);
    if (quickPursuit !== undefined) effects.quickPursuit = (effects.quickPursuit ?? 0) + fixed(quickPursuit);
    if (defense !== undefined) effects.defense = (effects.defense ?? 0) + fixed(defense);
  }
  return effects;
}

export function buyItem(shop: ShopState, item: ShopItem): ShopState {
  return {
    ...shop,
    owned: [...shop.owned, item.id],
    wish: shop.wish === item.id ? null : shop.wish,
    lastPurchase: { id: item.id, price: item.price, previous: shop.equipment[item.slot] ?? null },
  };
}

export function undoPurchase(shop: ShopState): ShopState {
  const purchase = shop.lastPurchase;
  const item = shopItem(purchase?.id);
  if (!purchase || !item) return shop;
  const equipment = { ...shop.equipment };
  if (equipment[item.slot] === item.id) {
    if (purchase.previous && shop.owned.includes(purchase.previous)) equipment[item.slot] = purchase.previous;
    else delete equipment[item.slot];
  }
  return { ...shop, equipment, owned: shop.owned.filter((id) => id !== item.id), lastPurchase: null };
}

export function luckyMedals(base: number): number {
  return base > 0 ? 1 : 0;
}
