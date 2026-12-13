import type { PartnerSkillId } from '../engine/partnerSkills';

const patterns = {
  warning: [25],
  enemy: [45, 30, 75],
  counter: [35, 25, 55],
  ally: [40],
  quick: [35, 25, 60],
  sweep: [45, 30, 45, 30, 80],
  burst: [40, 25, 40, 25, 55, 25, 110],
};

export function specialHaptic(hits: number, skill?: PartnerSkillId): PartnerSkillId {
  return skill ?? (hits >= 5 ? 'burst' : hits >= 3 ? 'sweep' : 'quick');
}

export function playHaptic(kind: keyof typeof patterns, reducedEffects: boolean): void {
  if (reducedEffects || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(patterns[kind]);
  } catch {
    // Haptics are optional on browsers that block them.
  }
}
