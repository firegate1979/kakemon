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

/** Pass fromTap only inside the synchronous handler of an accepted action. */
export function playHaptic(kind: keyof typeof patterns, reducedEffects: boolean, fromTap = false): void {
  if (reducedEffects || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(patterns[kind]);
      return;
    }
    if (!fromTap || !/iPhone/.test(navigator.userAgent) || typeof document === 'undefined' || !document.body) return;

    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.setAttribute('data-haptic-switch', '');
    label.style.cssText = 'position:fixed;left:-100px;top:0;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.tabIndex = -1;
    input.setAttribute('switch', '');
    input.addEventListener('focus', () => input.blur());
    label.append(input);
    document.body.append(label);
    try {
      label.click();
    } finally {
      label.remove();
    }
  } catch {
    // Haptics are optional on browsers that block them.
  }
}
