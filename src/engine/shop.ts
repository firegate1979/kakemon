import { START_DAN, STAGE_ORDER } from '../data/stages';

export const SHOP_SLOTS = ['weapon', 'shield', 'charm', 'costume'] as const;
export type ShopSlot = (typeof SHOP_SLOTS)[number];
export const SLOT_LABELS: Record<ShopSlot, string> = {
  weapon: '⚔ ぶき', shield: '🛡 たて', charm: '🍀 おまもり', costume: '👑 きせかえ',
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

interface CatalogItem {
  id: string;
  slot: ShopSlot;
  name: string;
  price: number;
  wins: number;
  description: string;
  effect?: ShopEffect;
}

export const SHOP_ITEMS = [
  { id: 'stick', slot: 'weapon', name: 'きのぼう', price: 12, wins: 1, description: 'いっぱつ せいかいで ついげき +3', effect: { pursuit: 3 } },
  { id: 'flame-sword', slot: 'weapon', name: 'ほのおのけん', price: 28, wins: 2, description: 'いっぱつ せいかいで ついげき +6', effect: { pursuit: 6 } },
  { id: 'lightning-spear', slot: 'weapon', name: 'いなずまのやり', price: 48, wins: 3, description: 'ついげき +8・はやうちで さらに +10', effect: { pursuit: 8, quickPursuit: 10 } },
  { id: 'ice-hammer', slot: 'weapon', name: 'こおりのハンマー', price: 68, wins: 5, description: 'いっぱつ せいかいで ついげき +14', effect: { pursuit: 14 } },
  { id: 'rainbow-sword', slot: 'weapon', name: 'にじのけん', price: 98, wins: 8, description: 'いっぱつ せいかいで ついげき +20', effect: { pursuit: 20 } },
  { id: 'shell-shield', slot: 'shield', name: 'かいがらのたて', price: 12, wins: 1, description: 'こうげきと はんげきを −2', effect: { defense: 2 } },
  { id: 'guard-shield', slot: 'shield', name: 'まもりのたて', price: 28, wins: 2, description: 'こうげきと はんげきを −4', effect: { defense: 4 } },
  { id: 'dragon-shield', slot: 'shield', name: 'ドラゴンのたて', price: 58, wins: 4, description: 'こうげきと はんげきを −7', effect: { defense: 7 } },
  { id: 'light-shield', slot: 'shield', name: 'ひかりのたて', price: 88, wins: 7, description: 'ダメージ −10・さいしょの 1かいは さらに はんぶん', effect: { defense: 10, openBarrier: true } },
  { id: 'lucky', slot: 'charm', name: 'ラッキーおまもり', price: 20, wins: 1, description: 'バトルの メダルが 10% アップ（さいてい +1）', effect: { lucky: true } },
  { id: 'life', slot: 'charm', name: 'いのちのおまもり', price: 26, wins: 1, description: 'さいだい げんきが 20% アップ', effect: { hpBoost: true } },
  { id: 'peace', slot: 'charm', name: 'あんしんおまもり', price: 34, wins: 2, description: 'バトルごとに はんげきを 1かい ふせぐ', effect: { counterGuard: true } },
  { id: 'quick', slot: 'charm', name: 'はやうちおまもり', price: 42, wins: 3, description: 'はやうちの めやすが 1びょう のびる', effect: { quickMs: 1000 } },
  { id: 'prey', slot: 'charm', name: 'えもののおまもり', price: 55, wins: 4, description: 'えもの +1もん・こくふく メダルが さらに +2', effect: { preyBoost: true } },
  { id: 'revive', slot: 'charm', name: 'ふっかつの はね', price: 80, wins: 6, description: 'てったいの かわりに 1かいだけ げんき まんたん', effect: { revive: true } },
  { id: 'ribbon', slot: 'costume', name: 'おおきな リボン', price: 10, wins: 1, description: 'あたまに ピンクの リボン' },
  { id: 'star-hat', slot: 'costume', name: 'ほしの ぼうし', price: 18, wins: 1, description: 'あたまに キラキラの ほしぼうし' },
  { id: 'sunglasses', slot: 'costume', name: 'おしゃれ サングラス', price: 24, wins: 2, description: 'まんまる レンズで おしゃれ' },
  { id: 'flower-crown', slot: 'costume', name: 'おはなの かんむり', price: 30, wins: 2, description: 'あたまに いろとりどりの おはな' },
  { id: 'gold-crown', slot: 'costume', name: 'きんの かんむり', price: 48, wins: 3, description: 'ぴかぴかの おうかん' },
  { id: 'rainbow-cape', slot: 'costume', name: 'にじの マント', price: 64, wins: 5, description: 'せなかに ふわりと にじの マント' },
  { id: 'season-aura', slot: 'costume', name: 'ほのおと ゆきの オーラ', price: 90, wins: 7, description: 'ほのおと ゆきが あいぼうを つつむ' },
] as const satisfies readonly CatalogItem[];

export type ShopItemId = (typeof SHOP_ITEMS)[number]['id'];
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
  return SHOP_ITEMS.find((item) => item.id === id);
}

export function freshShop(): ShopState {
  return { legacyAccess: false, owned: [], equipment: {}, wish: null, lastPurchase: null };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function cleanShop(value: unknown): ShopState {
  const raw = record(value);
  const owned = SHOP_ITEMS.filter((item) => Array.isArray(raw.owned) && raw.owned.includes(item.id)).map((item) => item.id);
  const equipment: Equipment = {};
  for (const slot of SHOP_SLOTS) {
    const item = shopItem(record(raw.equipment)[slot]);
    if (item?.slot === slot && owned.includes(item.id)) equipment[slot] = item.id;
  }
  const wish = shopItem(raw.wish)?.id ?? null;
  const purchase = record(raw.lastPurchase);
  const bought = shopItem(purchase.id);
  const previous = shopItem(purchase.previous);
  return {
    legacyAccess: raw.legacyAccess === true,
    owned, equipment, wish: wish && !owned.includes(wish) ? wish : null,
    lastPurchase: bought && owned.includes(bought.id) && purchase.price === bought.price
      ? { id: bought.id, price: bought.price, previous: previous?.slot === bought.slot && previous.id !== bought.id && owned.includes(previous.id) ? previous.id : null }
      : null,
  };
}

type Progress = Record<number, { bossDefeated: boolean; unlocked: boolean }>;

export function shopWins(stages: Progress): number {
  return STAGE_ORDER.filter((dan) => stages[dan]?.bossDefeated).length;
}

export function legacyShopAccess(stages: Progress): boolean {
  return STAGE_ORDER.some((dan) => dan !== START_DAN && stages[dan]?.unlocked);
}

export function shopOpen(stages: Progress, shop: ShopState): boolean {
  return stages[START_DAN]?.bossDefeated === true || shop.legacyAccess;
}

export function itemAvailable(item: ShopItem, stages: Progress, shop: ShopState): boolean {
  return shopOpen(stages, shop) && Math.max(1, shopWins(stages)) >= item.wins;
}

export function equipmentEffects(equipment: Equipment): ShopEffect {
  return Object.assign({}, ...SHOP_SLOTS.map((slot) => {
    const item = shopItem(equipment[slot]);
    return item?.slot === slot ? item.effect : undefined;
  }));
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
  return base > 0 ? Math.max(1, Math.floor(base / 10)) : 0;
}
