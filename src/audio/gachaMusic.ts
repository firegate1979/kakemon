import { frequency as mf } from './instruments';
import { gacha, GACHA_BEAT_STEP as DT } from './scores/gacha';
import type { CarnivalVoice, VoiceBus } from './carnivalSynth';

const BAR = DT * 16;
export type GachaLayer = 'mel' | 'harm' | 'bass' | 'drum' | 'hat' | 'bell' | 'arp' | 'roll' | 'riser' | 'top' | 'spark';

export function createGachaInstruments(voice: CarnivalVoice, layers: Record<GachaLayer, GainNode>) {
  const L = {} as Record<GachaLayer, VoiceBus>;
  for (const name of Object.keys(layers) as GachaLayer[]) L[name] = { in: layers[name] };
  return {
    layers: L,
    lead(f: number, t: number, len: number) {
      voice.tone(L.mel, { pulse: 'pulse25', f, t, d: len, peak: .12, a: .008, dec: .12, sus: .7, rel: .05, vib: 5.5, vibc: 9, cut: 3600 });
      voice.tone(L.mel, { type: 'sawtooth', f, t, d: len, peak: .03, a: .01, dec: .12, sus: .7, rel: .05, det: 7, cut: 2400 });
    },
    bell(bus: VoiceBus, f: number, t: number, pk = .13, pan?: number) {
      voice.tone(bus, { f, t, d: .02, peak: pk, a: .001, rel: .12, pan });
      voice.tone(bus, { f: f * 3, t, d: .01, peak: pk * .2, a: .001, rel: .03, pan });
    },
    stab(ch: readonly number[], t: number, len: number, v = 1) {
      for (const m of ch) for (const det of [-8, 8]) voice.tone(L.harm, { type: 'sawtooth', f: mf(m), t, d: len, peak: .042 * v, a: .006, dec: .08, sus: .55, rel: .05, det, cut: 2300 });
    },
    bass(f: number, t: number, len: number) {
      voice.tone(L.bass, { pulse: 'pulse12', f, t, d: len, peak: .16, a: .004, dec: .08, sus: .6, rel: .03, cut: 1400 });
      voice.tone(L.bass, { type: 'triangle', f, t, d: len, peak: .2, a: .004, dec: .1, sus: .6, rel: .03 });
    },
    kick(t: number, v = 1, bus = L.drum) { voice.tone(bus, { f: 160, f2: 48, fs: .09, t, d: .09, peak: .8 * v, a: .001, dec: .08, rel: .06 }); },
    clap(t: number, v = 1, bus = L.drum) {
      for (let i = 0; i < 3; i++) voice.noise(bus, { t: t + i * .011, ftype: 'bandpass', cut: 1500, q: .9, peak: .26 * v, dec: i === 2 ? .07 : .008 });
    },
    hat(t: number, v: number) { voice.noise(L.hat, { t, cut: 7500, peak: .13 * v, dec: .018 }); },
    ohat(t: number, v: number) { voice.noise(L.hat, { t, cut: 6500, peak: .08 * v, dec: .07 }); },
    snr(t: number, v: number) { voice.noise(L.roll, { t, cut: 1300, peak: .3 * v, dec: .045 }); voice.tone(L.roll, { type: 'triangle', f: 190, t, d: .02, peak: .16 * v, a: .001, rel: .03 }); },
    tom(t: number, hz: number) { voice.tone(L.drum, { f: hz, f2: hz * .6, fs: .12, t, d: .15, peak: .45, a: .001, dec: .12, rel: .07 }); },
    crash(t: number, v = 1, bus = L.drum) { voice.noise(bus, { t, cut: 4500, peak: .16 * v, dec: .35 }); },
    riser(ch: readonly number[], t: number, len: number) {
      for (const m of ch) for (const det of [-7, 7]) voice.tone(L.riser, { type: 'sawtooth', f: mf(m + 12), t, d: len, peak: .026, a: len * .9, dec: .3, sus: 1, rel: .06, det, cut: 600, cut2: 4500, cs: len });
    },
  };
}

