import { pick, type Rng } from './rng';

/** ガチャ1回に必要なメダル。 */
export const GACHA_COST = 20;
export const FIVE_DRAW_COST = 90;
export const MILEAGE_GOAL = 10;
export const ISLAND_PICKUP_RATE = 0.6;

export function mileageShards(before: number, draws: number): number {
  return Math.floor((before % MILEAGE_GOAL + draws) / MILEAGE_GOAL);
}
/** 色違いの確率（Phase 0 は体験用に 1/8）。 */
export const SHINY_RATE = 1 / 8;
/** かぶりがこの回数つづくと、次は天井（かならず NEW）。 */
export const PITY_STREAK = 2;
export const MAX_KIZUNA = 5;

/** レア度。★1 ノーマル / ★2 レア / ★3 スーパーレア */
export type GachaRarity = 1 | 2 | 3;

/** レア度ごとの 出る割合（合計 1）。★1 82% / ★2 16% / ★3 2% */
export const RARITY_RATE: Record<GachaRarity, number> = { 1: 0.82, 2: 0.16, 3: 0.02 };
/** デイリーガチャの レア度割合（★2・★3 が出やすい）。★1 68% / ★2 28% / ★3 4% */
export const DAILY_RARITY_RATE: Record<GachaRarity, number> = { 1: 0.68, 2: 0.28, 3: 0.04 };
/** レア天井: ★2以上が 出ないまま 9回 → 10回目は かならず ★2以上。 */
export const RARE_PITY = 10;
/** スーパーレア天井: ★3が 出ないまま 24回 → 25回目は かならず ★3（まだいない子から）。 */
export const SUPER_PITY = 25;

export interface CollectionEntry {
  /** いま いる数（ガチャ・ドロップで ふえ、がったいの そざいに すると へる。さいごの 1ぴきは へらない） */
  count: number;
  /** かぶるたびに上がる キズナ（0〜5） */
  kizuna: number;
  shiny: boolean;
  /** ぼうけんで であった（まだ なかまに なっていなくても ずかんに かげが のる）。むかしのセーブには ない */
  seen?: boolean;
}

export type Collection = Record<string, CollectionEntry>;

export interface GachaState {
  medals: number;
  collection: Collection;
  /** かぶりが何回つづいているか */
  dupStreak: number;
  /** ★2以上が 出ていない回数（むかしのセーブには ない → 0） */
  sinceRare?: number;
  /** ★3が 出ていない回数（むかしのセーブには ない → 0） */
  sinceSuper?: number;
}

/** 光の色。白 → 青 → 金 → 虹 の順に すごい。 */
export type GachaLight = 'white' | 'blue' | 'gold' | 'rainbow';
export const LIGHT_ORDER: readonly GachaLight[] = ['white', 'blue', 'gold', 'rainbow'];

export interface GachaResult {
  id: string;
  rarity: GachaRarity;
  shiny: boolean;
  /** はじめての なかま */
  isNew: boolean;
  /** はじめての 色違い */
  newShiny: boolean;
  kizuna: number;
  kizunaUp: boolean;
  /** 天井が発動したか（かぶり天井・レア天井・スーパーレア天井の どれか） */
  pity: boolean;
  /** レア天井（★2以上確定）で出た */
  pityRare: boolean;
  /** スーパーレア天井（★3確定）で出た */
  pitySuper: boolean;
  light: GachaLight;
}

export function canDraw(state: Pick<GachaState, 'medals'>, cost: number = GACHA_COST): boolean {
  return state.medals >= cost;
}

export interface DrawOptions {
  /** この1回の ねだん（きょうの チケットで ひく時は 0）。わたさない時は 20メダル */
  cost?: number;
  /** いろちがい かくてい（スタンプカード 7こめの ごほうび）。だれが出るか・レア度の確率は かえない */
  forceShiny?: boolean;
  /** デイリーガチャの 確率アップ（★1 68% / ★2 28% / ★3 4%） */
  rateUp?: boolean;
  minRarity?: 2;
  /** いまの しまの やせい。レア度と 天井の 条件を きめたあとで ピックアップする。 */
  pickupIds?: readonly string[];
}

export function ownedCount(collection: Collection, pool: readonly string[]): number {
  return pool.filter((id) => (collection[id]?.count ?? 0) > 0).length;
}

/** あと何回で ★3確定か（1 = つぎの1回）。 */
export function drawsToSuper(state: Pick<GachaState, 'sinceSuper'>): number {
  return Math.max(1, SUPER_PITY - (state.sinceSuper ?? 0));
}

/** あと何回で ★2以上確定か（1 = つぎの1回）。 */
export function drawsToRare(state: Pick<GachaState, 'sinceRare'>): number {
  return Math.max(1, RARE_PITY - (state.sinceRare ?? 0));
}

/**
 * 光の色を決める。レア度が高いほど すごい色。
 * - ★1: かぶり=白 / NEW=青 / 色違い=金
 * - ★2: 金
 * - ★3: 虹
 */
