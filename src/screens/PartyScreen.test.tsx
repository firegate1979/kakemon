// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { MONS } from '../data/monsters';
import { useGame } from '../store/gameStore';
import { PartyScreen } from './PartyScreen';

const original = useGame.getState();
const ids = ['hitoden', 'koinobon', 'tebukuron', 'hanago'];
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const roster = () => screen.getByRole('region', { name: 'なかまの いちらん' }).parentElement!;
const members = () => within(screen.getByRole('region', { name: 'チーム' }));
const team = () => useGame.getState().save.party;
const choose = (id: string) => click(new RegExp(`^${MONS[id].name}`));

beforeEach(() => {
  useGame.setState({
    screen: 'party',
    pendingJoin: null,
    pendingSwapBase: null,
    save: {
      ...original.save,
      party: [],
      partner: 'fire',
      collection: Object.fromEntries(ids.map((id) => [id, { count: 3, kizuna: 1, shiny: false }])),
    },
  });
});

afterEach(() => {
  cleanup();
  useGame.setState(original, true);
});

it('selects, joins, replaces, removes and clears selection from the roster', () => {
  render(<PartyScreen />);
  expect(button(/ぼうけんへ/)).toBeTruthy();
  choose('hitoden');
  expect(team()).toEqual([]);
  click(/いっしょに いく/);
  choose('koinobon');
  click(/いっしょに いく/);
  expect(team()).toEqual(['hitoden', 'koinobon']);
  choose('tebukuron');
  click(/いっしょに いく/);
  expect(screen.getByText('どっちと こうたい する？')).toBeTruthy();
  fireEvent.click(members().getByRole('button', { name: /なかま 1/ }));
  expect(team()).toEqual(['tebukuron', 'koinobon']);
  click(/おやすみ/);
  expect(team()).toEqual(['koinobon']);
  click(/えらんだ なかまを とじる/);
  expect(button(/ぼうけんへ/)).toBeTruthy();
  choose('hitoden');
  choose('hitoden');
  expect(screen.queryByRole('button', { name: /つよさを みる/ })).toBeNull();
});

it('pages filtered status cards, shows stats and skill, joins, and restores the roster', () => {
  render(<PartyScreen />);
  click('みず');
  click(/★・ならびかえ/);
  click(/ならびかえ:/);
  const sortLabel = button(/ならびかえ:/).getAttribute('aria-label');
  const savedRoster = roster();
  choose('hitoden');
  savedRoster.scrollTop = 188;
  click(/つよさを みる/);
  const status = screen.getByRole('region', { name: 'なかまの つよさ' });
  expect(within(status).getByRole('heading', { name: 'ヒトデン' })).toBeTruthy();
  expect(within(status).getByText('とくぎ')).toBeTruthy();
  expect(within(status).getByText('⚔ ついげき')).toBeTruthy();
  expect(within(status).getByText('❤ げんき')).toBeTruthy();
  expect(within(status).getByText('🛡 まもり')).toBeTruthy();
  expect(within(status).getByRole('progressbar', { name: 'しんかポイント' })).toBeTruthy();
  click(/つぎ ▶/);
  expect(within(status).getByRole('heading', { name: 'コイノボン' })).toBeTruthy();
  click(/◀ まえ/);
  expect(within(status).getByRole('heading', { name: 'ヒトデン' })).toBeTruthy();
  click(/いっしょに いく/);
  expect(team()).toEqual(['hitoden']);
  click(/なかまに もどる/);
  expect(roster().scrollTop).toBe(188);
  expect(button('みず').getAttribute('aria-pressed')).toBe('true');
  expect(button(/★・ならびかえ/).getAttribute('aria-expanded')).toBe('true');
  expect(button(/ならびかえ:/).getAttribute('aria-label')).toBe(sortLabel);
});

it('swaps and removes from the status page and preselects the fusion base', () => {
  useGame.setState(({ save }) => ({ save: { ...save, party: ['hitoden', 'koinobon'] } }));
  render(<PartyScreen />);
  choose('tebukuron');
  click(/つよさを みる/);
  click('こうたいする');
  click('コイノボン と こうたい');
  expect(team()).toEqual(['hitoden', 'tebukuron']);
  click(/おやすみ/);
  expect(team()).toEqual(['hitoden']);
  click(/しんか させる/);
  expect(useGame.getState().screen).toBe('fusion');
  expect(useGame.getState().fusionBase).toBe('tebukuron');
});

it('honors the preferred replacement when entering from fusion', () => {
  useGame.setState(({ save }) => ({
    pendingJoin: 'tebukuron',
    pendingSwapBase: 'koinobon',
    save: { ...save, party: ['hitoden', 'koinobon'] },
  }));
  render(<PartyScreen />);
  expect(screen.getByText('コイノボン と こうたい しよう！')).toBeTruthy();
  fireEvent.click(members().getByRole('button', { name: /なかま 2/ }));
  expect(team()).toEqual(['hitoden', 'tebukuron']);
});
