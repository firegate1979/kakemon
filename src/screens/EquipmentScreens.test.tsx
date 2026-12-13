// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { EQUIPMENT_CATALOG, SHOP_SLOTS, SLOT_LABELS, type ShopItemId } from '../engine/shop';
import { useGame } from '../store/gameStore';
import { PartyScreen } from './PartyScreen';
import { ShopScreen } from './ShopScreen';

const original = useGame.getState();
const starterGear = ['stick', 'shell-shield', 'boss-crown', 'life'] satisfies ShopItemId[];

beforeEach(() => {
  useGame.setState({ screen: 'party', save: {
    ...original.save,
    partner: 'fire',
    shop: { ...original.save.shop, owned: starterGear, equipment: {} },
  } });
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true; } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false; } },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
  useGame.setState(original, true);
});

it('puts every product in the scroll-enabled catalog and filters without losing category items', () => {
  render(<ShopScreen />);
  const catalog = screen.getByRole('list', { name: 'すべての そうび' });
  expect(catalog.matches('.shop-catalog[data-scroll]')).toBe(true);
  expect(within(catalog).getAllByRole('button')).toHaveLength(EQUIPMENT_CATALOG.length);
  for (const slot of SHOP_SLOTS) {
    catalog.scrollTop = 80;
    fireEvent.click(screen.getByRole('button', { name: SLOT_LABELS[slot] }));
    expect(catalog.scrollTop).toBe(0);
    const items = EQUIPMENT_CATALOG.filter((item) => item.slot === slot);
    expect(within(catalog).getAllByRole('button')).toHaveLength(items.length);
    const last = within(catalog).getByRole('button', { name: new RegExp(items.at(-1)!.name) });
    expect(last.tagName).toBe('BUTTON');
    fireEvent.click(last);
    expect(last.getAttribute('aria-pressed')).toBe('true');
  }
});

it('equips owned gear in all four slots, updates power, removes gear and links to the shop', () => {
  render(<PartyScreen />);
  const open = screen.getByRole('button', { name: /そうび/ });
  expect(open.closest('.party-slot-partner')).toBeTruthy();
  expect(within(open).getByRole('img')).toBeTruthy();
  fireEvent.click(open);
  const panel = within(screen.getByRole('dialog', { name: 'あいぼうの そうび' }));
  const gear = within(panel.getByRole('list', { name: 'もっている そうび' }));
  expect(gear.getAllByRole('button')).toHaveLength(starterGear.length);
  const power = () => panel.getByText(/チームパワー/).textContent?.match(/チームパワー (\d+)/)?.[1];
  const base = power();
  for (const id of starterGear) {
    const item = EQUIPMENT_CATALOG.find((entry) => entry.id === id)!;
    const button = gear.getByRole('button', { name: new RegExp(item.name) });
    const before = power();
    fireEvent.click(button);
    expect(useGame.getState().save.shop.equipment[item.slot]).toBe(id);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.textContent).toContain('はずす');
    expect(power()).not.toBe(before);
    expect(panel.getAllByText(/▲UP!/).length).toBeGreaterThan(0);
  }
  expect(within(open).queryByRole('img', { hidden: true })).toBeNull();
  for (const id of starterGear) {
    const item = EQUIPMENT_CATALOG.find((entry) => entry.id === id)!;
    fireEvent.click(gear.getByRole('button', { name: new RegExp(item.name) }));
    expect(useGame.getState().save.shop.equipment[item.slot]).toBeUndefined();
  }
  expect(power()).toBe(base);
  fireEvent.click(panel.getByRole('button', { name: /おみせへ/ }));
  expect(useGame.getState().screen).toBe('shop');
  useGame.getState().leaveShop();
  expect(useGame.getState().screen).toBe('party');
});
