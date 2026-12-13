import { shuffle, type Rng } from './rng';
import type { SansuMode, SansuOp, SansuProgress } from './sansu';

export function arithmeticBlend(
  mode: SansuMode,
  progress: SansuProgress,
  division: boolean,
  venue: 'adventure' | 'dungeon' | 'calculation',
  rng: Rng,
): (SansuOp | 'div')[] {
  if (mode === 'off') return [];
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
