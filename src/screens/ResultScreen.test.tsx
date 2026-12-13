// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useGame, type SessionSummary } from '../store/gameStore';
import { ResultScreen } from './ResultScreen';

const initial = useGame.getState();
const normal: SessionSummary = {
  retreated: false, mode: 'adventure', total: 12, firstTry: 12, medals: 12,
  maxCombo: 12, before: {}, after: {}, bossJustUnlocked: false, bossFirstDefeat: false,
  party: [], cleared: 3, crown: true, hp: 30, maxHp: 30, specials: 0,
  daily: { granted: false, ticketAdded: false, stampNo: 0, medalBonus: 0, shinyBoost: false },
  stamps: 0, dan: 5, drops: [], unlockedDan: null, partnerEvolved: false,
  review: null, dungeon: null, mythShardsEarned: 0, kukuJoined: false, wall: null,
  diceEarned: 2, noMissDice: true, strongBonus: 0, equipmentReward: null,
  quickHits: 0, preyClears: 0,
};
const wallWin = {
  tile: 3, won: true, remaining: 0, maxHp: 100, firstWin: false, rewardMon: null,
  revengeNext: 0, revengeMax: false,
} satisfies NonNullable<SessionSummary['wall']>;

afterEach(() => {
  cleanup();
  useGame.setState(initial, true);
});

it.each<{ title: RegExp; changes: Partial<SessionSummary> }>([
  { title: /おおモヤ③を はらした/, changes: { wall: wallWin } },
  { title: /ぬしバトル クリア/, changes: { mode: 'boss', wall: { ...wallWin, tile: 7 }, unlockedDan: 2 } },
  { title: /ぼうけん クリア/, changes: { scoutDan: 2 } },
  { title: /てっぺんしんでん クリア/, changes: { temple: true } },
  { title: /あと HP 10/, changes: { retreated: true, wall: { ...wallWin, won: false, remaining: 10 },
    defeat: { remaining: 10, maxHp: 100, power: 60, recommendedPower: 80, questionLimitReached: true, advice: { kind: 'party' } } } },
  { title: /てったい/, changes: { retreated: true, enemyStars: 4 } },
])('opens party with one tap from $title', ({ title, changes }) => {
  useGame.setState({ screen: 'result', summary: { ...normal, ...changes } });
  render(<ResultScreen />);
  expect(screen.getByRole('heading', { name: title })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: changes.defeat ? 'なかま' : 'なかま・へんせい' }));
  expect(useGame.getState().screen).toBe('party');
});
