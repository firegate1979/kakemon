import { rarityOf } from '../data/monsters';
import { PLAYABLE_DANS, stageOf } from '../data/stages';
import type { Collection } from './gacha';
import { allMastered } from './mastery';
import { awardEquipment } from './equipmentRewards';
import type { Rng } from './rng';
import { LIMITED_EQUIPMENT, type ShopState } from './shop';
import type { MasteryMap } from './types';

interface Progress {
  stages: Readonly<Record<number, { unlocked: boolean; bossDefeated: boolean }>>;
  masteryByDan: Readonly<Record<number, MasteryMap>>;
}

export const CHALLENGER_GOAL = 10;
export const LANDFALL_MEDALS = 10;

export function isGraduated(save: Progress, dan: number): boolean {
  return save.stages[dan]?.bossDefeated === true && allMastered(save.masteryByDan[dan] ?? {});
}

export function frontierDan(save: Progress): number | null {
  return PLAYABLE_DANS.find((dan) => save.stages[dan]?.unlocked && !isGraduated(save, dan)) ?? null;
}

export function nextPreviewDan(save: Progress): number | null {
  const front = frontierDan(save);
  const start = front === null ? 0 : PLAYABLE_DANS.indexOf(front) + 1;
  return PLAYABLE_DANS.slice(start).find((dan) => !save.stages[dan]?.unlocked) ?? null;
}

export function recentClearDan(save: Progress): number | null {
  return PLAYABLE_DANS.slice().reverse().find((dan) => save.stages[dan]?.bossDefeated) ?? null;
}

export function dungeonDans(save: Progress): number[] {
  const clear = recentClearDan(save);
  const front = frontierDan(save) ?? clear ?? PLAYABLE_DANS[0];
  return clear !== null && clear !== front ? [front, clear] : [front];
}

export function eligibleRematch(save: Progress, dan: number): boolean {
  return !isGraduated(save, dan) || recentClearDan(save) === dan;
}

export function adventureMedals(base: number, firstTry: number, completed: boolean, front: boolean, graduated: boolean): number {
  if (graduated) return Math.min(8, base);
  if (!front || !completed) return Math.min(16, base);
  // Reward thinking time without allowing a rare drop, gear or direct replay to raise the ceiling.
  const ceiling = Math.min(16, firstTry + 4);
  return Math.min(ceiling, Math.max(base + 2, ceiling - 1));
}

export function landfallMon(dan: number, collection: Collection, rng: Rng): string | undefined {
  const pool = stageOf(dan).wildIds.filter((id) => rarityOf(id) === 1);
  const missing = pool.filter((id) => !collection[id]?.count);
  const candidates = missing.length ? missing : pool;
  return candidates[Math.floor(rng() * candidates.length)];
}

export function challengeReward(shop: ShopState, stars: number, earned: number, rng: Rng) {
  const total = stars + earned;
  const missing = LIMITED_EQUIPMENT.filter((item) => !shop.owned.includes(item.id));
  const full = total >= CHALLENGER_GOAL;
  const item = full ? missing[Math.floor(rng() * missing.length)] : undefined;
  return {
    ...awardEquipment(shop, item),
    stars: total % CHALLENGER_GOAL,
    shards: Number(full && !item),
  };
}
