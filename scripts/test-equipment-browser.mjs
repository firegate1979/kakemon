// Run against npm run dev after npx playwright install chromium webkit.
import assert from 'node:assert/strict';
import { chromium, devices, webkit } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const profiles = [
  ['iPad (gen 7) landscape', 1024, 768, 264, 264],
  ['iPhone 13', 390, 844, 347, 348],
  ['iPhone SE', 375, 667, 145, 146],
];

async function lastFits(list, buttons) {
  await list.evaluate((el) => Promise.all((el.closest('.screen')?.getAnimations() ?? []).map((animation) => animation.finished)));
  const last = buttons.last();
  await list.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  const geometry = await last.evaluate((el) => {
    const list = el.closest('[data-scroll]');
    const rect = el.getBoundingClientRect();
    const outer = list.getBoundingClientRect();
    const { x, y } = rect;
    return {
      client: list.clientHeight, scroll: list.scrollHeight, top: list.scrollTop,
      bottomGap: +(outer.bottom - rect.bottom).toFixed(2),
      fits: x >= Math.max(0, outer.left) - 1 && y >= Math.max(0, outer.top) - 1
        && rect.bottom <= Math.min(outer.bottom, innerHeight) + 1
        && rect.right <= Math.min(outer.right, innerWidth) + 1,
      hit: el.contains(document.elementFromPoint(x + rect.width / 2, y + rect.height / 2)),
      pan: getComputedStyle(el).touchAction,
    };
  });
  assert.ok(geometry.fits && geometry.hit && geometry.bottomGap >= 0, JSON.stringify(geometry));
  assert.equal(geometry.pan, 'pan-y');
  if (geometry.scroll > geometry.client) assert.ok(geometry.top > 0);
  return geometry;
}

async function tap(button) {
  // Respect the app-wide 140 ms click guard.
  await new Promise((resolve) => setTimeout(resolve, 150));
  await button.tap();
}

