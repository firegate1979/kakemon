import { createSynth, frequency } from './instruments';
import type { mixLevels } from './mix';
import { home } from './scores/home';
import { battle } from './scores/battle';
import { boss } from './scores/boss';

import { gacha } from './scores/gacha';

export const scores = { home, battle, boss, gacha };
export type Track = keyof typeof scores;
type Synth = ReturnType<ReturnType<typeof createSynth>>;
type Levels = ReturnType<typeof mixLevels>;
export const STEPS_PER_BAR = 16;

const arp = [0, 1, 2, 1];
const bossBass = [0, 0, 12, 0, 0, 12, 0, 10];
const fill = [200, 170, 140, 110];

export function scheduleStep(track: Track, step: number, t: number, dt: number, synth: Synth, levels: Levels) {
  const score = scores[track];
  const bar = Math.floor(step / STEPS_PER_BAR) - score.introBars;
  const s = step % STEPS_PER_BAR;
  if (bar < 0) {
    fanfare(bar + score.introBars, s, t, dt, synth);
    return;
  }
  const b = bar % score.bars.length;
  const [root, chord, melody, split] = score.bars[b];
  const [r, ch] = s >= 8 && split ? split : [root, chord];
  const note = melody.find(([start]) => start === s);

  if (track === 'home') {
    if (note) synth.marimba(frequency(note[1]), t, note[2] * dt);
    if (s === 4 || s === 12) for (const m of ch) synth.epiano(frequency(m), t, dt * 3);
    if (s === 0) synth.pizz(frequency(r), t, dt * 3);
    if (s === 8) synth.pizz(frequency(r + 7), t, dt * 3);
    if (s === 14) synth.pizz(frequency(r + 12), t, dt * 1.5, .5);
    if (s === 0 || s === 8) synth.kick(t, .4);
    if (s === 4 || s === 12) synth.snare(t, .3);
    if (s % 2 === 0 && levels.hat) synth.shaker(t, s % 4 ? 1 : .5);
    if (s % 2 === 0 && levels.arp) synth.glock(frequency(ch[(s / 2) % 3] + 24), t);
  } else if (track === 'battle') {
    if (note) synth.lead(frequency(note[1]), t, note[2] * dt * .92);
    if (s === 0 || s === 6 || s === 12) for (const m of ch) synth.stab(frequency(m), t, dt * 1.6);
    if (s % 2 === 0) synth.octaveBass(frequency(r + (s % 4 ? 12 : 0)), t, dt * 1.6);
    if (s === 0 || s === 8 || s === 11) synth.kick(t);
    if (s === 4 || s === 12) synth.snare(t);
    if ((b === 7 || b === 15) && s >= 13) synth.snare(t, .5);
    if (s % 2 === 0 && levels.hat) synth.hat(t, s % 4 ? 1 : .6);
    if (levels.arp) {
      if (s % 2 !== 0) synth.hat16(t, .7);
      synth.glock(frequency(ch[arp[s % 4]] + 24), t);
    }
  } else {
    if (note) {
      synth.bossLead(frequency(note[1]), t, note[2] * dt * .95);
      if (levels.heavy) synth.bossLead(frequency(note[1] - 12), t, note[2] * dt * .95, 'heavy');
    }
    if (s === 0) for (const m of ch) synth.pad(frequency(m), t, dt * 15);
    if (s % 2 === 0) synth.octaveBass(frequency(r + bossBass[s / 2]), t, dt * 1.5);
    if (s % 4 === 0) {
      synth.kick(t);
      if (levels.heavy) synth.sub(frequency(r - 12), t, dt * 3.5);
    }
    if (s === 4 || s === 12) synth.snare(t);
    if ((b === 7 || b === 15) && s >= 12) synth.tom(t, fill[s - 12]);
    if (levels.heavy && s === 0 && b % 4 === 0) synth.timp(frequency(r - 12), t);
    if (s % 2 === 0 && levels.hat) synth.hat(t, s % 4 ? .9 : .5);
    if (levels.arp) {
      if (s % 2 === 0) synth.glock(frequency(ch[arp[(s / 2) % 4]] + 24), t);
      else synth.hat16(t, .6);
    }
  }
}

function fanfare(bar: number, s: number, t: number, dt: number, synth: Synth) {
  const hit = (chord: number[], root: number, length: number) => {
    for (const m of chord) synth.brass(frequency(m), t, length * dt);
    synth.octaveBass(frequency(root), t, Math.max(1.5, length - .5) * dt);
  };
  if (bar === 0) {
    if (s === 0 || s === 3 || s === 6) {
      hit([60, 63, 67, 72], 48, 2);
      synth.kick(t);
      synth.snare(t, .6);
    }
    if (s === 12 || s === 14) {
      hit([58, 62, 65, 70], 46, 1.6);
      synth.snare(t, .6);
    }
  } else {
    if (s === 0) hit([60, 63, 68, 72], 44, 4);
    if (s === 4) hit([62, 65, 70, 74], 46, 4);
    if (s === 8) hit([59, 62, 67, 71], 43, 8);
    if (s === 0 || s === 4 || s === 8) synth.kick(t);
    if (s === 8) synth.timp(frequency(31), t, 'drum');
    if (s >= 8) synth.snare(t, .25 + (s - 8) * .1);
  }
}
