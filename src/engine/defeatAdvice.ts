import type { Party } from './party';

export type DefeatAdvice =
  | { kind: 'party' }
  | { kind: 'recommend'; party: Party }
  | { kind: 'fusion'; id: string }
  | { kind: 'shop'; name: string }
  | { kind: 'practice' }
  | { kind: 'skill' }
  | { kind: 'retry' };

interface AdviceOptions {
  emptySlot: boolean;
  recommendation?: { party: Party; improvement: number };
  fusionId?: string;
  shopItem?: string;
  quickRate: number;
  skillsUnused: boolean;
}

export function selectDefeatAdvice(opts: AdviceOptions): DefeatAdvice {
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
