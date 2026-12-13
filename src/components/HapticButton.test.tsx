// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installInputGuard } from '../fx/inputGuard';
import { HapticButton } from './HapticButton';

const iPhone = {
  userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Safari/604.1',
  platform: 'iPhone',
  maxTouchPoints: 5,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('haptic action buttons', () => {
  it.each(['answer', 'skill', 'gacha', 'dice'])('toggles once for every rapid %s tap on iOS', (name) => {
    vi.stubGlobal('navigator', iPhone);
    const action = vi.fn();
    const removeGuard = installInputGuard();
    try {
      render(<HapticButton reduced={false} onClick={action}>{name}</HapticButton>);
      const input = screen.getByRole<HTMLInputElement>('checkbox', { name });
      expect(input.hasAttribute('switch')).toBe(true);
      for (const [index, checked] of [true, false, true].entries()) {
        expect(fireEvent.click(input)).toBe(true);
        expect(input.checked).toBe(checked);
        expect(action).toHaveBeenCalledTimes(index + 1);
      }
    } finally {
      removeGuard();
    }
  });

  it('forwards a click through the scroll-friendly label once', () => {
    vi.stubGlobal('navigator', iPhone);
    const action = vi.fn();
    render(<HapticButton reduced={false} scrollable onClick={action}><span>しんか</span></HapticButton>);
    fireEvent.click(screen.getByText('しんか'));
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
    expect(action).toHaveBeenCalledOnce();
  });

  it.each([
    { ...iPhone, vibrate: vi.fn() },
    { userAgent: 'Desktop', maxTouchPoints: 0 },
  ])('uses ordinary buttons on Vibration API and desktop environments', (environment) => {
    vi.stubGlobal('navigator', environment);
    const actions = ['answer', 'skill', 'gacha', 'dice'].map((name) => ({ name, run: vi.fn() }));
    render(actions.map(({ name, run }) => <HapticButton key={name} reduced={false} onClick={run}>{name}</HapticButton>));
    for (const { name, run } of actions) {
      fireEvent.click(screen.getByRole('button', { name }));
      expect(run).toHaveBeenCalledOnce();
    }
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('uses the desktop-mode iPad switch whenever effects are on, even when disabled', () => {
    vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: 'Macintosh AppleWebKit', maxTouchPoints: 5 });
    const action = vi.fn();
    const { rerender } = render(<HapticButton reduced={false} onClick={action}>まわす</HapticButton>);
    expect(screen.getByRole('checkbox')).toBeTruthy();
    rerender(<HapticButton reduced={false} disabled onClick={action}>まわす</HapticButton>);
    const disabledSwitch = screen.getByRole<HTMLInputElement>('checkbox');
    expect(disabledSwitch.disabled).toBe(true);
    fireEvent.click(disabledSwitch);
    expect(action).not.toHaveBeenCalled();
    rerender(<HapticButton reduced onClick={action}>まわす</HapticButton>);
    fireEvent.click(screen.getByRole('button'));
    expect(action).toHaveBeenCalledOnce();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('keeps the same root DOM node without remounting when disabled toggles in iOS switch mode', () => {
    vi.stubGlobal('navigator', iPhone);
    const action = vi.fn();
    const { container, rerender } = render(
      <HapticButton reduced={false} disabled onClick={action}>8</HapticButton>,
    );
    const rootBefore = container.firstElementChild;
    expect(rootBefore?.tagName).toBe('LABEL');
    expect(rootBefore?.getAttribute('aria-disabled')).toBe('true');
    expect(rootBefore?.hasAttribute('data-disabled')).toBe(true);

    // Clicking while disabled must not fire onClick
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(rootBefore!);
    expect(action).not.toHaveBeenCalled();

    rerender(<HapticButton reduced={false} disabled={false} onClick={action}>8</HapticButton>);
    const rootAfter = container.firstElementChild;
    expect(rootAfter).toBe(rootBefore);
    expect(rootAfter?.getAttribute('aria-disabled')).toBeNull();
    expect(rootAfter?.hasAttribute('data-disabled')).toBe(false);

    fireEvent.click(screen.getByRole('checkbox'));
    expect(action).toHaveBeenCalledOnce();
  });
});
