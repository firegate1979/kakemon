import { rarityOf } from '../data/monsters';
import { nextPlayableDan, PLAYABLE_DANS, stageOf } from '../data/stages';
import type { Collection } from './gacha';
import { allMastered, masteredCount } from './mastery';
import { awardEquipment, rollEquipment } from './equipmentRewards';
import type { Rng } from './rng';
import { EQUIPMENT_CATALOG, type EquipmentRarity, type ShopState } from './shop';
import type { MasteryMap } from './types';

interface Progress {
  stages: Readonly<Record<number, { unlocked: boolean; bossDefeated: boolean; graduationCelebrated?: boolean }>>;
  masteryByDan: Readonly<Record<number, MasteryMap>>;
}

export const CHALLENGER_GOAL = 10;

export function isGraduated(save: Progress, dan: number): boolean {
  return save.stages[dan]?.bossDefeated === true && (save.stages[dan]?.graduationCelebrated === true || allMastered(save.masteryByDan[dan] ?? {}));
}

export function frontierDan(save: Progress): number | null {
  return PLAYABLE_DANS.find((dan) => save.stages[dan]?.unlocked && !isGraduated(save, dan)) ?? null;
}

export function scoutDan(save: Progress, dan: number, completedAdventure: boolean, firstTry: number, quick: number): number | null {
  const immediate = nextPlayableDan(dan);
  const front = frontierDan(save);
  const next = immediate !== null && save.stages[immediate]?.unlocked ? immediate
    : front !== null && PLAYABLE_DANS.indexOf(front) > PLAYABLE_DANS.indexOf(dan) ? front : null;
  const mastered = save.stages[dan]?.bossDefeated && masteredCount(save.masteryByDan[dan] ?? {}) >= 7;
  return mastered || (completedAdventure && firstTry >= 10 && quick >= 4) ? next : null;
}

export function guestFor(save: Progress & { collection: Collection }, dan: number, rng: Rng) {
  if (isGraduated(save, dan) || masteredCount(save.masteryByDan[dan] ?? {}) < 6) return undefined;
  const next = nextPlayableDan(dan);
  if (next === null) return undefined;
  const pool = stageOf(next).wildIds.filter((id) => rarityOf(id) === 1);
  const unseen = pool.filter((id) => !save.collection[id]?.seen && !save.collection[id]?.count);
  if (!pool.length || (unseen.length < pool.length && rng() >= 0.5)) return undefined;
  const candidates = unseen.length ? unseen : pool;
  return { dan: next, id: candidates[Math.floor(rng() * candidates.length)] };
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

export function adventureMedalCap(front: boolean, graduated: boolean): number {
  return graduated ? 5 : front ? 10 : 8;
}

export function adventureMedals(base: number, firstTry: number, completed: boolean, front: boolean, graduated: boolean): number {
  const cap = adventureMedalCap(front, graduated);
  if (!completed) return Math.min(cap - 1, Math.floor(base / 2));
  const ceiling = Math.min(cap, Math.floor(firstTry / 2) + (graduated ? 1 : front ? 4 : 2));
  return Math.min(ceiling, ceiling - 1 + Number(base >= firstTry + 1));
}

export function landfallMon(dan: number, collection: Collection, rng: Rng): string | undefined {
  const pool = stageOf(dan).wildIds.filter((id) => rarityOf(id) === 1);
  const missing = pool.filter((id) => !collection[id]?.count);
  const candidates = missing.length ? missing : pool;
  return candidates[Math.floor(rng() * candidates.length)];
}

export function challengeReward(shop: ShopState, stars: number, earned: number, maxRarity: EquipmentRarity, rng: Rng) {
  const total = stars + earned;
  const full = total >= CHALLENGER_GOAL;
  const missing = EQUIPMENT_CATALOG.filter((item) => item.rarity <= maxRarity && !shop.owned.includes(item.id));
  const basic = missing.filter((item) => item.rarity <= 3);
  const dream = full && basic.length > 0 && maxRarity >= 4
    ? rollEquipment(missing, { 4: 3, 5: 0.5 }, maxRarity, rng)
    : undefined;
  const item = dream ?? (full && basic.length > 0 ? basic[Math.floor(rng() * basic.length)] : undefined);
  return {
    ...awardEquipment(shop, item),
    stars: total % CHALLENGER_GOAL,
    shards: Number(full && !item),
  };
}