/* ================= 譜面（scores/types.ts の Score 形式） ================= */
const BASS_PAT: Partial<Record<number, number>> = { 0: 0, 3: 12, 6: 0, 8: 7, 11: 12, 12: 0, 14: 7 };
const ARP = [0, 1, 2, 1];
const SPARK = [86, 88, 90, 93, 95, 98];

export function scheduleGachaStep(I: ReturnType<typeof createGachaInstruments>, step: number, t: number, stage: number) {
  const L = I.layers;
  const s = step % 16;
  const arp = stage > 0;
  const top = stage >= 3;
  const riser = stage >= 2;
  const spark = stage >= 4;
  if (step < 16) { // イントロ「ジャ・ジャ・ジャーン」（開封ファンファーレもここに同期ジャンプ）
    const hit = [62, 66, 69, 74];
    if (s === 0 || s === 3 || s === 6) { I.stab(hit, t, DT * 2, 1.2); I.bass(mf(38), t, DT * 1.6); I.kick(t); I.clap(t, .6); }
    if (s === 8) { I.stab(hit, t, DT * 6, 1.2); I.bass(mf(38), t, DT * 6); I.kick(t); }
    if (s === 0) {
      I.crash(t, .8);
      if (riser) I.riser(hit, t, BAR);
    }
    if (stage >= 2 || (stage === 1 && s % 2 === 0)) I.snr(t, .15 + .35 * s / 15);
    if (top && s % 2 === 0) I.bell(L.top, mf(hit[ARP[s % 4]] + 36), t, .07);
    if (s >= 8) I.bell(L.bell, mf([74, 76, 78, 81, 83, 86, 88, 90][s - 8]), t, .16);
    if (s >= 12) I.clap(t, .25 + (s - 12) * .12);
    if (arp) I.bell(L.arp, mf(hit[ARP[s % 4]] + 24), t, .1);
    if (spark && s % 2 === 0) I.bell(L.spark, mf(SPARK[(Math.random() * SPARK.length) | 0]), t, .09, Math.random() * 1.2 - .6);
    return;
  }
  const b = (Math.floor(step / 16) - gacha.introBars) % gacha.bars.length;
  const [root, chord, mel, split] = gacha.bars[b];
  const [r, c] = s >= 8 && split ? split : [root, chord];
  const n = mel.find((x) => x[0] === s);
  if (n) { I.lead(mf(n[1]), t, n[2] * DT * .9); if (top) I.bell(L.top, mf(n[1] + 12), t, .1); }
  if (s === 2 || s === 6 || s === 10 || s === 14) I.stab(c, t, DT * 1.1, .8);
  if (s === 0 && b % 4 === 3) I.stab(c, t, DT * 3, 1);
  const bassOffset = BASS_PAT[s];
  if (bassOffset !== undefined) I.bass(mf(r + bassOffset), t, DT * 1.4);
  if (s === 0 || s === 8 || (s === 14 && b % 2 === 1)) I.kick(t);
  if (s === 4 || s === 12) I.clap(t);
  if (b % 8 === 7 && s >= 12) I.tom(t, [200, 170, 140, 110][s - 12]);
  if (s % 2 === 0) I.hat(t, s % 4 ? 1 : .6);
  if (s % 4 === 2) I.ohat(t, 1);
  if (s === 0) I.bell(L.bell, mf(c[2] + 24), t, .11);
  if (s === 10) I.bell(L.bell, mf(c[1] + 24), t, .08);
  if (arp) I.bell(L.arp, mf(c[ARP[s % 4]] + 24), t, .1);
  if (stage === 1 && s % 2 === 0) I.snr(t, .15 + .35 * s / 15);
  if (stage >= 2) I.snr(t, .12 + .4 * s / 15);
  if (stage >= 3) I.snr(t + DT / 2, .15 + .3 * s / 15);
  if (riser && s === 0) { I.riser(c, t, BAR); I.crash(t, .5); }
  if (spark && s % 2 === 0) I.bell(L.spark, mf(SPARK[(Math.random() * SPARK.length) | 0]), t, .09, Math.random() * 1.2 - .6);
}

/* ================= 効果音 SE ================= */
