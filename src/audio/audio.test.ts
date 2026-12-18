import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BgmEngine } from './engine';
import { bgm } from './bgm';
import { sfx } from './sfx';
import { mixLevels } from './mix';
import { scores } from './score';
import { mergeSave } from '../store/saveData';

class Param {
  value = 0;
  cancelAndHoldAtTime = vi.fn();
  cancelScheduledValues = vi.fn();
  setValueAtTime = vi.fn((value: number, _time: number) => { this.value = value; });
  linearRampToValueAtTime = vi.fn((value: number, _time: number) => { this.value = value; });
  setTargetAtTime() {}
  exponentialRampToValueAtTime() {}
}

function node() {
  return {
    connect: vi.fn(), disconnect: vi.fn(), gain: new Param(), frequency: new Param(), Q: new Param(),
    detune: new Param(), knee: new Param(), threshold: new Param(), ratio: new Param(), attack: new Param(), release: new Param(),
  };
}

const oscillators = vi.fn<(t: number) => void>();
const sourceStops = vi.fn();
const noiseSources = vi.fn<(t: number) => void>();
const instances: MockContext[] = [];

class MockContext {
  private readonly epoch = Date.now();
  get currentTime() { return (Date.now() - this.epoch) / 1000; }
  state: AudioContextState | 'interrupted' = 'suspended';
  onstatechange?: () => void;
  sampleRate = 8000;
  destination = node();
  gains: Param[] = [];
  filterFrequencies: Param[] = [];
  resume = vi.fn(async () => this.changeState('running'));
  suspend = vi.fn(async () => this.changeState('suspended'));
  createConvolver = vi.fn(node);

  constructor() { instances.push(this); }

  changeState(state: MockContext['state']) {
    this.state = state;
    this.onstatechange?.();
  }

  createGain() {
    const gain = node();
    this.gains.push(gain.gain);
    return gain;
  }
  createWaveShaper = node;
  createDynamicsCompressor = node;
  createBiquadFilter() {
    const filter = node();
    this.filterFrequencies.push(filter.frequency);
    return filter;
  }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  createPeriodicWave() { return {}; }
  createOscillator() { return { ...node(), start: oscillators, stop: sourceStops, setPeriodicWave: vi.fn() }; }
  createBufferSource() { return { ...node(), start: noiseSources, stop: sourceStops }; }
}

