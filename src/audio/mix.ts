import type { Track } from './score';

const levels = { mel: .9, harm: .55, bass: .8, drum: .8, hat: .45, arp: .4, heavy: .75, bell: .35, roll: .5, riser: .45, top: .35, spark: .4 };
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
  gachaStage?: number;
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
  limiter.threshold.value = -12;
  limiter.knee.value = 3;
  limiter.ratio.value = 12;
  limiter.attack.value = .003;
  limiter.release.value = .25;
  const master = ctx.createGain();
  master.gain.value = 0;
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const sample = 2 * i / (curve.length - 1) - 1;
    const magnitude = Math.abs(sample);
    curve[i] = Math.sign(sample) * (magnitude <= .8 ? magnitude : .8 + .2 * Math.tanh((magnitude - .8) / .2));
  }
  // Preserve quiet detail and bound the final peak even before the compressor catches a transient.
  clip.curve = curve;
  limiter.connect(clip);
  clip.connect(master);
  master.connect(ctx.destination);

  const length = Math.floor(ctx.sampleRate * 1.8);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  const music = ctx.createGain();
  music.gain.value = 0;
  music.connect(limiter);
  return { limiter, master, impulse, music };
}

export function createTrackMix(ctx: AudioContext, output: ReturnType<typeof createOutput>) {
  const fade = ctx.createGain();
  fade.gain.value = 0;
  fade.connect(output.music);

  const reverb = ctx.createConvolver();
  reverb.buffer = output.impulse;
  const wet = ctx.createGain();
  wet.gain.value = .22;
  reverb.connect(wet);
  wet.connect(fade);

  const bus = {} as Record<Layer, GainNode>;
  for (const layer of layers) {
    const gain = ctx.createGain();
    const send = ctx.createGain();
    send.gain.value = layer === 'drum' || layer === 'hat' || layer === 'roll' ? .05 : .35;
    gain.connect(fade);
    gain.connect(send);
    send.connect(reverb);
    bus[layer] = gain;
  }
  return { fade, bus };
}

export function mixLevels(track: Track, mood: Mood) {
  const home = track === 'home';
  const gacha = track === 'gacha';
  const stage = mood.gachaStage ?? 0;
  const combo = mood.combo ?? 0;
  return {
    mel: 1,
    harm: 1,
    bass: 1,
    drum: home ? .6 : 1,
    hat: gacha ? 1 : home ? .5 : combo >= 3 ? 1 : 0,
    arp: gacha ? Number(stage >= 1) : home ? (mood.sparkle ? .7 : 0) : (combo >= 5 || mood.fever) ? 1 : 0,
    bell: Number(gacha),
    roll: Number(gacha && stage >= 1),
    riser: Number(gacha && stage >= 2),
    top: Number(gacha && stage >= 3),
    spark: Number(gacha && stage >= 4),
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
  return values;
}