async function checkPanning(page, list, first, cdp) {
  await list.evaluate((el) => Promise.all((el.closest('.screen')?.getAnimations() ?? []).map((animation) => animation.finished)));
  assert.ok(await list.evaluate((el) => el.scrollHeight > el.clientHeight), await list.evaluate((el) => el.className));
  await list.evaluate((el) => { el.scrollTop = 0; });
  const touchAllowed = await first.evaluate((el) => {
    const move = new Event('touchmove', { bubbles: true, cancelable: true });
    Object.defineProperty(move, 'touches', { value: [{ target: el }] });
    return el.dispatchEvent(move);
  });
  assert.equal(touchAllowed, true);
  const { x, y, width, height } = await first.boundingBox();
  const atX = Math.round(x + width / 2);
  const atY = Math.round(y + height / 2);
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-scroll]')?.className, [atX, atY]);
  assert.equal(hit, await list.evaluate((el) => el.className));
  if (cdp) {
    const element = await list.elementHandle();
    await page.mouse.move(atX, atY);
    await page.mouse.wheel(0, 200);
    await page.waitForFunction((el) => el.scrollTop > 0, element);
    await list.evaluate((el) => { el.scrollTop = 0; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: atX, y: atY }] });
    for (let dy = 20; dy <= 100; dy += 20) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: atX, y: atY - dy }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction((el) => el.scrollTop > 0, element);
  }
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [device, width, height, webkitBaseline, chromiumBaseline] of profiles) {
      const context = await browser.newContext({ ...devices[device], viewport: { width, height }, serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(4500);
        const cdp = engine === chromium ? await context.newCDPSession(page) : null;
        await page.goto(url);
        await page.waitForFunction(() => window.useGame);
        const { catalog, slots, labels } = await page.evaluate(async () => {
          const { EQUIPMENT_CATALOG, SHOP_SLOTS, SLOT_LABELS } = await import('/src/engine/shop.ts');
          const { MONS } = await import('/src/data/monsters.ts');
          const game = window.useGame;
          game.getState().choosePartner('fire');
          game.setState(({ save }) => ({ save: {
            ...save, medals: 1000, reducedFx: true, bgmOn: false, divisionCelebrated: true, zukanComplete: true,
            stages: Object.fromEntries(Object.entries(save.stages).map(([key, stage]) => [key, { ...stage, bossDefeated: true, unlocked: true }])),
            collection: Object.fromEntries(Object.keys(MONS).map((id) => [id, { count: 9, kizuna: 0, shiny: false }])),
            shop: { ...save.shop, owned: EQUIPMENT_CATALOG.filter((item) => item.id !== 'season-aura').map((item) => item.id), equipment: {} },
          } }));
          game.getState().go('shop');
          return { catalog: EQUIPMENT_CATALOG, slots: SHOP_SLOTS, labels: SLOT_LABELS };
        });
        const list = page.locator('.shop-catalog');
        await list.waitFor();
        await page.locator('.shop-screen').evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
        const products = list.getByRole('button');
        assert.equal(await products.count(), 30);
        await checkPanning(page, list, products.first(), cdp);
        const all = await lastFits(list, products);
        assert.ok(all.scroll > all.client && all.bottomGap >= 5);
        await tap(products.last());
        assert.equal(await products.last().getAttribute('aria-pressed'), 'true');

        for (const slot of slots) {
          await tap(page.locator('.shop-categories').getByRole('button', { name: labels[slot] }));
          assert.equal(await products.count(), catalog.filter((item) => item.slot === slot).length);
          assert.equal(await list.evaluate((el) => el.scrollTop), 0);
          await lastFits(list, products);
          await tap(products.last());
          assert.equal(await products.last().getAttribute('aria-pressed'), 'true');
        }
        await tap(products.filter({ hasText: catalog.find((item) => item.id === 'season-aura').name }));
        await tap(page.locator('.shop-preview .shop-buy'));
        await tap(page.locator('.shop-confirm .shop-buy'));
        await tap(page.locator('.shop-confirm .shop-buy'));
        assert.equal(await page.evaluate(() => window.useGame.getState().save.shop.equipment.costume), 'season-aura');

        await page.evaluate(() => window.useGame.getState().go('party'));
        const roster = page.locator('.party-roster-scroll');
        const baseline = engine === webkit ? webkitBaseline : chromiumBaseline;
        const rosterHeight = await roster.evaluate((el) => el.clientHeight);
        assert.ok(rosterHeight >= baseline, `Roster shrank: ${rosterHeight} < ${baseline}`);
        const rosterButtons = roster.getByRole('button');
        await checkPanning(page, roster, rosterButtons.first(), cdp);
        await lastFits(roster, rosterButtons);
        await tap(page.getByRole('button', { name: /⚔ そうび/ }));
        const gear = page.getByRole('region', { name: 'そうびと チームの つよさ' });
        const gearButtons = gear.locator('.party-gear-list .shop-product');
        assert.equal(await gearButtons.count(), 30);
        await checkPanning(page, gear, gear.locator('.party-lineup-preview'), cdp);
        const owned = await lastFits(gear, gearButtons);
        assert.ok(owned.bottomGap >= 5);
        const power = gear.locator('.team-power-panel strong');
        const before = await power.textContent();
        await tap(gearButtons.filter({ hasText: catalog.find((item) => item.id === 'myth-shield').name }));
        assert.equal(await gear.locator('[data-equipment="myth-shield"]').count(), 1);
        assert.match(await power.textContent(), /UP!/);
        assert.notEqual(await power.textContent(), before);
        await tap(gearButtons.filter({ hasText: catalog.find((item) => item.id === 'myth-shield').name }));
        assert.equal(await gear.locator('[data-equipment="myth-shield"]').count(), 0);
        assert.equal(await power.textContent(), before);
        await tap(page.getByRole('button', { name: /おみせへ/ }));
        await list.waitFor();
        await tap(page.locator('.shop-back'));
        await roster.waitFor();

        for (const [screen, selector] of [['fusion', '.fusion-roster-scroll'], ['zukan', '.zukan-grid-scroll']]) {
          await page.evaluate((name) => window.useGame.getState().go(name), screen);
          const other = page.locator(selector);
          const buttons = other.locator('button');
          await checkPanning(page, other, buttons.first(), cdp);
        }
        console.log(JSON.stringify({ engine: engine.name(), width, height, all, owned, rosterHeight }));
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