export function lightFor(rarity: GachaRarity, isNew: boolean, shiny: boolean): GachaLight {
  if (rarity === 3) return 'rainbow';
  if (rarity === 2) return 'gold';
  if (shiny) return 'gold';
  return isNew ? 'blue' : 'white';
}

/**
 * 昇格演出の色の うつりかわり（[出てきた時, 1回目のゆれ後, 2回目, 3回目]）。
 * 白から始まり、最後に final の色になる。
 * どのゆれで上がるかは 乱数（「さいごに 虹に ばける！」が あり得る）。
 */
export function lightSteps(final: GachaLight, rng: Rng): GachaLight[] {
  if (final === 'rainbow') {
    return rng() < 0.35 ? ['white', 'white', 'blue', 'rainbow'] : [...LIGHT_ORDER];
  }
  const ups = LIGHT_ORDER.indexOf(final);
  // 3回のゆれのうち、どの ups 回で 上がるか
  const shakes = [0, 1, 2];
  const chosen = new Set<number>();
  while (chosen.size < ups) {
    const left = shakes.filter((i) => !chosen.has(i));
    chosen.add(pick(rng, left));
  }
  const steps: GachaLight[] = ['white'];
  let level = 0;
  for (const i of shakes) {
    if (chosen.has(i)) level++;
    steps.push(LIGHT_ORDER[level]);
  }
  return steps;
}

function rollRarity(
  rng: Rng,
  tiers: readonly GachaRarity[],
  min: GachaRarity,
  rates: Record<GachaRarity, number> = RARITY_RATE,
): GachaRarity {
  const usable = tiers.filter((t) => t >= min);
  const from = usable.length > 0 ? usable : tiers;
  if (from.length === 1) return from[0];
  const total = from.reduce((s, t) => s + rates[t], 0);
  let r = rng() * total;
  // ★3 から順に見る（乱数が小さいほど レア）
  for (const t of from.slice().sort((x, y) => y - x)) {
    r -= rates[t];
    if (r < 0) return t;
  }
  return from[0];
}

/**
 * ガチャを1回ひく（もとの状態は書きかえない）。
 *
 * - 20メダルで1回。色違いは 1/8。かぶり → キズナ +1。
 * - レア度: 通常 ★1 82% / ★2 16% / ★3 2%（opts.rateUp=true で ★1 68% / ★2 28% / ★3 4%）。
 * - レア天井: ★2以上が 9回 出なかったら、10回目は かならず ★2以上。
 * - スーパーレア天井: ★3が 24回 出なかったら、25回目は かならず ★3。
 *   まだいない ★3 が いれば その子、全員いれば まだ持っていない色違い。
 * - かぶり天井: 2回つづけてかぶったら 3回目は かならず NEW（まだいない子がいる間）。
 *   全員そろっている時は、まだ色違いを持っていない子の色違いが かならず出る。
 *   レア天井・スーパーレア天井と かさなった回は そちらが先（かぶり天井は 次の回に もちこし）。
 *
 * rarityOf を わたさない時は 全員 ★1（レア度の抽選は しない）。
 * opts.cost で ねだんを かえられる（きょうの チケット = 0）。タダの回も 天井カウンターは 同じように すすむ。
 */
