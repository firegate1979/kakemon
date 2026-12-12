import { LEGEND_IDS, MYTH_IDS, rarityOf, typeOf, WILD_IDS } from '../data/monsters';
import { FIRST_ISLAND_ORDER } from '../data/stages';
import { spareCount } from './fusion';
import type { Collection } from './gacha';
import { allMastered } from './mastery';
import type { MasteryMap } from './types';

export const MYTH_COST = 5;
export const ANNIVERSARY_COUNT = 100;
export const KUKU_REWARD = 'kukunokami';

export const MYTH_RECIPES = [
  { target: 'honootori', bases: ['gurenoh', 'kagaribi'] },
  { target: 'shionami', bases: ['uzumaking', 'minamigami'] },
  { target: 'morinushi', bases: ['daijuoh', 'futabamori'] },
  { target: 'akebono', bases: ['sunraio'], partner: 'tsukikagerou' },
] as const;

export const MYTH_HINT: Readonly<Record<string, string>> = {
  honootori: 'ほのおの ★4 と、ほのおの ★3 の あまりで しんか！',
  shionami: 'みずの ★4 と、みずの ★3 の あまりで しんか！',
  morinushi: 'くさの ★4 と、くさの ★3 の あまりで しんか！',
  akebono: 'サンライオと ツキカゲロウを ならべて とくべつがったい！',
  goukarei: '11のしまの ★4 と ぬしの しるし3こ、9もんの おぼえ度2で きわみに！',
  tokikage: '12のしまの ★4 と ぬしの しるし3こ、9もんの おぼえ度2で きわみに！',
  tsukishiro: '15のしまの ★4 と ぬしの しるし3こ、9もんの おぼえ度2で きわみに！',
  kukunokami: 'ぬし 10たいに かって、90もんを おぼえ度2に しよう！',
};

export interface ShinwaState {
  mythShards: number;
  mythDungeonDay: string;
  mythRematchDay: string;
  zukanAnniversary: boolean;
}

export function freshShinwa(): ShinwaState {
  return { mythShards: 0, mythDungeonDay: '', mythRematchDay: '', zukanAnniversary: false };
}

function owns(collection: Collection, id: string): boolean {
  return (collection[id]?.count ?? 0) > 0;
}

export function zukanFound(collection: Collection, bosses: number): number {
  return 1 + bosses + [...WILD_IDS, ...LEGEND_IDS, ...MYTH_IDS].filter((id) => owns(collection, id)).length;
}

export function mythFusionsFor(collection: Collection, base: string, target: string): string[] {
  const recipe = MYTH_RECIPES.find((r) => r.target === target && r.bases.some((id) => id === base));
  if (!recipe || !owns(collection, base)) return [];
  if ('partner' in recipe) return owns(collection, recipe.partner) ? [recipe.partner] : [];
  return WILD_IDS.filter((id) => rarityOf(id) === 3 && typeOf(id) === typeOf(base) && spareCount(collection, id) > 0);
}

export function fuseMyth(collection: Collection, shards: number, base: string, material: string, target: string): Collection | null {
  if (shards < MYTH_COST || !mythFusionsFor(collection, base, target).includes(material)) return null;
  const next = { ...collection };
  const previous = next[target] ?? { count: 0, kizuna: 0, shiny: false };
  next[target] = {
    ...previous,
    count: previous.count + 1,
    seen: true,
    shiny: previous.shiny || collection[base].shiny || (target === 'akebono' && collection[material].shiny),
  };
  if (target !== 'akebono') next[material] = { ...next[material], count: next[material].count - 1 };
  return next;
}

export function grantMythShards(
  state: ShinwaState,
  sources: { dungeonDay?: string; rematchDay?: string; stampCardCompleted: boolean },
): ShinwaState {
  const dungeonDay = sources.dungeonDay ?? '';
  const rematchDay = sources.rematchDay ?? '';
  const dungeon = dungeonDay > state.mythDungeonDay;
  const rematch = rematchDay > state.mythRematchDay;
  return {
    zukanAnniversary: state.zukanAnniversary,
    mythDungeonDay: dungeon ? dungeonDay : state.mythDungeonDay,
    mythRematchDay: rematch ? rematchDay : state.mythRematchDay,
    mythShards: state.mythShards + Number(dungeon) + Number(rematch) + (sources.stampCardCompleted ? 2 : 0),
  };
}

export function awardKuku(collection: Collection, stages: Readonly<Record<number, { bossDefeated: boolean }>>, mastery: Readonly<Record<number, MasteryMap>>): Collection {
  if (owns(collection, KUKU_REWARD)) return collection;
  if (!FIRST_ISLAND_ORDER.every((dan) => stages[dan]?.bossDefeated && allMastered(mastery[dan] ?? {}))) return collection;
  return { ...collection, [KUKU_REWARD]: { count: 1, kizuna: 0, shiny: true, seen: true } };
}
