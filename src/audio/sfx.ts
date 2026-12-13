import { bgm } from './bgm';
import type { GachaLight, GachaRarity } from '../engine/gacha';
import type { SkillKind } from '../engine/skills';
import type { PartnerSkillId } from '../engine/partnerSkills';

export const sfx = {
  diceRoll: () => bgm.playEffect((fx, t) => fx.diceRoll(t + .1)),
  diceLand: (value: 1 | 2 | 3) => bgm.playEffect((fx, t) => fx.diceLand(t, value)),
  correct: (combo: number, boss: boolean) => bgm.playEffect((fx, t) => fx.pico(t, combo, boss)),
  divide: (parts: number, boss: boolean) => bgm.playEffect((fx, t) => fx.wakeru(t, parts, boss)),
  counter: (guarded: boolean) => bgm.playEffect((fx, t) => guarded ? fx.guard(t) : fx.counter(t)),
  special: (kind: PartnerSkillId | 'myth') => bgm.playEffect((fx, t) => {
    if (kind === 'quick') return fx.special3(t);
    if (kind === 'sweep') return fx.special5(t);
    return fx.special8(t);
  }),
  specialImpact: (kind: PartnerSkillId | 'myth') => bgm.playEffect((fx, t) => {
    if (kind === 'quick') return fx.impact3(t);
    if (kind === 'sweep') return fx.impact5(t);
    return fx.impact8(t, kind === 'myth');
  }),
  bossRage: () => bgm.playEffect((fx, t) => fx.impact8(t, true)),
  hit: (index: number) => bgm.playEffect((fx, t) => fx.hit(t, index)),
  ally: (kind: SkillKind, myth = false) => bgm.playEffect((fx, t) => {
    if (myth) {
      fx.special8(t);
      fx.impact8(t + .64, true);
    }
    switch (kind) {
      case 'atk': return fx.allyAtk(t);
      case 'hp': return fx.allyHeal(t);
      case 'def': return fx.allyDef(t);
      case 'sp': return fx.allySp(t);
      case 'kuku':
        fx.allyHeal(t);
        return fx.allyDef(t);
    }
  }),
  handle: () => bgm.playEffect((fx, t) => fx.handle(t)),
  knock: (count: number, light: GachaLight) => bgm.playEffect((fx, t) => fx.knock(t, count, light)),
  promote: (light: GachaLight) => bgm.playEffect((fx, t, timing) => {
    const at = timing.grid(light === 'rainbow' ? .62 : 0);
    const chord = timing.chord(at);
    if (light === 'rainbow') return fx.rainbowUp(t, at, chord);
    if (light === 'gold') return at - t + fx.goldUp(at, chord);
    return at - t + fx.blueUp(at, chord);
  }),
  pop: () => bgm.playEffect((fx, t) => fx.pop(t)),
  capsule: (order: number, light: GachaLight) => bgm.playEffect((fx, t) => fx.pon(t, order, light)),
  fanfare: (rarity: GachaRarity) => bgm.playEffect((fx, t, timing) => {
    const { time, synced } = timing.fanfare();
    return time - t + fx.fanfare(time, rarity, synced);
  }),
  newMon: () => bgm.playEffect((fx, t) => fx.newMon(t)),
  milestone: (rarity: number) => bgm.playEffect((fx, t) => rarity >= 4 ? fx.fanfare(t, 3) : fx.newMon(t)),
};
