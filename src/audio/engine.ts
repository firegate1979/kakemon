import { createSynth } from './instruments';
import { applyMood, createOutput, createTrackMix, ramp, type Mood } from './mix';
import { scheduleStep, scores, type Track } from './score';

const LOOKAHEAD = .12;
const TICK_MS = 25;
const MUTE_FADE_MS = 150;
const CROSSFADE = .35;

interface Playback {
  track: Track;
  mix: ReturnType<typeof createTrackMix>;
  synth: ReturnType<ReturnType<typeof createSynth>>;
  levels: ReturnType<typeof applyMood>;
  step: number;
  time: number;
}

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

  setEnabled(enabled: boolean) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    configureAudioSession(enabled ? 'playback' : 'ambient');
    if (enabled) this.resume();
    else this.pause();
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
    if (this.active && this.ctx?.state === 'running') this.switchTrack();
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
    }
  }

  private resume(fromTap = false) {
    const ctx = this.ctx;
    if (!ctx || !this.active || ctx.state === 'closed') return;
    if (this.fadeTimer !== undefined) {
      clearTimeout(this.fadeTimer);
      this.fadeTimer = undefined;
    }
    if (this.pendingSuspend && !fromTap) return;
    if (ctx.state === 'running' && !this.pendingSuspend) this.start();
    else void ctx.resume().then(() => {
      if (ctx.state === 'running' && this.active && !this.pendingSuspend) this.start();
    }).catch(() => {
      if (ctx.state !== 'running' && this.active) this.needsTap = true;
    });
  }

  private start() {
    const needsTrack = !this.current || this.current.track !== this.track;
    if (needsTrack) this.switchTrack();
    if (this.interval !== undefined) return;
    if (!needsTrack && this.current && this.ctx) {
      this.current.levels = applyMood(this.ctx, this.current.mix, this.track, this.mood);
    }
    this.restoreVolume();
    this.tick();
    this.interval = setInterval(() => this.tick(), TICK_MS);
  }

  private restoreVolume() {
    if (this.output && this.ctx) ramp(this.output.master.gain, this.volume ** 1.5 * .9, this.ctx.currentTime, .12);
  }

  private stopClock() {
    if (this.interval !== undefined) clearInterval(this.interval);
    this.interval = undefined;
  }

  private pause() {
    const ctx = this.ctx;
    const output = this.output;
    this.stopClock();
    if (!ctx || !output || this.fadeTimer !== undefined || this.pendingSuspend) return;
    if (ctx.state === 'running') {
      ramp(output.master.gain, 0, ctx.currentTime, MUTE_FADE_MS / 1000);
      this.fadeTimer = setTimeout(() => {
        this.fadeTimer = undefined;
        this.suspend(ctx, output);
      }, MUTE_FADE_MS);
    } else this.suspend(ctx, output);
  }

  private suspend(ctx: AudioContext, output: ReturnType<typeof createOutput>) {
    if (this.active) return;
    output.master.gain.cancelScheduledValues(ctx.currentTime);
    output.master.gain.setValueAtTime(0, ctx.currentTime);
    this.clearTracks();
    if (ctx.state === 'closed') return;
    this.pendingSuspend = ctx.suspend().catch(() => {}).finally(() => {
      this.pendingSuspend = undefined;
      if (this.active) this.resume();
    });
  }

  private dispose(playback: Playback) {
    playback.mix.fade.disconnect();
    playback.synth.stop();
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
    if (!ctx || !this.output || !this.createVoices) return;
    const now = ctx.currentTime;
    if (this.current) {
      ramp(this.current.mix.fade.gain, 0, now, CROSSFADE);
      this.retiring.set(this.current, now + CROSSFADE);
    }
    const mix = createTrackMix(ctx, this.output);
    this.current = {
      track: this.track, mix, synth: this.createVoices(mix.bus),
      levels: applyMood(ctx, mix, this.track, this.mood, true),
      step: this.resumeStep, time: now + .025,
    };
    // Keep the first brass hit audible when turning sound on from silence.
    ramp(mix.fade.gain, 1, now, this.retiring.size ? CROSSFADE : .04);
  }

  private tick() {
    const p = this.current;
    const ctx = this.ctx;
    if (!this.active || !p || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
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
      scheduleStep(p.track, p.step++, p.time + offset, dt, p.synth, p.levels);
      p.time += dt;
    }
  }
}
