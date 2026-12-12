import { CONTINENT_MONS } from '../data/continentMons';
import { allMastered } from './mastery';
import type { Collection } from './gacha';
import type { MasteryMap } from './types';

export const KIWAMI_COST = 3;

export const KIWAMI_RECIPES = Object.entries(CONTINENT_MONS).map(([dan, island]) => ({
  dan: Number(dan), base: island.legendId, target: island.kiwamiId,
}));

export function kiwamiRecipe(target: string) {
  return KIWAMI_RECIPES.find((recipe) => recipe.target === target);
}

type Progress = {
  collection: Collection;
  stages: Readonly<Record<number, { bossDefeated: boolean; bossMarks?: number }>>;
  masteryByDan: Readonly<Record<number, MasteryMap>>;
};

export function kiwamiStatus(save: Progress, { dan, base, target }: (typeof KIWAMI_RECIPES)[number]) {
  const stage = save.stages[dan];
  const marks = stage?.bossMarks ?? 0;
  const mastered = allMastered(save.masteryByDan[dan] ?? {});
  const haveBase = (save.collection[base]?.count ?? 0) > 0;
  const joined = (save.collection[target]?.count ?? 0) > 0;
  const ready = !!stage?.bossDefeated && marks >= KIWAMI_COST && mastered && haveBase && !joined;
  return { marks, mastered, haveBase, joined, ready };
}

export function evolveKiwami(save: Progress, recipe: (typeof KIWAMI_RECIPES)[number]): Collection | null {
  if (!kiwamiStatus(save, recipe).ready) return null;
  return {
    ...save.collection,
    [recipe.target]: { count: 1, kizuna: 0, shiny: save.collection[recipe.base].shiny, seen: true },
  };
}
