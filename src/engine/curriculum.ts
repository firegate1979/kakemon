import { shuffle, type Rng } from './rng';
import type { SansuMode, SansuOp, SansuProgress } from './sansu';

export type MathMix = 'standard' | 'focus' | 'generous';

export function arithmeticBlend(
  mode: SansuMode,
  progress: SansuProgress,
  division: boolean,
  venue: 'adventure' | 'dungeon' | 'calculation',
  rng: Rng,
  mix?: MathMix,
): (SansuOp | 'div')[] {
  if (mode === 'off') return [];
  if (mix) {
    const count = venue === 'calculation' ? ({ focus: 4, standard: 7, generous: 9 })[mix]
      : venue === 'dungeon' ? ({ focus: 1, standard: 3, generous: 5 })[mix]
      : ({ focus: 1, standard: 2, generous: 4 })[mix];
    const divided = division ? mix === 'focus' ? Number(rng() < 0.35)
      : venue === 'calculation' ? Math.floor(count / 2) : mix === 'generous' ? 2 : 1 : 0;
    const first = rng() < 0.5;
    const arithmetic = Array.from({ length: count - divided }, (_, i): SansuOp =>
      (i % 2 === 0) === first ? 'add' : 'sub');
    return shuffle(rng, [...arithmetic, ...Array<'div'>(divided).fill('div')]);
  }
  if (venue === 'calculation') {
    return shuffle(rng, division
      ? ['add', 'add', 'sub', 'sub', 'div', 'div', 'div', 'div']
      : ['add', 'add', 'add', 'add', 'sub', 'sub', 'sub']);
  }

  const strong = progress.recent.length >= 5 && progress.recent.filter(Boolean).length >= progress.recent.length * 0.8;
  const count = venue === 'dungeon' ? (strong ? 4 : 3) : mode === 'easy' ? 2
    : 3 + Number(strong || division) + Number(strong && division) + Number(mode === 'more');
  const divided = division ? (count >= 5 ? 2 : 1) : 0;
  const startWithAdd = rng() < 0.5;
  const arithmetic = Array.from({ length: count - divided }, (_, i): SansuOp =>
    (i % 2 === 0) === startWithAdd ? 'add' : 'sub');
  return shuffle(rng, [...arithmetic, ...Array<'div'>(divided).fill('div')]);
}
