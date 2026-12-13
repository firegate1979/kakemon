import type { Layer } from './mix';

interface Voice {
  type?: OscillatorType;
  periodic?: PeriodicWave;
  peak: number;
  attack: number;
  decay: number;
  sustain?: number;
  release: number;
  detune?: number;
  cutoff?: number;
  vibrato?: boolean;
  fm?: boolean;
  pitchEnd?: number;
}

export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function createPulse(ctx: AudioContext, duty: number) {
  const harmonics = new Float32Array(48);
  for (let k = 1; k < harmonics.length; k++) harmonics[k] = 2 * Math.sin(Math.PI * k * duty) / (Math.PI * k);
  return ctx.createPeriodicWave(harmonics, new Float32Array(harmonics.length));
}

export function createSynth(ctx: AudioContext) {
  const pulse25 = createPulse(ctx, .25);
  const pulse12 = createPulse(ctx, .125);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const noiseData = noise.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

  return (bus: Record<Layer, GainNode>) => {
    const playing = new Set<AudioScheduledSourceNode>();

    function start(source: AudioScheduledSourceNode, time: number, end: number, nodes: AudioNode[]) {
      playing.add(source);
      source.onended = () => {
        playing.delete(source);
        source.disconnect();
        for (const node of nodes) node.disconnect();
      };
      source.start(time);
      source.stop(end);
    }

    function voice(layer: Layer, hz: number, time: number, duration: number, recipe: Voice) {
      const osc = ctx.createOscillator();
      if (recipe.periodic) osc.setPeriodicWave(recipe.periodic);
      else osc.type = recipe.type ?? 'sine';
      osc.detune.value = recipe.detune ?? 0;
      osc.frequency.setValueAtTime(hz, time);
      if (recipe.pitchEnd) osc.frequency.exponentialRampToValueAtTime(recipe.pitchEnd, time + .12);

      const envelope = ctx.createGain();
      const peakTime = time + recipe.attack;
      const releaseTime = Math.max(peakTime + .001, time + duration);
      const end = releaseTime + recipe.release * 6;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(recipe.peak, peakTime);
      envelope.gain.setTargetAtTime(recipe.peak * (recipe.sustain ?? 0), peakTime, recipe.decay);
      envelope.gain.setTargetAtTime(0, releaseTime, recipe.release);
      envelope.connect(bus[layer]);

      const nodes: AudioNode[] = [envelope];
      if (recipe.cutoff) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = recipe.cutoff;
        osc.connect(filter);
        filter.connect(envelope);
        nodes.push(filter);
      } else osc.connect(envelope);

      if (recipe.vibrato || recipe.fm) {
        const mod = ctx.createOscillator();
        const depth = ctx.createGain();
        mod.frequency.value = recipe.fm ? hz : 5.5;
        if (recipe.fm) {
          depth.gain.setValueAtTime(hz * 1.4, time);
          depth.gain.setTargetAtTime(hz * .12, time, .12);
        } else depth.gain.value = 9;
        mod.connect(depth);
        depth.connect(recipe.fm ? osc.frequency : osc.detune);
        start(mod, time, end, [depth]);
      }
      start(osc, time, end, nodes);
    }

    function noiseHit(layer: Layer, time: number, peak: number, cutoff: number, decay: number) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = cutoff;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(peak, time);
      envelope.gain.setTargetAtTime(0, time + .002, decay);
      source.connect(filter);
      filter.connect(envelope);
      envelope.connect(bus[layer]);
      start(source, time, time + decay * 8, [filter, envelope]);
    }

    return {
      stop() {
        for (const source of playing) source.stop(ctx.currentTime);
        playing.clear();
      },
      marimba(hz: number, t: number, len: number) {
        voice('mel', hz, t, len, { peak: .38, attack: .002, decay: .16, release: .1 });
        voice('mel', hz * 4, t, .05, { peak: .07, attack: .001, decay: .025, release: .02 });
      },
      epiano(hz: number, t: number, len: number) {
        voice('harm', hz, t, len, { peak: .09, attack: .006, decay: .35, sustain: .33, release: .15, fm: true });
      },
      pizz(hz: number, t: number, len: number, v = 1) {
        voice('bass', hz, t, len, { type: 'triangle', peak: .5 * v, attack: .003, decay: .1, release: .05, cutoff: 1400 });
        voice('bass', hz * 2, t, len, { peak: .12 * v, attack: .003, decay: .07, release: .04 });
      },
      lead(hz: number, t: number, len: number) {
        voice('mel', hz, t, len, { periodic: pulse25, peak: .13, attack: .01, decay: .12, sustain: .7, release: .06, vibrato: true, cutoff: 3400 });
      },
      octaveBass(hz: number, t: number, len: number) {
        voice('bass', hz, t, len, { periodic: pulse12, peak: .17, attack: .004, decay: .08, sustain: .6, release: .03, cutoff: 1500 });
        voice('bass', hz, t, len, { type: 'triangle', peak: .2, attack: .004, decay: .1, sustain: .6, release: .03 });
      },
      stab(hz: number, t: number, len: number) {
        voice('harm', hz, t, len, { type: 'sawtooth', peak: .045, attack: .006, decay: .08, sustain: .5, release: .06, cutoff: 1700 });
      },
      pad(hz: number, t: number, len: number) {
        for (const detune of [-7, 7]) voice('harm', hz, t, len, {
          type: 'sawtooth', peak: .035, attack: .08, decay: .4, sustain: .8, release: .2, detune, cutoff: 1000,
        });
      },
      bossLead(hz: number, t: number, len: number, layer: 'mel' | 'heavy' = 'mel') {
        const peak = layer === 'mel' ? .075 : .05;
        voice(layer, hz, t, len, { type: 'sawtooth', peak, attack: .008, decay: .15, sustain: .75, release: .07, detune: -6, cutoff: 2600, vibrato: true });
        voice(layer, hz, t, len, { type: 'square', peak: peak * .7, attack: .008, decay: .15, sustain: .75, release: .07, detune: 6, cutoff: 2600 });
      },
      glock(hz: number, t: number) {
        voice('arp', hz, t, .05, { peak: .14, attack: .001, decay: .09, release: .05 });
        voice('arp', hz * 3, t, .02, { peak: .03, attack: .001, decay: .03, release: .02 });
      },
      brass(hz: number, t: number, len: number) {
        for (const detune of [-8, 8]) voice('harm', hz, t, len, {
          type: 'sawtooth', peak: .06, attack: .02, decay: .1, sustain: .67, release: .08, detune, cutoff: 2200,
        });
      },
      sub(hz: number, t: number, len: number) {
        voice('heavy', hz, t, len, { peak: .35, attack: .01, decay: .2, sustain: .7, release: .08 });
      },
      kick(t: number, v = 1) {
        voice('drum', 160, t, .09, { peak: .8 * v, attack: .001, decay: .08, release: .06, pitchEnd: 48 });
      },
      snare(t: number, v = 1) {
        noiseHit('drum', t, .32 * v, 1300, .06);
        voice('drum', 190, t, .03, { type: 'triangle', peak: .22 * v, attack: .001, decay: .04, release: .03 });
      },
      hat(t: number, v: number) {
        noiseHit('hat', t, .14 * v, 7500, .018);
      },
      shaker(t: number, v: number) {
        noiseHit('hat', t, .1 * v, 5100, .028);
      },
      hat16(t: number, v: number) {
        noiseHit('arp', t, .09 * v, 8000, .014);
      },
      tom(t: number, hz: number) {
        voice('drum', hz, t, .15, { peak: .45, attack: .001, decay: .12, release: .07, pitchEnd: hz * .6 });
      },
      timp(hz: number, t: number, layer: 'heavy' | 'drum' = 'heavy') {
        voice(layer, hz, t, .14, { peak: .5, attack: .002, decay: .35, release: .2 });
        noiseHit(layer, t, .08, 200, .05);
      },
    };
  };
}
