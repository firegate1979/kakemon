import { createPulse } from './instruments';

export interface VoiceBus {
  in: AudioNode;
  rev?: AudioNode;
}

interface Placement {
  pan?: number;
  send?: number;
}

interface Envelope extends Placement {
  t: number;
  peak?: number;
  a?: number;
  dec?: number;
  cut?: number;
  cut2?: number;
  cs?: number;
  ftype?: BiquadFilterType;
  q?: number;
}

interface Tone extends Envelope {
  f: number;
  f2?: number;
  fs?: number;
  type?: OscillatorType;
  pulse?: 'pulse12' | 'pulse25';
  det?: number;
  d?: number;
  sus?: number;
  rel?: number;
  vib?: number;
  vibc?: number;
  fm?: number;
  fi?: number;
  fi2?: number;
  fit?: number;
}

interface Noise extends Envelope {
  hold?: number;
}

function startSource(sources: Set<AudioScheduledSourceNode>, src: AudioScheduledSourceNode, t: number, end: number, nodes: AudioNode[], offset?: number) {
  sources.add(src);
  src.onended = () => { sources.delete(src); src.disconnect(); nodes.forEach((node) => node.disconnect()); };
  if (offset === undefined) src.start(t);
  else (src as AudioBufferSourceNode).start(t, offset);
  src.stop(end);
}
function route(ctx: AudioContext, bus: VoiceBus, node: AudioNode, o: Placement, t: number, nodes: AudioNode[]) {
  let out = node;
  if (o.pan != null && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner(); p.pan.setValueAtTime(o.pan, t);
    node.connect(p); nodes.push(p); out = p;
  }
  out.connect(bus.in);
  if (bus.rev && o.send) { const s = ctx.createGain(); s.gain.value = o.send; out.connect(s); s.connect(bus.rev); nodes.push(s); }
}
export function createCarnivalSynth(ctx: AudioContext) {
  const waves = {
    pulse25: createPulse(ctx, .25),
    pulse12: createPulse(ctx, .125),
  };
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  return () => {
    const sources = new Set<AudioScheduledSourceNode>();

    /** 音程のある音。f2で音程スイープ、cut/cut2でフィルタ、vibでビブラート、fmでFM。 */
    function tone(bus: VoiceBus, o: Tone) {
      const c = ctx, t = o.t;
      const osc = c.createOscillator();
      if (o.pulse) osc.setPeriodicWave(waves[o.pulse]); else osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.fs || .12));
      if (o.det) osc.detune.setValueAtTime(o.det, t);
      const env = c.createGain(), a = o.a ?? .002, pk = o.peak ?? .2, rel = o.rel ?? .05;
      const pkT = t + a, rt = Math.max(pkT + .001, t + (o.d ?? .05)), end = rt + rel * 6;
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(pk, pkT);
      env.gain.setTargetAtTime(pk * (o.sus ?? 0), pkT, o.dec ?? .1);
      env.gain.setTargetAtTime(0, rt, rel);
      const nodes = [env];
      if (o.cut) {
        const f = c.createBiquadFilter(); f.type = o.ftype || 'lowpass'; f.Q.value = o.q ?? .7;
        f.frequency.setValueAtTime(o.cut, t);
        if (o.cut2) f.frequency.exponentialRampToValueAtTime(o.cut2, t + (o.cs || .2));
        osc.connect(f); f.connect(env); nodes.push(f);
      } else osc.connect(env);
      route(ctx, bus, env, o, t, nodes);
      if (o.vib) { const m = c.createOscillator(), dg = c.createGain(); m.frequency.value = o.vib; dg.gain.value = o.vibc ?? 10; m.connect(dg); dg.connect(osc.detune); startSource(sources, m, t, end, [dg]); }
      if (o.fm) {
        const m = c.createOscillator(), dg = c.createGain();
        m.frequency.setValueAtTime(o.f * o.fm, t);
        if (o.f2) m.frequency.exponentialRampToValueAtTime(o.f2 * o.fm, t + (o.fs || .12));
        dg.gain.setValueAtTime(o.f * (o.fi ?? 1), t); dg.gain.setTargetAtTime(o.f * (o.fi2 ?? .1), t, o.fit ?? .15);
        m.connect(dg); dg.connect(osc.frequency); startSource(sources, m, t, end, [dg]);
      }
      startSource(sources, osc, t, end, nodes);
    }
    /** ノイズ（打楽器・風・きらめき）。 */
    function noise(bus: VoiceBus, o: Noise) {
      const c = ctx, t = o.t;
      const src = c.createBufferSource(); src.buffer = noiseBuffer; src.loop = true;
      const f = c.createBiquadFilter(); f.type = o.ftype || 'highpass'; f.Q.value = o.q ?? .7;
      f.frequency.setValueAtTime(o.cut ?? 1000, t);
      if (o.cut2) f.frequency.exponentialRampToValueAtTime(o.cut2, t + (o.cs || .2));
      const env = c.createGain(), a = o.a ?? .001, hold = o.hold || 0, dec = o.dec ?? .05;
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(o.peak ?? .2, t + a);
      env.gain.setTargetAtTime(0, t + a + hold, dec);
      src.connect(f); f.connect(env);
      const nodes = [f, env];
      route(ctx, bus, env, o, t, nodes);
      startSource(sources, src, t, t + a + hold + dec * 7, nodes, Math.random() * 1.5);
    }
    return {
      tone,
      noise,
      get sourceCount() { return sources.size; },
      stop() {
        for (const source of sources) source.stop();
        sources.clear();
      },
    };
  };
}

export type CarnivalVoice = ReturnType<ReturnType<typeof createCarnivalSynth>>;
