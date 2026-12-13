import { afterEach, describe, expect, it, vi } from 'vitest';
import { playHaptic, specialHaptic } from './haptics';

afterEach(() => vi.unstubAllGlobals());

describe('battle haptics', () => {
  it('uses the requested vibration patterns and respects reduced effects', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    playHaptic('enemy', false);
    playHaptic('counter', false);
    playHaptic('ally', false);
    playHaptic(specialHaptic(5), false);
    playHaptic('burst', true);
    expect(vibrate.mock.calls).toEqual([
      [[45, 30, 75]], [[35, 25, 55]], [[40]], [[40, 25, 40, 25, 55, 25, 110]],
    ]);
  });

  it('is safe without a browser', () => {
    vi.stubGlobal('navigator', undefined);
    expect(() => playHaptic('ally', false)).not.toThrow();
  });
});
