import type { Track } from './score';

const levels = { mel: .9, harm: .55, bass: .8, drum: .8, hat: .45, arp: .4, heavy: .75 };
export type Layer = keyof typeof levels;
const layers = Object.keys(levels) as Layer[];

export interface Mood {
  combo?: number;
  fever?: boolean;
  hint?: boolean;
  thinking?: boolean;
  heavy?: boolean;
  sparkle?: boolean;
  rest?: boolean;
}

export function ramp(param: AudioParam, value: number, now: number, seconds: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
  else {
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.linearRampToValueAtTime(value, now + seconds);
}

export function createOutput(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 12;
  limiter.attack.value = .003;
  limiter.release.value = .25;
  const master = ctx.createGain();
  master.gain.value = 0;
  limiter.connect(master);
  master.connect(ctx.destination);

  const length = Math.floor(ctx.sampleRate * 1.8);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return { limiter, master, impulse };
}

export function createTrackMix(ctx: AudioContext, output: ReturnType<typeof createOutput>) {
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.Q.value = .6;
  const fade = ctx.createGain();
  fade.gain.value = 0;
  lowpass.connect(fade);
  fade.connect(output.limiter);

  const reverb = ctx.createConvolver();
  reverb.buffer = output.impulse;
  const wet = ctx.createGain();
  wet.gain.value = .22;
  reverb.connect(wet);
  wet.connect(lowpass);

  const bus = {} as Record<Layer, GainNode>;
  for (const layer of layers) {
    const gain = ctx.createGain();
    const send = ctx.createGain();
    send.gain.value = layer === 'drum' || layer === 'hat' ? .05 : .35;
    gain.connect(lowpass);
    gain.connect(send);
    send.connect(reverb);
    bus[layer] = gain;
  }
  return { fade, lowpass, bus };
}

export function mixLevels(track: Track, mood: Mood) {
  const home = track === 'home';
  const quiet = mood.hint || mood.thinking || mood.rest;
  const combo = mood.combo ?? 0;
  return {
    mel: mood.hint ? .6 : mood.rest ? .7 : 1,
    harm: mood.hint ? .8 : 1,
    bass: 1,
    drum: (home ? .6 : 1) * (mood.hint || mood.rest ? .5 : 1),
    hat: quiet ? 0 : home ? .5 : combo >= 3 ? 1 : 0,
    arp: quiet ? 0 : home ? (mood.sparkle ? .7 : 0) : (combo >= 5 || mood.fever) ? 1 : 0,
    heavy: track === 'boss' && mood.heavy ? 1 : 0,
  };
}

export function applyMood(ctx: AudioContext, mix: ReturnType<typeof createTrackMix>, track: Track, mood: Mood, immediate = false) {
  const values = mixLevels(track, mood);
  const now = ctx.currentTime;
  const set = (param: AudioParam, value: number) => {
    if (immediate) param.setValueAtTime(value, now);
    else ramp(param, value, now, .25);
  };
  for (const layer of layers) set(mix.bus[layer].gain, values[layer] * levels[layer]);
  set(mix.lowpass.frequency, mood.hint ? 1100 : mood.rest ? 2600 : 18000);
  return values;
}
