export const PARTNER_GAUGE_MAX = 8;

export const PARTNER_SKILLS = [
  { id: 'quick', cost: 3, clears: 0, name: 'いちげき', label: 'わざ1', extraHits: 1 },
  { id: 'sweep', cost: 5, clears: 2, name: 'ぜんたい', label: 'わざ2', extraHits: 0 },
  { id: 'burst', cost: 8, clears: 5, name: 'だいひっさつ', label: 'わざ3', extraHits: 5 },
] as const;

export type PartnerSkill = typeof PARTNER_SKILLS[number];
export type PartnerSkillId = PartnerSkill['id'];

export function learnedPartnerSkills(clears: number): PartnerSkill[] {
  return PARTNER_SKILLS.filter((skill) => skill.clears <= clears);
}
