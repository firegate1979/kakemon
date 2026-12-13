import { createSynth } from './instruments';
import { applyMood, createOutput, createTrackMix, ramp, type Mood } from './mix';
import { createCarnivalSynth } from './carnivalSynth';
import { createEffects } from './sfxRecipes';
import { createGachaInstruments, scheduleGachaStep } from './gachaMusic';
import { GACHA_BEAT_STEP, GACHA_CHORD } from './scores/gacha';
import { scheduleStep, scores, type Track } from './score';

const LOOKAHEAD = .12;
const TICK_MS = 25;
const MUTE_FADE = .03;
const MUTE_SUSPEND_MS = 60;
const CROSSFADE = .18;

interface Playback {
  track: Track;
  mix: ReturnType<typeof createTrackMix>;
  stop: () => void;
  schedule: (step: number, time: number, levels: Playback['levels']) => void;
  levels: ReturnType<typeof applyMood>;
  step: number;
  time: number;
}

type Effects = ReturnType<typeof createEffects>;
type Cancel = () => void;

interface EffectTiming {
  grid: (lead: number) => number;
  chord: (time: number) => readonly number[];
  fanfare: () => { time: number; synced: boolean };
}

type Effect = (effects: Effects, time: number, timing: EffectTiming) => number;

type AudioWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
type AmbientNavigator = Navigator & { audioSession?: { type: string } };

function configureAudioSession(type: 'playback' | 'ambient') {
  const device = navigator as AmbientNavigator;
  try {
    if (device.audioSession) {
      device.audioSession.type = type;
    }
  } catch {
    // Web Audio API follows the iOS silent switch by default when audioSession is unavailable.
  }
}

export class BgmEngine {
  private ctx?: AudioContext;
  private output?: ReturnType<typeof createOutput>;
  private createVoices?: ReturnType<typeof createSynth>;
  private createCarnival?: ReturnType<typeof createCarnivalSynth>;
  private effectBus?: { input: GainNode; reverb: ConvolverNode; wet: GainNode };
  private effects = new Map<Cancel, ReturnType<ReturnType<typeof createCarnivalSynth>>>();
  private musicEnabled = true;
  private effectsEnabled = true;
  private effectGeneration = 0;
  private enabled = false;
  private hidden = false;
  private needsTap = false;
  private volume = .6;
  private track: Track = 'home';
  private mood: Mood = {};
  private current?: Playback;
  private retiring = new Map<Playback, number>();
  private resumeStep = 0;
  private interval?: ReturnType<typeof setInterval>;
  private fadeTimer?: ReturnType<typeof setTimeout>;
  private pendingSuspend?: Promise<void>;
  private pendingResume?: Promise<void>;

