import { afterEach, describe, expect, it, vi } from 'vitest';
import { playHaptic, specialHaptic } from './haptics';

afterEach(() => vi.unstubAllGlobals());

describe('battle haptics', () => {
  it('uses the requested vibration patterns and respects reduced effects', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    playHaptic('enemy', false);
    playHaptic('counter', false, true);
    playHaptic('ally', false, true);
    playHaptic(specialHaptic(5), false, true);
    playHaptic('burst', true, true);
    expect(vibrate.mock.calls).toEqual([
      [[45, 30, 75]], [[35, 25, 55]], [[40]], [[40, 25, 40, 25, 55, 25, 110]],
    ]);
  });

  it('cleans up the iPhone switch even if toggling fails, and only attempts it from a tap', () => {
    const input = { setAttribute: vi.fn(), addEventListener: vi.fn(), tabIndex: 0 };
    const label = {
      setAttribute: vi.fn(), style: { cssText: '' }, append: vi.fn(),
      click: vi.fn(() => { throw new Error('blocked'); }), remove: vi.fn(),
    };
    const append = vi.fn();
    vi.stubGlobal('navigator', { userAgent: 'iPhone' });
    vi.stubGlobal('document', { body: { append }, createElement: (tag: string) => tag === 'label' ? label : input });
    playHaptic('enemy', false);
    playHaptic('ally', true, true);
    expect(append).not.toHaveBeenCalled();
    expect(() => playHaptic('ally', false, true)).not.toThrow();
    expect(label.setAttribute).toHaveBeenCalledWith('aria-hidden', 'true');
    expect(input.setAttribute).toHaveBeenCalledWith('switch', '');
    expect(input.tabIndex).toBe(-1);
    expect(append).toHaveBeenCalledOnce();
    expect(label.remove).toHaveBeenCalledOnce();
  });

  it('is safe without a browser', () => {
    vi.stubGlobal('navigator', undefined);
    expect(() => playHaptic('ally', false, true)).not.toThrow();
  });
});
