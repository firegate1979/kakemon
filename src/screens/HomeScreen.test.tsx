// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { START_DAN } from '../data/stages';
import { useGame } from '../store/gameStore';
import { freshSave } from '../store/saveData';
import { HomeScreen } from './HomeScreen';

const initial = useGame.getState();

afterEach(() => {
  cleanup();
  useGame.setState(initial, true);
});

it.each([false, true])('opens the shop from home with first boss defeated = %s', (bossDefeated) => {
  const save = freshSave();
  save.partner = 'fire';
  save.stages[START_DAN] = { ...save.stages[START_DAN], bossDefeated };
  useGame.setState({ screen: 'home', save });

  render(<HomeScreen />);
  fireEvent.click(screen.getByRole('button', { name: 'おみせ' }));

  expect(useGame.getState()).toMatchObject({ screen: 'shop', shopReturnTo: 'home' });
});
