// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MONS } from '../data/monsters';
import { useGame, type GachaDraw } from '../store/gameStore';
import { GachaScreen } from './GachaScreen';

vi.mock('gsap', () => ({
  default: {
    set: vi.fn(),
    timeline: ({ onComplete }: { onComplete: () => void }) => {
      const timer = window.setTimeout(onComplete, 970);
      const timeline = {
        to: () => timeline,
        set: () => timeline,
        call: () => timeline,
        kill: () => window.clearTimeout(timer),
      };
      return timeline;
    },
  },
}));

const original = useGame.getState();
const id = Object.values(MONS)[0].id;
const draw = (rarity: GachaDraw['rarity'], light: GachaDraw['light']): GachaDraw => ({
  id, rarity, light, isNew: true, shiny: false, newShiny: false, kizuna: 0, kizunaUp: false,
  pity: false, pityRare: false, pitySuper: false,
  free: false, boosted: false, rateUp: false, equipmentReward: null, shardsEarned: 0,
});

function advance(ms: number) {
  act(() => { vi.advanceTimersByTime(ms); });
}

function single() {
  fireEvent.click(document.querySelector('.btn-gacha input')!);
  advance(1000);
  return screen.getByRole<HTMLInputElement>('checkbox', { name: 'カプセルを あける' });
}

describe('gacha capsule opening', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {
      userAgent: 'iPhone AppleWebKit', platform: 'iPhone', maxTouchPoints: 5,
    });
    useGame.setState({
      save: { ...original.save, medals: 200, reducedFx: false },
      drawGacha: vi.fn(() => draw(3, 'rainbow')),
      drawFiveGacha: vi.fn(() => Array.from({ length: 5 }, () => draw(1, 'white'))),
    });
  });

  afterEach(() => {
    cleanup();
    useGame.setState(original, true);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps the native switch mounted and toggles it through crack, promotion and opening', () => {
    const { container } = render(<GachaScreen />);
    const input = single();
    expect(input.hasAttribute('switch')).toBe(true);
    fireEvent.click(input);
    expect(input.checked).toBe(true);
    expect(container.querySelector('.gacha-crack')).toBeTruthy();
    expect(input.disabled).toBe(true);
    advance(250);
    expect(screen.getByRole('checkbox', { name: 'カプセルを あける' })).toBe(input);
    fireEvent.click(input);
    expect(input.checked).toBe(false);
    expect(screen.getByText(/にじいろに ひかった/)).toBeTruthy();
    advance(250);
    fireEvent.click(input);
    expect(input.checked).toBe(true);
    expect(container.querySelector('.gacha-stage-opening')).toBeTruthy();
    advance(300);
    expect(container.querySelector('.gacha-mon-reveal')).toBeTruthy();
    expect(useGame.getState().drawGacha).toHaveBeenCalledOnce();
  });

  it('opens a chosen capsule out of order, then opens the remaining four', () => {
    const { container } = render(<GachaScreen />);
    fireEvent.click(screen.getByRole('checkbox', { name: /5れん/ }));
    const fourth = screen.getByRole<HTMLInputElement>('checkbox', { name: '4ばんの カプセルを あける' });
    fireEvent.click(fourth);
    expect(fourth.checked).toBe(true);
    advance(200);
    expect(screen.getByText('1 / 5 オープン')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: '4ばんの カプセルを あける' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: '1ばんの カプセルを あける' })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: /ぜんぶ あける/ }));
    advance(600);
    expect(screen.getByText('5れんの けっか')).toBeTruthy();
    expect(container.querySelectorAll('.gacha-batch-card strong')).toHaveLength(5);
    expect(useGame.getState().drawFiveGacha).toHaveBeenCalledOnce();
  });

  it('automatically opens an untouched capsule without toggling the switch', () => {
    useGame.setState({ drawGacha: vi.fn(() => draw(1, 'white')) });
    const { container } = render(<GachaScreen />);
    const input = single();
    advance(2700);
    expect(input.checked).toBe(false);
    expect(container.querySelector('.gacha-crack')).toBeTruthy();
    advance(250);
    advance(900);
    advance(300);
    expect(container.querySelector('.gacha-mon-reveal')).toBeTruthy();
  });
});
