import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BgmEngine } from './engine';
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
    detune: new Param(), threshold: new Param(), ratio: new Param(), attack: new Param(), release: new Param(),
  };
}

const oscillators = vi.fn<(t: number) => void>();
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
  createDynamicsCompressor = node;
  createBiquadFilter() {
    const filter = node();
    this.filterFrequencies.push(filter.frequency);
    return filter;
  }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  createPeriodicWave() { return {}; }
  createOscillator() { return { ...node(), start: oscillators, stop: vi.fn(), setPeriodicWave: vi.fn() }; }
  createBufferSource() { return { ...node(), start: noiseSources, stop: vi.fn() }; }
}

beforeEach(() => {
  vi.useFakeTimers();
  instances.length = 0;
  oscillators.mockClear();
  noiseSources.mockClear();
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
    for (const track of ['home', 'battle', 'boss'] as const) {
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

  it('OFFで150msのフェードを設定し、音量を0に固定してタイマーとコンテキストを停止する', async () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();
    await vi.advanceTimersByTimeAsync(250);
    const ctx = instances[0];
    const master = ctx.gains[0];
    const count = oscillators.mock.calls.length;

    engine.setEnabled(false);
    expect(master.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, .4);
    engine.play('boss');
    engine.setMood({ combo: 5, heavy: true });
    await vi.advanceTimersByTimeAsync(149);
    expect(ctx.suspend).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(master.setValueAtTime).toHaveBeenLastCalledWith(0, .4);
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

  it('全曲のA・Bメロと折り返しをスケジュールし、ボスだけにイントロを持つ', async () => {
    const engine = new BgmEngine();
    engine.setEnabled(true);
    engine.unlock();

    for (const track of ['home', 'battle', 'boss'] as const) {
      const { bars, bpm, introBars } = scores[track];
      expect(bars).toHaveLength(16);
      expect(introBars).toBe(track === 'boss' ? 2 : 0);
      for (const [root, chord, melody] of bars) {
        expect(Number.isFinite(root) && chord.length >= 3).toBe(true);
        expect(melody.length).toBeGreaterThan(0);
        expect(melody.every(([step, midi, length]) => step >= 0 && step + length <= 16 && midi > 0)).toBe(true);
      }
      engine.play(track);
      const before = oscillators.mock.calls.length;
      await vi.advanceTimersByTimeAsync(4000);
      engine.setMood(track === 'home' ? { sparkle: true } : { combo: 3, heavy: true });
      await vi.advanceTimersByTimeAsync(2000);
      engine.setMood({ combo: 5, fever: true, heavy: true });
      await vi.advanceTimersByTimeAsync(2000);
      engine.setMood({ combo: 5, thinking: true });
      await vi.advanceTimersByTimeAsync(1000);
      engine.setMood({ combo: 5, hint: true });
      const dimmed = instances[0].filterFrequencies.find((param) =>
        param.linearRampToValueAtTime.mock.calls.some(([hz]) => hz < 18000));
      expect(dimmed).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1000);
      engine.setMood({});
      const loopEnd = (16 + introBars) * 4 * 60000 / bpm;
      await vi.advanceTimersByTimeAsync(loopEnd - 9000);
      const started = oscillators.mock.calls.slice(before);
      expect(started.length).toBeGreaterThan(200);
      expect(started.every(([time]) => Number.isFinite(time) && time >= 0)).toBe(true);
    }
    expect(instances[0].createConvolver).toHaveBeenCalledTimes(3);
  });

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
    medals: 123, partner: 'fire', bgmAsked: false, bgmOn: false, bgmVolume: .6,
  });
  expect(mergeSave({ bgmOn: true, bgmAsked: true, bgmVolume: 1.9 })).toMatchObject({
    bgmAsked: true, bgmOn: true, bgmVolume: 1,
  });
  expect(mergeSave({ bgmOn: true, bgmVolume: Number.NaN })).toMatchObject({
    bgmAsked: false, bgmOn: false, bgmVolume: .6,
  });
});