  setEnabled(enabled: boolean) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    configureAudioSession(enabled ? 'playback' : 'ambient');
    if (enabled) this.resume();
    else this.pause();
  }

  setMusicEnabled(enabled: boolean) {
    if (enabled === this.musicEnabled) return;
    this.musicEnabled = enabled;
    if (!enabled) this.clearTracks();
    if (this.ctx?.state === 'running' && this.active) this.start();
  }

  setEffectsEnabled(enabled: boolean) {
    if (enabled === this.effectsEnabled) return;
    this.effectsEnabled = enabled;
    if (!enabled) this.clearEffects();
  }

  playEffect(effect: Effect): Cancel {
    const ctx = this.ctx;
    if (!this.active || !this.effectsEnabled || !ctx || ctx.state === 'closed') return () => {};
    const generation = this.effectGeneration;
    let cancelled = false;
    let stop: Cancel | undefined;
    const schedule = () => {
      if (cancelled || !this.active || !this.effectsEnabled || generation !== this.effectGeneration ||
          ctx.state !== 'running' || this.pendingSuspend || !this.output || !this.createCarnival) return;
      this.pruneEffects();
      let sourceCount = 0;
      for (const voice of this.effects.values()) sourceCount += voice.sourceCount;
      if (sourceCount >= 1200) return;
      if (!this.effectBus) {
        const input = ctx.createGain();
        input.gain.value = .8 ** 1.2;
        input.connect(this.output.limiter);
        const reverb = ctx.createConvolver();
        reverb.buffer = this.output.impulse;
        const wet = ctx.createGain();
        wet.gain.value = .3;
        reverb.connect(wet);
        wet.connect(input);
        this.effectBus = { input, reverb, wet };
      }
      const voice = this.createCarnival();
      stop = voice.stop;
      const time = ctx.currentTime + .01;
      effect(createEffects(voice, { in: this.effectBus.input, rev: this.effectBus.reverb }), time, {
        grid: (lead) => this.gachaGrid(time + lead),
        chord: (at) => this.gachaChord(at),
        fanfare: () => this.gachaFanfare(time),
      });
      if (voice.sourceCount) this.effects.set(stop, voice);
    };
    if (ctx.state === 'running' && !this.pendingSuspend) schedule();
    else if (this.pendingResume) void this.pendingResume.then(schedule);
    return () => {
      cancelled = true;
      if (stop) {
        stop();
        this.effects.delete(stop);
      }
    };
  }

  private pruneEffects() {
    for (const [stop, voice] of this.effects) {
      if (voice.sourceCount === 0) this.effects.delete(stop);
    }
  }

  private clearEffects() {
    this.effectGeneration++;
    for (const stop of this.effects.keys()) stop();
    this.effects.clear();
    this.effectBus?.reverb.disconnect();
    this.effectBus?.wet.disconnect();
    this.effectBus?.input.disconnect();
    this.effectBus = undefined;
  }

  private get gachaPlayback() {
    return this.musicEnabled && this.current?.track === 'gacha' ? this.current : undefined;
  }

  private gachaGrid(earliest: number) {
    const p = this.gachaPlayback;
    if (!p) return earliest;
    const time = p.time + Math.ceil((earliest - p.time) / GACHA_BEAT_STEP) * GACHA_BEAT_STEP;
    return Math.max(earliest, time);
  }

  private gachaChord(time: number) {
    const p = this.gachaPlayback;
    if (!p) return GACHA_CHORD;
    const step = p.step + Math.round((time - p.time) / GACHA_BEAT_STEP);
    const score = scores.gacha;
    const bar = Math.floor(step / 16) - score.introBars;
    if (bar < 0) return GACHA_CHORD;
    const [, chord, , split] = score.bars[bar % score.bars.length];
    return step % 16 >= 8 && split ? split[1] : chord;
  }

  private gachaFanfare(time: number) {
    const p = this.gachaPlayback;
    if (!p) return { time, synced: false };
    // Restart on the next unscheduled sixteenth, so already queued notes keep
    // their original timing and the fanfare starts with the D-major intro.
    p.step = 0;
    p.time = Math.max(p.time, time);
    return { time: p.time, synced: true };
  }

  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.active) this.restoreVolume();
  }

  setHidden(hidden: boolean) {
    if (this.hidden === hidden) return;
    this.hidden = hidden;
    if (hidden) this.pause();
    else this.resume();
  }

  unlock() {
    if (!this.enabled || this.hidden) return;
    if (!this.ctx || this.ctx.state === 'closed') {
      if (this.ctx?.state === 'closed') {
        this.stopClock();
        this.clearTracks();
        this.clearEffects();
        this.ctx = undefined;
      }
      const browser = window as AudioWindow;
      const Context = browser.AudioContext ?? browser.webkitAudioContext;
      if (!Context) return;
      configureAudioSession('playback');
      try {
        const ctx = new Context({ latencyHint: 'interactive' });
        this.output = createOutput(ctx);
        this.createVoices = createSynth(ctx);
        this.createCarnival = createCarnivalSynth(ctx);
        this.ctx = ctx;
        ctx.onstatechange = () => this.onStateChange(ctx);
      } catch {
        // Keep play available when audio initialization is unavailable.
        return;
      }
    }
    if (this.interval !== undefined && this.ctx.state === 'running') return;
    this.needsTap = false;
    this.resume(true);
  }

  play(track: Track) {
    if (track === this.track) return;
    this.track = track;
    this.mood = {};
    this.resumeStep = 0;
    if (this.active && this.musicEnabled && this.ctx?.state === 'running') {
      this.switchTrack();
      this.tick();
    }
  }

  setMood(mood: Mood) {
    this.mood = mood;
    if (this.active && this.ctx && this.current) {
      this.current.levels = applyMood(this.ctx, this.current.mix, this.track, mood);
    }
  }

  private get active() {
    return this.enabled && !this.hidden && !this.needsTap;
  }

  private onStateChange(ctx: AudioContext) {
    if ((ctx.state as string) === 'interrupted') this.needsTap = true;
    if (ctx.state === 'running' && this.active && !this.pendingSuspend) this.start();
    else if (ctx.state !== 'running') {
      this.stopClock();
      this.clearTracks();
      this.clearEffects();
    }
  }

  private resume(fromTap = false) {
    const ctx = this.ctx;
    if (!ctx || !this.active || ctx.state === 'closed') return;
    if (this.fadeTimer !== undefined) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = undefined;
      this.clearEffects();
    }
    if (this.pendingSuspend && !fromTap) return;
    if (ctx.state === 'running' && !this.pendingSuspend) this.start();
    else if (!this.pendingResume) {
      this.pendingResume = ctx.resume().then(() => {
        if (ctx.state === 'running' && this.active && !this.pendingSuspend) this.start();
      }).catch(() => {
        if (ctx.state !== 'running' && this.active) this.needsTap = true;
      }).finally(() => { this.pendingResume = undefined; });
    }
  }

  private start() {
    const needsTrack = this.musicEnabled && (!this.current || this.current.track !== this.track);
    if (needsTrack) this.switchTrack();
    this.restoreVolume();
    if (this.interval !== undefined) return;
    if (!needsTrack && this.current && this.ctx) {
      this.current.levels = applyMood(this.ctx, this.current.mix, this.track, this.mood);
    }
    this.tick();
    this.interval = setInterval(() => this.tick(), TICK_MS);
  }

  private restoreVolume() {
    if (!this.output || !this.ctx) return;
    const now = this.ctx.currentTime;
    ramp(this.output.master.gain, 1, now, .03);
    ramp(this.output.music.gain, this.volume ** 1.5 * .9, now, .08);
  }

  private stopClock() {
    if (this.interval !== undefined) clearInterval(this.interval);
    this.interval = undefined;
  }

  private pause() {
    const ctx = this.ctx;
    const output = this.output;
    this.stopClock();
    this.effectGeneration++;
    if (!ctx || !output || this.fadeTimer !== undefined || this.pendingSuspend) return;
    if (ctx.state === 'running') {
      ramp(output.master.gain, 0, ctx.currentTime, MUTE_FADE);
      this.fadeTimer = setTimeout(() => {
        this.fadeTimer = undefined;
        this.suspend(ctx, output);
      }, MUTE_SUSPEND_MS);
    } else this.suspend(ctx, output);
  }

  private suspend(ctx: AudioContext, output: ReturnType<typeof createOutput>) {
    if (this.active) return;
    output.master.gain.cancelScheduledValues(ctx.currentTime);
    output.master.gain.setValueAtTime(0, ctx.currentTime);
    this.clearTracks();
    this.clearEffects();
    if (ctx.state === 'closed') return;
    this.pendingSuspend = ctx.suspend().catch(() => {}).finally(() => {
      this.pendingSuspend = undefined;
      if (this.active) this.resume();
    });
  }

  private dispose(playback: Playback) {
    playback.mix.fade.disconnect();
    playback.stop();
  }

  private clearTracks() {
    if (this.current) {
      const { track, step, time } = this.current;
      if (track === this.track && this.ctx) {
        const scheduledAhead = Math.max(0, Math.floor((time - this.ctx.currentTime) / (15 / scores[track].bpm)));
        this.resumeStep = Math.max(0, step - scheduledAhead);
      }
      this.dispose(this.current);
      this.current = undefined;
    }
    for (const playback of this.retiring.keys()) this.dispose(playback);
    this.retiring.clear();
  }

  private switchTrack() {
    const ctx = this.ctx;
    if (!ctx || !this.output || !this.createVoices || !this.createCarnival) return;
    const now = ctx.currentTime;
    if (this.current) {
      ramp(this.current.mix.fade.gain, 0, now, CROSSFADE);
      this.retiring.set(this.current, now + CROSSFADE);
    }
    const mix = createTrackMix(ctx, this.output);
    const track = this.track;
    const playback: Playback = {
      track, mix,
      ...this.arrangement(track, mix, this.createVoices, this.createCarnival),
      levels: applyMood(ctx, mix, track, this.mood, true),
      step: this.resumeStep, time: now + .025,
    };
    this.current = playback;
    // Keep the first brass hit audible when turning sound on from silence.
    ramp(mix.fade.gain, 1, now, this.retiring.size ? CROSSFADE : .04);
  }

  private arrangement(
    track: Track,
    mix: ReturnType<typeof createTrackMix>,
    createVoices: ReturnType<typeof createSynth>,
    createCarnival: ReturnType<typeof createCarnivalSynth>,
  ): Pick<Playback, 'stop' | 'schedule'> {
    if (track === 'gacha') {
      const voice = createCarnival();
      const instruments = createGachaInstruments(voice, mix.bus);
      return {
        stop: voice.stop,
        schedule: (step, time) => scheduleGachaStep(instruments, step, time, this.mood.gachaStage ?? 0),
      };
    }
    const synth = createVoices(mix.bus);
    const dt = 15 / scores[track].bpm;
    return {
      stop: synth.stop,
      schedule: (step, time, levels) => scheduleStep(track, step, time, dt, synth, levels),
    };
  }

  private tick() {
    const p = this.current;
    const ctx = this.ctx;
    if (!this.active || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    this.pruneEffects();
    if (!p) return;
    for (const [playback, end] of this.retiring) {
      if (end <= now) {
        this.dispose(playback);
        this.retiring.delete(playback);
      }
    }
    const { bpm, swing } = scores[p.track];
    const dt = 15 / bpm;
    const missed = Math.max(0, Math.ceil((now - p.time) / dt));
    p.step += missed;
    p.time += missed * dt;
    while (p.time < now + LOOKAHEAD) {
      const offset = p.step % 4 === 2 ? swing * dt : 0;
      p.schedule(p.step++, p.time + offset, p.levels);
      p.time += dt;
    }
  }
}
