import { LEGEND_IDS, MYTH_IDS, WILD_IDS } from '../data/monsters';
import { FIRST_ISLAND_ORDER } from '../data/stages';
import { KIWAMI_RECIPES } from './kiwami';
import type { Collection } from './gacha';
import { allMastered } from './mastery';
import type { MasteryMap } from './types';

export const MYTH_COST = 5;
export const ANNIVERSARY_COUNT = 100;
export const ZUKAN_COMPLETE_MEDALS = 200;
export const KUKU_REWARD = 'kukunokami';

export const MYTH_RECIPES = [
  { target: 'honootori', bases: ['gurenoh', 'kagaribi'] },
  { target: 'shionami', bases: ['uzumaking', 'minamigami'] },
  { target: 'morinushi', bases: ['daijuoh', 'futabamori'] },
  { target: 'akebono', bases: ['sunraio'], partner: 'tsukikagerou' },
] as const;

export const MYTH_HINT: Readonly<Record<string, string>> = {
  honootori: 'ほのおの ★4 と、かけら 5こで しんか！',
  shionami: 'みずの ★4 と、かけら 5こで しんか！',
  morinushi: 'くさの ★4 と、かけら 5こで しんか！',
  akebono: 'サンライオと ツキカゲロウを ならべて とくべつがったい！',
  ...Object.fromEntries(KIWAMI_RECIPES.map(({ dan, target }) => [target, `${dan}のしまの ★4 と ぬしの しるし3こ、9もんの おぼえ度2で きわみに！`])),
  kukunokami: 'ぬし 10たいに かって、90もんを おぼえ度2に しよう！',
};

export interface ShinwaState {
  mythShards: number;
  mythBossGift: boolean;
  mythDungeonDay: string;
  mythRematchDay: string;
  mythStarDay: string;
  zukanAnniversary: boolean;
}

export function freshShinwa(): ShinwaState {
  return { mythShards: 0, mythBossGift: false, mythDungeonDay: '', mythRematchDay: '', mythStarDay: '', zukanAnniversary: false };
}

function owns(collection: Collection, id: string): boolean {
  return (collection[id]?.count ?? 0) > 0;
}

export function zukanFound(collection: Collection, bosses: number): number {
  return 1 + bosses + [...WILD_IDS, ...LEGEND_IDS, ...MYTH_IDS].filter((id) => owns(collection, id)).length;
}

export function mythRequirementsMet(collection: Collection, base: string, target: string): boolean {
  const recipe = MYTH_RECIPES.find((r) => r.target === target && r.bases.some((id) => id === base));
  return !!recipe && owns(collection, base) && (!('partner' in recipe) || owns(collection, recipe.partner));
}

export function fuseMyth(collection: Collection, shards: number, base: string, target: string): Collection | null {
  if (shards < MYTH_COST || !mythRequirementsMet(collection, base, target)) return null;
  const next = { ...collection };
  const previous = next[target] ?? { count: 0, kizuna: 0, shiny: false };
  next[target] = {
    ...previous,
    count: previous.count + 1,
    seen: true,
    shiny: previous.shiny || collection[base].shiny || (target === 'akebono' && collection.tsukikagerou.shiny),
  };
  return next;
}

export function bossShardGift(stages: Readonly<Record<number, { bossDefeated: boolean }>>, claimed: boolean): number {
  return !claimed && Object.values(stages).filter((stage) => stage.bossDefeated).length >= 3 ? 2 : 0;
}

export function grantMythShards(
  state: ShinwaState,
  sources: { dungeonDay?: string; rematchDay?: string; starDay?: string; stampCardCompleted: boolean; bossGift?: number },
): ShinwaState {
  const starDay = sources.starDay ?? '';
  const star = starDay > state.mythStarDay;
  const dungeonDay = sources.dungeonDay ?? '';
  const rematchDay = sources.rematchDay ?? '';
  const dungeon = dungeonDay > state.mythDungeonDay;
  const rematch = rematchDay > state.mythRematchDay;
  return {
    mythBossGift: state.mythBossGift || !!sources.bossGift,
    zukanAnniversary: state.zukanAnniversary,
    mythDungeonDay: dungeon ? dungeonDay : state.mythDungeonDay,
    mythRematchDay: rematch ? rematchDay : state.mythRematchDay,
    mythStarDay: star ? starDay : state.mythStarDay,
    mythShards: state.mythShards + Number(star) + Number(dungeon) + Number(rematch) + (sources.stampCardCompleted ? 2 : 0) + (sources.bossGift ?? 0),
  };
}

export function awardKuku(collection: Collection, stages: Readonly<Record<number, { bossDefeated: boolean }>>, mastery: Readonly<Record<number, MasteryMap>>): Collection {
  if (owns(collection, KUKU_REWARD)) return collection;
  if (!FIRST_ISLAND_ORDER.every((dan) => stages[dan]?.bossDefeated && allMastered(mastery[dan] ?? {}))) return collection;
  return { ...collection, [KUKU_REWARD]: { count: 1, kizuna: 0, shiny: true, seen: true } };
}
