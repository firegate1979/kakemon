import { frequency as mf } from './instruments';
import { GACHA_BEAT_STEP as DT, GACHA_CHORD as D_CHORD } from './scores/gacha';
import type { CarnivalVoice, VoiceBus } from './carnivalSynth';

type CapsuleLight = 'white' | 'blue' | 'gold' | 'rainbow';

export function createEffects(voice: CarnivalVoice, bus: VoiceBus) {
  const SX = {
    T: (options: Parameters<CarnivalVoice['tone']>[1]) => voice.tone(bus, options),
    N: (options: Parameters<CarnivalVoice['noise']>[1]) => voice.noise(bus, options),
    glock(m: number, t: number, pk = .14, pan?: number, send = .3) {
      SX.T({ f: mf(m), t, d: .02, peak: pk, a: .001, rel: .18, pan, send });
      SX.T({ f: mf(m) * 2.76, t, d: .01, peak: pk * .25, a: .001, rel: .05, pan, send });
    },
    chime(m: number, t: number, pk = .1, rel = .5, pan?: number, send = .5) {
      SX.T({ f: mf(m), t, d: .01, peak: pk, a: .002, rel, fm: 3.5, fi: 1.2, fi2: 0, fit: .2, pan, send });
    },
    brass(ch: readonly number[], t: number, len: number, pk = .05, send = .25) {
      for (const m of ch) for (const det of [-9, 9]) SX.T({ type: 'sawtooth', f: mf(m), t, d: len, peak: pk, a: .02, dec: .15, sus: .7, rel: .1, det, cut: 900, cut2: 3000, cs: .06, send });
    },
    horn(m: number, t: number, len: number, pk = .09) { // トランペット風
      SX.T({ type: 'sawtooth', f: mf(m), t, d: len, peak: pk, a: .015, dec: .1, sus: .75, rel: .06, cut: 900, cut2: 3400, cs: .05, vib: 5.5, vibc: 8, send: .25 });
      SX.T({ type: 'triangle', f: mf(m - 12), t, d: len, peak: pk * .6, a: .015, dec: .1, sus: .7, rel: .06 });
    },
    boom(t: number, v = 1, low = 42) {
      SX.T({ f: 160, f2: low, fs: .14, t, d: .05, peak: 1 * v, a: .001, rel: .16 });
      SX.N({ t, ftype: 'lowpass', cut: 2500, cut2: 300, cs: .12, peak: .5 * v, dec: .08 });
    },

    /* 🎲 サイコロ（F） */
    diceRoll(t: number) {
      const gaps = [.06, .055, .05, .05, .055, .06, .07, .08, .09, .1];
      const notes = [77, 79, 81, 84, 86];
      let tt = t;
      gaps.forEach((gap, i) => {
        const m = notes[(Math.random() * notes.length) | 0], pan = i % 2 ? .35 : -.35, v = 1 - i * .05;
        SX.T({ type: 'triangle', f: mf(m), t: tt, d: .015, peak: .26 * v, a: .001, rel: .025, pan });
        SX.T({ f: mf(m) * 2.4, t: tt, d: .01, peak: .06 * v, a: .001, rel: .012, pan });
        SX.N({ t: tt, cut: 2200, peak: .1 * v, dec: .006, pan });
        tt += gap;
      });
      return .8;
    },
    diceLand(t: number, v = 1) {
      SX.T({ f: 180, f2: 60, fs: .12, t, d: .03, peak: .7, a: .001, rel: .07 });
      SX.N({ t, ftype: 'lowpass', cut: 900, peak: .3, dec: .03 });
      SX.T({ type: 'triangle', f: 520, t, d: .01, peak: .2, a: .001, rel: .04 });
      const tb = t + .04;
      if (v === 1) [77, 81, 84].forEach((m) => SX.chime(m, tb, .09, .35));
      if (v === 2) { [77, 81, 84, 89].forEach((m) => SX.chime(m, tb, .085, .45)); SX.glock(93, tb + .08, .1); }
      if (v === 3) {
        [72, 77, 81, 84, 89, 93].forEach((m, i) => SX.glock(m, tb + i * .035, .13, -.5 + i * .2));
        SX.brass([65, 69, 72, 77], tb + .2, .45, .04);
        [89, 93, 96].forEach((m) => SX.chime(m, tb + .2, .07, .7));
        SX.N({ t: tb + .2, cut: 8000, peak: .07, a: .02, dec: .25, send: .5 });
      }
      return v === 3 ? 1.6 : 1;
    },

    /* ⚡ 必殺技（C） */
    special3(t: number) {
      SX.N({ t, ftype: 'bandpass', cut: 600, cut2: 5000, cs: .58, q: 1.2, peak: .35, a: .1, hold: .48, dec: .04 });
      SX.T({ f: 300, f2: 1400, fs: .58, t, d: .58, peak: .1, a: .05, sus: 1, rel: .02 });
      return .64;
    },
    impact3(t: number) {
      const hit = t;
      SX.boom(hit, 1);
      SX.brass([48, 55, 60], hit, .18, .06);
      SX.glock(96, hit + .02, .1);
      return 1;
    },
    special5(t: number) {
      SX.T({ type: 'sawtooth', f: 220, f2: 1760, fs: .5, t, d: .55, peak: .08, a: .05, sus: 1, dec: .2, rel: .02, fm: 2, fi: 2, fi2: 6, fit: .3, vib: 14, vibc: 30, cut: 1500, cut2: 6000, cs: .5 });
      SX.N({ t, cut: 1000, cut2: 8000, cs: .5, peak: .12, a: .45, dec: .03 });
      return .64;
    },
    impact5(t: number) {
      const hit = t;
      SX.T({ f: 120, f2: 32, fs: .35, t: hit, d: .1, peak: .75, a: .001, rel: .3 });
      SX.N({ t: hit, cut: 300, peak: .4, dec: .18 });
      SX.N({ t: hit, ftype: 'lowpass', cut: 1200, peak: .5, dec: .12 });
      SX.brass([48, 55, 60, 64], hit, .35, .055);
      [84, 88, 91, 96].forEach((m, i) => SX.glock(m, hit + .08 + i * .05, .11, -.4 + i * .27));
      return 1.8;
    },
    special8(t: number) {
      [60, 64, 67, 71, 74].forEach((m) => { for (const det of [-9, 9]) SX.T({ type: 'sawtooth', f: mf(m), t, d: .64, peak: .032, a: .51, dec: .3, sus: .9, rel: .3, det, cut: 600, cut2: 3500, cs: .62, send: .4 }); });
      [72, 76, 79].forEach((m) => SX.T({ f: mf(m), t, d: .64, peak: .05, a: .48, sus: 1, rel: .25, vib: 5, vibc: 14, send: .5 }));
      SX.N({ t, cut: 6000, peak: .08, a: .58, dec: .05, send: .4 });
      SX.T({ f: 200, f2: 2000, fs: .64, t, d: .64, peak: .05, a: .3, sus: 1, rel: .03 });
      return .64;
    },
    impact8(t: number, myth = false) {
      const hit = t;
      SX.T({ f: 90, f2: 28, fs: .8, t: hit, d: .2, peak: .7, a: .002, rel: .45 });
      SX.N({ t: hit, ftype: 'lowpass', cut: 3000, cut2: 200, cs: .6, peak: .45, dec: .35 });
      SX.boom(hit, .55, 36);
      SX.T({ f: mf(36), t: hit, d: .14, peak: .4, a: .002, dec: .35, rel: .4 });
      SX.brass([36, 48, 55, 60, 64, 67], hit, .6, .045);
      [84, 86, 88, 91, 93, 96, 98, 100].forEach((m, i) => SX.chime(m, hit + .2 + i * .06, .085, .8, -.6 + i * .17, .6));
      if (myth) {
        SX.T({ f: 110, t: hit, d: .01, peak: .35, a: .003, rel: 1.2, fm: 1.41, fi: 3, fi2: .3, fit: .5, send: .5 });
        [100, 98, 96, 93, 91, 88, 86, 84].forEach((m, i) => SX.chime(m, hit + .85 + i * .055, .07, .9, .6 - i * .17, .6));
        [96, 100, 103].forEach((m) => SX.chime(m, hit + 1.35, .09, 1.1, 0, .7));
        SX.N({ t: hit + 1.35, cut: 9000, peak: .08, dec: .4, send: .6 });
      }
      return myth ? 4.2 : 3.2;
    },
    hit(t: number, i = 0) {
      SX.T({ f: 200, f2: 60, fs: .08, t, d: .02, peak: .6, a: .001, rel: .05 });
      SX.N({ t, ftype: 'bandpass', cut: 1800 + i * 250, q: 1.4, peak: .35, dec: .03, pan: i % 2 ? .3 : -.3 });
      SX.glock(84 + [0, 2, 4, 7, 9, 12, 14, 16][i % 8], t, .07);
      return .3;
    },

    /* 🌟 なかまスキル */
    allyAtk(t: number) {
      for (let i = 0; i < 4; i++) SX.N({ t: t + i * .07, ftype: 'bandpass', cut: 4000, cut2: 900, cs: .08, q: 2, peak: .45, hold: .03, dec: .03, pan: i % 2 ? .55 : -.55 });
      SX.T({ type: 'square', f: 1800, f2: 220, fs: .25, t: t + .3, d: .25, peak: .05, sus: 1, rel: .03, cut: 4000 });
      SX.boom(t + .45, .7);
      SX.brass([48, 55, 60], t + .45, .15, .05);
      return 1;
    },
    allyHeal(t: number) {
      const sc = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
      sc.forEach((m, i) => SX.T({ type: 'triangle', f: mf(m), t: t + i * .045, d: .02, peak: .13, a: .002, rel: .3, send: .45, pan: -.5 + i / 14 }));
      [60, 64, 67, 72].forEach((m) => SX.T({ f: mf(m), t, d: .9, peak: .05, a: .3, sus: 1, rel: .4, send: .5 }));
      [84, 88, 91].forEach((m, i) => SX.chime(m, t + .7 + i * .06, .08, .8));
      return 2.2;
    },
    allyDef(t: number) {
      const strike = (tt: number, m: number) => {
        const f = mf(m);
        SX.T({ f, t: tt, d: .01, peak: .1, a: .004, rel: .5, send: .55, pan: -.25 });
        SX.T({ f: f + 7, t: tt, d: .01, peak: .1, a: .004, rel: .5, send: .55, pan: .25 });
        SX.T({ f: f * 2, t: tt, d: .01, peak: .05, a: .004, rel: .3, send: .55 });
        SX.T({ f: f * 3, t: tt, d: .01, peak: .03, a: .002, rel: .18 });
        SX.T({ type: 'triangle', f: f * 2, t: tt, d: .01, peak: .07, a: .001, rel: .03 });
      };
      strike(t, 88); strike(t + .18, 95);
      SX.N({ t, ftype: 'bandpass', cut: 7000, q: 8, peak: .25, a: .02, dec: .3, send: .5 });
      [72, 79].forEach((m) => SX.T({ f: mf(m), t, d: .5, peak: .05, a: .15, sus: .6, rel: .25, vib: 6, vibc: 15, send: .5 }));
      return 2;
    },
    allySp(t: number) {
      [[67, 0, .08], [72, .1, .08], [76, .2, .08], [79, .3, .5]].forEach(([m, dt, len]) => SX.horn(m, t + dt, len));
      SX.T({ f: 400, f2: 2400, fs: .7, t, d: .7, peak: .04, a: .2, sus: 1, rel: .05 });
      SX.glock(91, t + .32, .12); SX.glock(96, t + .4, .12);
      SX.N({ t: t + .3, cut: 8000, peak: .06, a: .02, dec: .25, send: .5 });
      return 1.5;
    },

    /* 🎰 ガチャ（D） */
    handle(t: number) {
      for (let i = 0; i < 3; i++) {
        SX.N({ t: t + i * .06, ftype: 'bandpass', cut: 2500, q: 3, peak: .3, dec: .012 });
        SX.T({ type: 'square', f: 900, t: t + i * .06, d: .005, peak: .04, a: .001, rel: .01 });
      }
      SX.N({ t: t + .3, ftype: 'lowpass', cut: 700, peak: .5, dec: .06 });
      SX.T({ type: 'square', f: 110, f2: 70, fs: .08, t: t + .3, d: .02, peak: .12, a: .001, rel: .05, cut: 900 });
      [[.55, 81, .25], [.72, 74, .18], [.82, 74, .1]].forEach(([dt, m, v]) => {
        SX.T({ type: 'triangle', f: mf(m), t: t + dt, d: .01, peak: v, a: .001, rel: .06 });
        SX.T({ f: mf(m) * 2.76, t: t + dt, d: .01, peak: v * .3, a: .001, rel: .03 });
      });
      return 1.2;
    },
    knock(t: number, n = 1, light: CapsuleLight = 'white') {
      SX.T({ type: 'triangle', f: 760, f2: 600, fs: .03, t, d: .01, peak: .4, a: .001, rel: .045 });
      SX.T({ f: 240, t, d: .01, peak: .3, a: .001, rel: .05 });
      SX.N({ t, ftype: 'bandpass', cut: 1800, q: 2, peak: .22, dec: .015 });
      if (n >= 2) {
        [0, .02, .045].forEach((dt, i) => SX.N({ t: t + .015 + dt, cut: 3000, peak: .35 - i * .08, dec: .01, pan: [-.3, .3, 0][i] }));
        SX.T({ f: mf(90), t: t + .02, d: .01, peak: .09, a: .001, rel: .1 });
      }
      const ping = { white: 0, blue: 81, gold: 86, rainbow: 90 }[light];
      if (ping) SX.glock(ping, t + .02, .1);
      return .5;
    },
    goldUp(t: number, chord: readonly number[] = D_CHORD) {
      const tones = [...chord.map((m) => m + 24), chord[0] + 36].sort((a, b) => a - b);
      tones.forEach((m, i) => SX.glock(m, t + i * .04, .13, -.4 + i * .27));
      SX.brass(chord.map((m) => m + 12), t + .16, .25, .045);
      tones.slice(1).forEach((m) => SX.chime(m, t + .16, .06, .5));
      SX.N({ t: t + .16, cut: 8000, peak: .06, dec: .2, send: .5 });
      return 1.2;
    },
    blueUp(t: number, chord: readonly number[] = D_CHORD) {
      chord.forEach((m, i) => SX.glock(m + 24, t + i * .05, .1));
      return .7;
    },
    rainbowUp(t: number, kira = t + .72, chord: readonly number[] = D_CHORD) {
      const sweep = Math.max(.3, kira - t);
      SX.T({ f: mf(62), f2: mf(98), fs: sweep, t, d: sweep, peak: .07, a: .05, sus: 1, rel: .03, fm: 2, fi: 3, fi2: 1, fit: .4, vib: 9, vibc: 20 });
      SX.T({ type: 'triangle', f: mf(69), f2: mf(105), fs: sweep, t, d: sweep, peak: .05, a: .05, sus: 1, rel: .03 });
      SX.N({ t, cut: 1500, cut2: 9000, cs: sweep, peak: .14, a: sweep * .9, dec: .03 });
      const top = chord.map((m) => m + 24);
      [...top, chord[0] + 36].forEach((m) => SX.chime(m, kira, .085, 1.1, 0, .6));
      SX.N({ t: kira, cut: 8000, peak: .12, dec: .5, send: .6 });
      SX.brass(chord.map((m) => m + 12), kira, .5, .05);
      [98, 95, 93, 90, 88, 86].forEach((m, i) => SX.glock(m, kira + .08 + i * .05, .1, .6 - i * .24));
      return (kira - t) + 2;
    },
    pop(t: number) {
      SX.T({ f: 320, f2: 1100, fs: .05, t, d: .02, peak: .4, a: .001, rel: .05 });
      SX.N({ t, ftype: 'bandpass', cut: 2000, q: 1.5, peak: .3, dec: .02 });
      SX.T({ type: 'triangle', f: mf(86), t: t + .03, d: .01, peak: .12, a: .001, rel: .06 });
      return .4;
    },
    fanfare(t: number, r = 1, bgmSynced = false) {
      const I = (n: number) => t + n * DT;
      if (r === 1) {
        [74, 78, 81, 86].forEach((m, i) => { SX.glock(m, I(i), .14); SX.T({ type: 'triangle', f: mf(m - 12), t: I(i), d: .02, peak: .14, a: .002, rel: .12 }); });
        SX.brass([62, 66, 69], I(3), DT * 3, .035);
        return 1;
      }
      if (r === 2) {
        [[0, 69, 1], [1, 74, 1], [2, 78, 1], [3, 81, 5]].forEach(([s, m, l]) => SX.horn(m, I(s), DT * l * .9, .08));
        SX.brass([62, 66, 69, 74], I(3), DT * 5, .045);
        if (!bgmSynced) { SX.boom(I(0), .5); SX.boom(I(3), .6); }
        SX.N({ t: I(3), cut: 4500, peak: .14, dec: .35 });
        [93, 90, 86, 81, 78].forEach((m, i) => SX.glock(m, I(4 + i), .11, .5 - i * .25));
        return 1.6;
      }
      [[0, 74, 2], [3, 78, 2], [6, 81, 2], [8, 86, 8]].forEach(([s, m, l]) => SX.horn(m, I(s), DT * l * .92, .09));
      ([[0, [62, 66, 69], 2], [3, [62, 66, 69], 2], [6, [62, 66, 69], 2], [8, [50, 62, 66, 69, 74, 78], 8]] as const).forEach(([s, ch, l]) => SX.brass(ch, I(s), DT * l, .04));
      [0, 3, 6].forEach((s) => SX.T({ f: mf(38), t: I(s), d: .1, peak: .3, a: .002, dec: .3, rel: .25 }));
      SX.T({ f: mf(38), t: I(8), d: .14, peak: .4, a: .002, dec: .35, rel: .5 });
      if (!bgmSynced) { SX.boom(I(0), .45); SX.boom(I(8), .55); }
      SX.N({ t: I(8), cut: 4500, peak: .2, dec: .5 });
      [98, 93, 90, 86, 81, 78, 74].forEach((m, i) => SX.glock(m, I(9 + i), .12, .6 - i * .2));
      [86, 90, 93, 98].forEach((m) => SX.chime(m, I(12), .07, 1, 0, .6));
      SX.N({ t: I(12), cut: 9000, peak: .08, dec: .5, send: .6 });
      return 3.2;
    },
    pon(t: number, order = 0, light: CapsuleLight = 'white') {
      const m = [74, 76, 78, 81, 83][order % 5];
      SX.T({ f: 300, f2: 900, fs: .04, t, d: .01, peak: .3, a: .001, rel: .04 });
      SX.T({ type: 'triangle', f: mf(m), t: t + .02, d: .02, peak: .22, a: .002, rel: .12 });
      SX.glock(m + 12, t + .02, .08);
      if (light === 'gold') SX.chime(m + 24, t + .08, .07, .5);
      if (light === 'rainbow') [m + 19, m + 24, m + 31].forEach((x, i) => SX.glock(x, t + .08 + i * .04, .1));
      return .8;
    },
    newMon(t: number) {
      const I = (n: number) => t + n * DT;
      [[0, 74, 2], [2, 78, 2], [4, 79, 2], [6, 83, 2], [8, 81, 2], [10, 85, 2], [12, 86, 8]].forEach(([s, m, l]) => SX.horn(m, I(s), DT * l * .9, .08));
      ([[0, [62, 66, 69]], [4, [62, 67, 71]], [8, [61, 64, 69]], [12, [62, 66, 69, 74]]] as const).forEach(([s, ch]) => { SX.brass(ch, I(s), DT * (s === 12 ? 8 : 3.5), .035); SX.boom(I(s), .4); });
      [86, 90, 93, 98].forEach((m, i) => SX.glock(m, I(12) + .06 * i, .11));
      return 2.8;
    },

    /* 🧩 選択提案（バトル C） */
    pico(t: number, combo = 1, minor = false) {
      const sc = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
      const deg = Math.min(14, Math.max(0, combo - 1));
      const at = (d: number) => 84 + Math.floor(d / 7) * 12 + sc[d % 7];
      SX.T({ pulse: 'pulse12', f: mf(at(deg)), t, d: .045, peak: .09, a: .002, rel: .02, cut: 5000 });
      SX.T({ f: mf(at(deg + 3)), t: t + .06, d: .02, peak: .16, a: .002, rel: .14, send: .3 });
      SX.T({ pulse: 'pulse12', f: mf(at(deg + 3)), t: t + .06, d: .06, peak: .05, a: .002, rel: .05, cut: 5000 });
      if (combo >= 5) SX.glock(at(deg + 3) + 12, t + .1, .08);
      if (combo >= 10) SX.chime(at(deg) + 12, t + .1, .06, .4);
      return .5;
    },
    wakeru(t: number, n = 3, minor = false) {
      SX.N({ t, ftype: 'bandpass', cut: 5000, cut2: 1200, cs: .08, q: 3, peak: .45, hold: .03, dec: .04 });
      const notes = [84, minor ? 87 : 88, 91, 96].slice(0, n);
      notes.forEach((m, i) => SX.glock(m, t + .1, .09, -.6 + (1.2 * i) / Math.max(1, n - 1)));
      notes.forEach((_, i) => {
        const tt = t + .25 + i * .08;
        SX.T({ type: 'triangle', f: 600 - i * 60, f2: 300, fs: .06, t: tt, d: .02, peak: .3, a: .001, rel: .05, pan: -.6 + (1.2 * i) / Math.max(1, n - 1) });
        SX.N({ t: tt, ftype: 'bandpass', cut: 2000, peak: .2, dec: .02 });
      });
      return 1;
    },
    counter(t: number) {
      SX.N({ t, ftype: 'lowpass', cut: 500, peak: .45, dec: .09 });
      SX.T({ f: 150, f2: 60, fs: .1, t, d: .02, peak: .5, a: .001, rel: .08 });
      return .5;
    },
    guard(t: number) {
      SX.T({ type: 'square', f: 1800, t, d: .01, peak: .05, a: .001, rel: .05, cut: 6000 });
      SX.T({ f: 2760, t, d: .01, peak: .1, a: .001, rel: .09 });
      SX.T({ f: 4150, t, d: .01, peak: .05, a: .001, rel: .06 });
      SX.T({ f: mf(100), t: t + .01, d: .01, peak: .06, a: .002, rel: .25, send: .5 });
      SX.N({ t, cut: 5000, peak: .25, dec: .02 });
      return .8;
    },
  };
  return SX;
}