beforeEach(() => {
  vi.useFakeTimers();
  instances.length = 0;
  oscillators.mockClear();
  noiseSources.mockClear();
  sourceStops.mockClear();
  vi.stubGlobal('window', { AudioContext: MockContext });
  vi.stubGlobal('navigator', { userAgent: 'Desktop', audioSession: { type: 'auto' } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('BGMエンジン', () => {
  it('解錠するまでコンテキストを作らず、許可後にplaybackで再生し、OFFでambientに戻す', async () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.setVolume(.5);
    engine.play('battle');
    engine.setMood({ combo: 3 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(instances).toHaveLength(0);

    engine.unlock();
    await vi.advanceTimersByTimeAsync(100);
    expect(instances).toHaveLength(1);
    expect(navigator).toMatchObject({ audioSession: { type: 'playback' } });
    expect(oscillators).toHaveBeenCalled();

    engine.setEnabled(false);
    expect(navigator).toMatchObject({ audioSession: { type: 'ambient' } });
  });

  it('ミュートのまま曲とムードを切り替えても発音もコンテキスト生成もしない', async () => {
    const engine = new BgmEngine();
    engine.unlock();
    for (const track of ['home', 'battle', 'boss', 'gacha'] as const) {
      engine.play(track);
      engine.setMood({ combo: 5, heavy: true });
      engine.setHidden(true);
      engine.setHidden(false);
    }
    await vi.advanceTimersByTimeAsync(1000);
    expect(instances).toHaveLength(0);
    expect(oscillators).not.toHaveBeenCalled();
    expect(noiseSources).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('OFFで30msのフェードを設定し、音量を0に固定してタイマーとコンテキストを停止する', async () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();
    await vi.advanceTimersByTimeAsync(250);
    const ctx = instances[0];
    const master = ctx.gains[0];
    const count = oscillators.mock.calls.length;

    engine.setEnabled(false);
    expect(master.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, .28);
    engine.play('boss');
    engine.setMood({ combo: 5, heavy: true });
    await vi.advanceTimersByTimeAsync(59);
    expect(ctx.suspend).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(master.setValueAtTime).toHaveBeenLastCalledWith(0, .31);
    expect(ctx.suspend).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(oscillators).toHaveBeenCalledTimes(count);

    engine.setEnabled(true);
    await vi.advanceTimersByTimeAsync(250);
    expect(ctx.state).toBe('running');
    expect(oscillators.mock.calls.length).toBeGreaterThan(count);
  });

  it('バックグラウンドでは停止し、割り込みからは解錠操作を待って再開する', async () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();
    await vi.advanceTimersByTimeAsync(200);
    const ctx = instances[0];
    engine.setHidden(true);
    await vi.advanceTimersByTimeAsync(150);
    expect(ctx.state).toBe('suspended');
    expect(vi.getTimerCount()).toBe(0);
    engine.setHidden(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(ctx.state).toBe('running');
    ctx.changeState('interrupted');
    expect(vi.getTimerCount()).toBe(0);
    engine.setHidden(true);
    engine.setHidden(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(ctx.state).not.toBe('running');
    engine.unlock();
    await vi.advanceTimersByTimeAsync(100);
    expect(ctx.state).toBe('running');
  });

  it('audioSessionがないiOSでもWeb Audioで再生する', () => {
    vi.stubGlobal('navigator', { userAgent: 'iPhone' });
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();
    expect(instances).toHaveLength(1);
  });

  it('全曲のA・Bメロと折り返しをスケジュールし、ボスとガチャにイントロを持つ', () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();

    for (const track of ['home', 'battle', 'boss', 'gacha'] as const) {
      const { bars, bpm, introBars } = scores[track];
      expect(bars).toHaveLength(16);
      expect(introBars).toBe(track === 'boss' ? 2 : track === 'gacha' ? 1 : 0);
      for (const [root, chord, melody] of bars) {
        expect(Number.isFinite(root) && chord.length >= 3).toBe(true);
        expect(melody.length).toBeGreaterThan(0);
        expect(melody.every(([step, midi, length]) => step >= 0 && step + length <= 16 && midi > 0)).toBe(true);
      }
      engine.play(track);
      const before = oscillators.mock.calls.length;
      vi.advanceTimersByTime(4000);
      engine.setMood(track === 'home' ? { sparkle: true } : { combo: 3, heavy: true });
      vi.advanceTimersByTime(2000);
      engine.setMood({ combo: 5, fever: true, heavy: true });
      vi.advanceTimersByTime(2000);
      engine.setMood({ combo: 5, thinking: true });
      vi.advanceTimersByTime(1000);
      engine.setMood({ combo: 5, hint: true });
      const dimmed = instances[0].filterFrequencies.find((param) =>
        param.linearRampToValueAtTime.mock.calls.some(([hz]) => hz < 18000));
      expect(dimmed).toBeUndefined();
      vi.advanceTimersByTime(1000);
      engine.setMood({});
      const loopEnd = (16 + introBars) * 4 * 60000 / bpm;
      vi.advanceTimersByTime(loopEnd - 9000);
      const started = oscillators.mock.calls.slice(before);
      expect(started.length).toBeGreaterThan(200);
      expect(started.every(([time]) => Number.isFinite(time) && time >= 0)).toBe(true);
    }
    expect(instances[0].createConvolver).toHaveBeenCalledTimes(4);
  // Four full scores traverse hundreds of fake timer callbacks on CI.
  }, 45_000);

  it('ホーム曲の指定を繰り返しても再作成せず、戦闘の各レイヤー条件を反映する', async () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();
    await vi.advanceTimersByTimeAsync(250);
    engine.play('home');
    engine.setMood({ sparkle: true });
    engine.play('home');
    expect(instances[0].createConvolver).toHaveBeenCalledOnce();
    for (const track of ['battle', 'boss'] as const) {
      expect(mixLevels(track, { combo: 2 })).toMatchObject({ hat: 0, arp: 0 });
      expect(mixLevels(track, { combo: 3 })).toMatchObject({ hat: 1, arp: 0 });
      expect(mixLevels(track, { combo: 5 })).toMatchObject({ hat: 1, arp: 1 });
      expect(mixLevels(track, { combo: 5, hint: true })).toMatchObject({ hat: 1, arp: 1, mel: 1, drum: 1 });
      expect(mixLevels(track, { combo: 5, thinking: true })).toMatchObject({ hat: 1, arp: 1, mel: 1, drum: 1 });
    }
    expect(mixLevels('boss', { heavy: true }).heavy).toBe(1);
    expect(mixLevels('battle', { heavy: true }).heavy).toBe(0);
  });
});

it('旧セーブの進捗とともにBGM設定を補完し、不正な音量を修正する', () => {
  expect(mergeSave({ medals: 123, partner: 'fire' })).toMatchObject({
    medals: 123, partner: 'fire', bgmAsked: false, bgmOn: false, bgmVolume: .6, bgmMusicOn: true, sfxOn: true,
  });
  expect(mergeSave({ bgmOn: true, bgmAsked: true, bgmVolume: 1.9 })).toMatchObject({
    bgmAsked: true, bgmOn: true, bgmVolume: 1,
  });
  expect(mergeSave({ bgmOn: true, bgmVolume: Number.NaN })).toMatchObject({
    bgmAsked: false, bgmOn: false, bgmVolume: .6,
  });
});

it('ガチャ追加レイヤーで土台の音量を変えず、開封時も積み重ねる', () => {
  const base = mixLevels('gacha', {});
  for (const stage of [1, 2, 3, 4]) {
    const mix = mixLevels('gacha', { gachaStage: stage });
    for (const layer of ['mel', 'harm', 'bass', 'drum', 'hat', 'bell'] as const) {
      expect(mix[layer]).toBe(base[layer]);
    }
    expect(mix).toMatchObject({
      arp: 1, roll: 1, riser: Number(stage >= 2), top: Number(stage >= 3), spark: Number(stage === 4),
    });
  }
});

it('ガチャへの遷移とホームへの復帰時に次の曲をその場でスケジュールする', async () => {
  const engine = new BgmEngine();
  engine.setEnabled(true);
  engine.unlock();
  await vi.advanceTimersByTimeAsync(250);
  const before = oscillators.mock.calls.length;
  engine.play('gacha');
  expect(oscillators.mock.calls.length).toBeGreaterThan(before);
  expect(instances[0].createConvolver).toHaveBeenCalledTimes(2);
  const afterGacha = oscillators.mock.calls.length;
  engine.play('home');
  expect(oscillators.mock.calls.length).toBeGreaterThan(afterGacha);
  expect(instances[0].createConvolver).toHaveBeenCalledTimes(3);
});

it('全効果音をスケジュールし、設定・全体ミュートに従って発音を停止する', async () => {
  const samples: (() => unknown)[] = [
    sfx.diceRoll, ...([1, 2, 3] as const).map((v) => () => sfx.diceLand(v)),
    ...(['quick', 'sweep', 'burst', 'myth'] as const).map((kind) => () => sfx.special(kind)),
    ...(['quick', 'sweep', 'burst', 'myth'] as const).map((kind) => () => sfx.specialImpact(kind)),
    () => sfx.hit(5),
    ...(['atk', 'hp', 'def', 'sp', 'kuku'] as const).map((kind) => () => sfx.ally(kind)),
    () => sfx.ally('atk', true), sfx.handle,
    () => sfx.knock(1, 'white'), () => sfx.knock(2, 'gold'),
    ...(['blue', 'gold', 'rainbow'] as const).map((light) => () => sfx.promote(light)),
    sfx.pop, () => sfx.capsule(4, 'rainbow'),
    ...([1, 2, 3] as const).map((rarity) => () => sfx.fanfare(rarity)),
    sfx.newMon, () => sfx.milestone(4), () => sfx.milestone(5),
    () => sfx.correct(1, false), () => sfx.correct(10, true),
    () => sfx.divide(3, false), () => sfx.divide(3, true),
    () => sfx.counter(false), () => sfx.counter(true),
  ];
  const starts = () => oscillators.mock.calls.length + noiseSources.mock.calls.length;
  bgm.setMusicEnabled(false);
  try {
    for (const sample of samples) sample();
    expect(starts()).toBe(0);
    bgm.setEnabled(true);
    bgm.unlock();
    await vi.advanceTimersByTimeAsync(50);
    expect(starts()).toBe(0);
    for (const sample of samples) {
      const before = starts();
      sample();
      expect(starts()).toBeGreaterThan(before);
      await vi.advanceTimersByTimeAsync(400);
    }
    bgm.setEffectsEnabled(false);
    const stopped = starts();
    samples.forEach((sample) => sample());
    expect(starts()).toBe(stopped);
    bgm.setEffectsEnabled(true);
    sfx.special('myth');
    sourceStops.mockClear();
    bgm.setEnabled(false);
    const muted = starts();
    samples.forEach((sample) => sample());
    await vi.advanceTimersByTimeAsync(80);
    expect(sourceStops).toHaveBeenCalled();
    expect(instances[0].state).toBe('suspended');
    expect(starts()).toBe(muted);
  } finally {
    bgm.setEnabled(false);
    bgm.setMusicEnabled(true);
  }
// This covers all SFX, not just a single note. Keep assertions/fake time unchanged.
}, 25_000);

it('旧セーブには効果音を補完し、独立した音楽・効果音設定は維持する', () => {
  expect(mergeSave({}).sfxOn).toBe(true);
  expect(mergeSave({ bgmAsked: true, bgmOn: true, bgmMusicOn: false, sfxOn: false })).toMatchObject({
    bgmOn: true, bgmMusicOn: false, sfxOn: false,
  });
});
