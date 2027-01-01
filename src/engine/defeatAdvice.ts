import { MONS, type MonType } from '../data/monsters';
import { STAGES } from '../data/stages';
import { teamMatchup, weakAgainst } from './affinity';
import type { Party } from './party';

export type DefeatAdvice =
  | { kind: 'guard'; id: string; type: MonType }
  | { kind: 'scout'; dan: number; type: MonType }
  | { kind: 'big-special'; burst: boolean }
  | { kind: 'power' }
  | { kind: 'party' }
  | { kind: 'recommend'; party: Party }
  | { kind: 'fusion'; id: string }
  | { kind: 'shop'; name: string }
  | { kind: 'practice' }
  | { kind: 'skill' }
  | { kind: 'retry' };

interface AdviceOptions {
  emptySlot: boolean;
  cause?: 'hp' | 'limit';
  firstTryRate?: number;
  guardAdvice?: Extract<DefeatAdvice, { kind: 'guard' | 'scout' }>;
  specialUsed?: boolean;
  burstAvailable?: boolean;
  recommendation?: { party: Party; improvement: number };
  fusionId?: string;
  shopItem?: string;
  quickRate: number;
  skillsUnused: boolean;
}

export function selectDefeatAdvice(opts: AdviceOptions): DefeatAdvice {
  if (opts.cause === 'hp' && opts.guardAdvice) return opts.guardAdvice;
  if (opts.cause === 'limit' && (opts.firstTryRate ?? 0) >= 0.8) {
    if (!opts.specialUsed) return { kind: 'big-special', burst: opts.burstAvailable ?? false };
    if (opts.fusionId) return { kind: 'fusion', id: opts.fusionId };
    if (opts.recommendation && opts.recommendation.improvement > 1e-9) {
      return { kind: 'recommend', party: opts.recommendation.party };
    }
    return { kind: 'power' };
  }
  if (opts.emptySlot) return { kind: 'party' };
  if (opts.recommendation && opts.recommendation.improvement > 1e-9) {
    return { kind: 'recommend', party: opts.recommendation.party };
  }
  if (opts.fusionId) return { kind: 'fusion', id: opts.fusionId };
  if (opts.shopItem) return { kind: 'shop', name: opts.shopItem };
  if (opts.quickRate < 0.3) return { kind: 'practice' };
  if (opts.skillsUnused) return { kind: 'skill' };
  return { kind: 'retry' };
}

export function missingGuardTypes(
  partner: MonType | undefined,
  allies: readonly (MonType | undefined)[],
  enemies: readonly (MonType | undefined)[],
): MonType[] {
  return [...new Set(enemies.flatMap((type) => {
    const guard = type && weakAgainst(type);
    return guard && !teamMatchup(partner, allies, type).guard ? [guard] : [];
  }))];
}

export function guardAdvice(types: readonly MonType[], owned: readonly string[], unlocked: (dan: number) => boolean):
  Extract<DefeatAdvice, { kind: 'guard' | 'scout' }> | undefined {
  for (const type of types) {
    const id = owned.find((id) => MONS[id]?.type === type);
    if (id) return { kind: 'guard', id, type };
  }
  for (const type of types) {
    const islands = STAGES.filter((island) => island.playable && unlocked(island.dan) && island.wildIds.some((id) => MONS[id].type === type));
    const island = islands.filter((island) => island.type === type).at(-1) ?? islands.at(-1);
    if (island) return { kind: 'scout', dan: island.dan, type };
  }
  return undefined;
}