export function draw(
  state: GachaState,
  pool: readonly string[],
  rng: Rng,
  rarityFn: (id: string) => GachaRarity | 4 | 5 = () => 1,
  opts: DrawOptions = {},
): { state: GachaState; result: GachaResult } {
  // ★4 でんせつは ガチャに 出ない（もし プールに まざっても ★3 として あつかう）
  const rarityOf = (id: string): GachaRarity => Math.min(3, rarityFn(id)) as GachaRarity;
  const cost = Math.max(0, opts.cost ?? GACHA_COST);
  if (!canDraw(state, cost)) throw new Error('not enough medals');
  if (pool.length === 0) throw new Error('empty gacha pool');

  const has = (id: string) => (state.collection[id]?.count ?? 0) > 0;
  const hasShiny = (id: string) => !!state.collection[id]?.shiny;
  const tiers = ([1, 2, 3] as const).filter((t) => pool.some((id) => rarityOf(id) === t));
  const inTier = (t: GachaRarity) => pool.filter((id) => rarityOf(id) === t);

  const sinceRare = state.sinceRare ?? 0;
  const sinceSuper = state.sinceSuper ?? 0;
  const pitySuper = tiers.includes(3) && sinceSuper >= SUPER_PITY - 1;
  const pityRare = !pitySuper && tiers.some((t) => t >= 2) && sinceRare >= RARE_PITY - 1;
  const dupDue = state.dupStreak >= PITY_STREAK;
  const baseRates = opts.rateUp ? DAILY_RARITY_RATE : RARITY_RATE;
  const softBonus = tiers.includes(3) ? Math.max(0, Math.min(SUPER_PITY - 2, sinceSuper) - 18) * 0.04 : 0;
  const minTier = pityRare || opts.minRarity === 2 ? 2 : 1;
  const rates = { ...baseRates, 1: baseRates[1] - softBonus, 3: baseRates[3] + softBonus };
  if (minTier === 2) rates[2] += rates[1];

  // 乱数は いつも 同じ順に つかう（かくていの時も 1つ すすめる）
  let shiny = rng() < SHINY_RATE;
  if (opts.forceShiny) shiny = true;
  const tier: GachaRarity = pitySuper ? 3 : rollRarity(rng, tiers, minTier, rates);
  const members = inTier(tier);

  const pickupIds = new Set(opts.pickupIds);
  const pickMember = (eligible: readonly string[]) => {
    const here = eligible.filter((id) => pickupIds.has(id));
    if (here.length === 0 || here.every(has)) return pick(rng, eligible);
    const elsewhere = eligible.filter((id) => !pickupIds.has(id));
    if (elsewhere.length === 0) return pick(rng, here);
    return pick(rng, rng() < ISLAND_PICKUP_RATE ? here : elsewhere);
  };

  let id: string;
  let dupPity = false;
  if (pitySuper) {
    // ★3確定: まだいない子 → まだ色違いがない子（色違いで）→ だれか
    const fresh = members.filter((m) => !has(m));
    const plain = members.filter((m) => !hasShiny(m));
    if (fresh.length > 0) id = pickMember(fresh);
    else if (plain.length > 0) {
      id = pickMember(plain);
      shiny = true;
    } else id = pickMember(members);
  } else if (dupDue && tier <= 2) {
    // かぶり天井: まだいない子が いる間は かならず NEW。
    // 当たったレア度に いれば その子。いなければ ★が低い順に さがす（★3は スーパーレア天井と確率に まかせる）。
    const lowest = (ids: string[]) => {
      const min = Math.min(...ids.map((m) => rarityOf(m)));
      return ids.filter((m) => rarityOf(m) === min);
    };
    const firstNonEmpty = (...lists: string[][]) => lists.find((l) => l.length > 0) ?? [];
    const lowTiers = pool.filter((m) => rarityOf(m) <= 2);
    const fresh = lowTiers.filter((m) => !has(m));
    const plain = lowTiers.filter((m) => !hasShiny(m));
    // レア天井と かさなった時は「★2以上」の やくそくを 先に まもる（★1には 落とさない）
    const newOnes = firstNonEmpty(
      fresh.filter((m) => rarityOf(m) === tier),
      fresh.filter((m) => rarityOf(m) >= minTier),
      minTier === 2 ? [] : fresh,
    );
    // 色違いの ごほうびは 全員そろってから（まだいない子が いる間は NEW を 次の回に もちこす）
    const newShinies =
      fresh.length > 0
        ? []
        : firstNonEmpty(
            plain.filter((m) => rarityOf(m) === tier),
            plain.filter((m) => rarityOf(m) >= minTier),
            minTier === 2 ? [] : plain,
          );
    if (newOnes.length > 0) {
      id = pickMember(lowest(newOnes));
      dupPity = true;
    } else if (newShinies.length > 0) {
      // 全員そろっている: まだ持っていない色違い
      id = pickMember(lowest(newShinies));
      shiny = true;
      dupPity = true;
    } else id = pickMember(members);
  } else {
    id = pickMember(members);
  }

  const rarity = rarityOf(id);
  const prev = state.collection[id] ?? { count: 0, kizuna: 0, shiny: false };
  const isNew = prev.count === 0;
  const newShiny = shiny && !prev.shiny;
  const kizuna = isNew ? prev.kizuna : Math.min(MAX_KIZUNA, prev.kizuna + 1);
  const entry: CollectionEntry = { ...prev, count: prev.count + 1, kizuna, shiny: prev.shiny || shiny, seen: true };

  return {
    state: {
      medals: state.medals - cost,
      collection: { ...state.collection, [id]: entry },
      dupStreak: isNew || dupPity ? 0 : state.dupStreak + 1,
      sinceRare: rarity >= 2 ? 0 : sinceRare + 1,
      sinceSuper: rarity === 3 ? 0 : sinceSuper + 1,
    },
    result: {
      id,
      rarity,
      shiny,
      isNew,
      newShiny,
      kizuna,
      kizunaUp: kizuna > prev.kizuna,
      pity: dupPity || pityRare || pitySuper,
      pityRare,
      pitySuper,
      light: lightFor(rarity, isNew, shiny),
    },
  };
}

/** 90メダルをまとめて払い、5こめだけ ★2以上を保証する。 */
export function drawFive(
  state: GachaState,
  pool: readonly string[],
  rng: Rng,
  rarityOf: (id: string) => GachaRarity | 4 | 5,
  pickupIds?: readonly string[],
): { state: GachaState; results: GachaResult[] } {
  if (!canDraw(state, FIVE_DRAW_COST)) throw new Error('not enough medals');
  let next = { ...state, medals: state.medals - FIVE_DRAW_COST };
  const results: GachaResult[] = [];
  for (let index = 0; index < 5; index++) {
    const { state: after, result } = draw(next, pool, rng, rarityOf, {
      cost: 0,
      pickupIds,
      minRarity: index === 4 ? 2 : undefined,
    });
    next = after;
    results.push(result);
  }
  return { state: next, results };
}
