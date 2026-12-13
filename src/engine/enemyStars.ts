import { FIRST_ISLAND_ORDER, STAGE_ORDER } from '../data/stages';

export type EnemyStars = 1 | 2 | 3 | 4 | 5;
export interface EncounterRank {
  stars: EnemyStars;
  size: 1 | 2 | 3;
}

export function questRank(dan: number, tile: number, strong = false, first = false): EncounterRank {
  const index = STAGE_ORDER.indexOf(dan);
  if (first || index < 2) return { stars: !first && tile >= 4 ? 2 : 1, size: 1 };
  if (index >= FIRST_ISLAND_ORDER.length) {
    if (strong) return { stars: 4, size: 3 };
    return tile >= 4 ? { stars: 3, size: 2 } : { stars: 2, size: 1 };
  }
  if (strong && (tile < 5 || index >= 4)) return { stars: 3, size: 2 };
  return { stars: tile >= 3 ? 2 : 1, size: 1 };
}

export function wallRank(dan: number, tile: 3 | 6 | 7): EncounterRank {
  const index = STAGE_ORDER.indexOf(dan);
  if (index < 2) return { stars: tile === 7 ? 3 : 2, size: 1 };
  if (tile === 3) return { stars: index >= 4 ? 3 : 2, size: 2 };
  if (tile === 6) return index >= 6 ? { stars: 4, size: 3 } : { stars: 3, size: 2 };
  return index >= 7 ? { stars: 5, size: 3 } : { stars: index >= 4 ? 4 : 3, size: 2 };
}

export function dungeonRank(floor: number): EncounterRank {
  if (floor < 3) return { stars: 1, size: 1 };
  if (floor === 3) return { stars: 2, size: 2 };
  if (floor < 6) return { stars: 3, size: 2 };
  return { stars: floor < 10 ? 4 : 5, size: 3 };
}

export function minionStars(stars: EnemyStars): EnemyStars {
  return stars >= 4 ? 3 : stars === 3 ? 2 : 1;
}

export const STAR_DROP_MULT: Record<EnemyStars, number> = { 1: 1, 2: 1, 3: 1.3, 4: 1.8, 5: 2.5 };
