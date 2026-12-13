// Run against npm run dev after npx playwright install chromium webkit.
import assert from 'node:assert/strict';
import { chromium, devices, webkit } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const profiles = [
  { ...devices['iPad (gen 7) landscape'], viewport: { width: 1024, height: 768 } },
  { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
  { ...devices['iPhone SE'], viewport: { width: 375, height: 667 } },
];

async function fits(locator, viewport) {
  const box = await locator.boundingBox();
  assert.ok(box && box.x >= -1 && box.y >= -1
    && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1,
  JSON.stringify({ box, viewport }));
  assert.ok(await locator.evaluate((node) => {
    const frame = node.getBoundingClientRect();
    return [...node.childNodes].filter((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())
      .every((child) => {
        const range = document.createRange();
        range.selectNode(child);
        const text = range.getBoundingClientRect();
        return text.left >= frame.left - 1 && text.right <= frame.right + 1
          && text.top >= frame.top - 1 && text.bottom <= frame.bottom + 1;
      });
  }));
}

async function tap(target, native) {
  if (native) {
    const input = target.locator('input[switch]');
    const [hit, checked] = await input.evaluate((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [document.elementFromPoint(x + width / 2, y + height / 2) === node, node.checked];
    });
    assert.equal(hit, true);
    await input.tap({ force: true });
    assert.equal(await input.evaluate((node) => node.checked), !checked);
  } else {
    assert.equal(await target.evaluate((node) => node.tagName), 'BUTTON');
    await target.tap();
  }
}

for (const engine of [webkit, chromium]) {
  const browser = await engine.launch();
  try {
    for (const profile of profiles) {
      for (const native of [true, false]) {
        const context = await browser.newContext({ ...profile, hasTouch: true, serviceWorkers: 'block' });
        try {
          const page = await context.newPage();
          page.on('pageerror', (error) => console.error(error));
          page.setDefaultTimeout(5000);
          await page.addInitScript(({ native }) => {
            window.vibrationPatterns = [];
            document.addEventListener('DOMContentLoaded', () => {
              const style = document.createElement('style');
              style.textContent = '.gacha-buttons .btn-ready { animation: none !important; }';
              document.head.append(style);
            });
            Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, value: 5 });
            Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, value: 'MacIntel' });
            Object.defineProperty(Navigator.prototype, 'vibrate', {
              configurable: true,
              value: native ? undefined : (pattern) => { window.vibrationPatterns.push(pattern); return true; },
            });
            Math.random = () => 0.42;
          }, { native });
          await page.goto(url);
          await page.waitForFunction(() => !!window.useGame);
          await page.evaluate(() => {
            const game = window.useGame;
            game.getState().choosePartner('fire');
            game.setState(({ save }) => ({ save: { ...save, medals: 900, sinceSuper: 24, reducedFx: false } }));
            game.getState().go('gacha');
          });
          const roll = page.locator('.gacha-buttons .btn-gacha').first();
          await (native ? roll.locator('input[switch]') : roll).tap();
          const target = page.locator('.gacha-stage-knocking .gacha-knock-target');
          await target.waitFor();
          assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kakemon-phase0-save')).state.save.medals), 880);
          const before = await target.elementHandle();
          for (let n = 1; n <= 3; n++) {
            await page.waitForFunction(() => {
              const node = document.querySelector('.gacha-stage-knocking .gacha-knock-target');
              return node && !node.matches('[data-disabled], :disabled');
            });
            await fits(target, profile.viewport);
            await fits(page.locator('.gacha-knock-hint'), profile.viewport);
            assert.ok(await target.evaluate((node, before) => node === before, before));
            await tap(page.locator('.gacha-knock-target'), native);
            await page.locator(`.gacha-knock-art[data-knocks="${n}"]`).waitFor();
            if (n === 2) await page.getByText(/にじいろに ひかった/).waitFor();
          }
          await page.locator('.gacha-mon-reveal').waitFor();
          if (!native) assert.equal(await page.evaluate(() => window.vibrationPatterns.length), 4);

          await page.evaluate(() => {
            const game = window.useGame.getState();
            game.go('home');
          });
          await page.locator('.gacha-screen').waitFor({ state: 'detached' });
          await page.evaluate(() => window.useGame.getState().go('gacha'));
          const five = page.locator('.gacha-buttons .btn-gacha').filter({ hasText: '5れん' });
          await (native ? five.locator('input[switch]') : five).tap();
          const cards = page.locator('.gacha-batch-card');
          for (const card of await cards.all()) await fits(card, profile.viewport);
          await tap(cards.nth(3).locator('.gacha-batch-target'), native);
          await tap(cards.nth(0).locator('.gacha-batch-target'), native);
          await page.getByText('2 / 5 オープン').waitFor();
          const all = page.locator('.gacha-open-all');
          await fits(all, profile.viewport);
          await tap(all, native);
          await page.getByText('5れんの けっか').waitFor();
          assert.equal(await cards.locator('strong').count(), 5);
          for (const name of await cards.locator('strong').all()) await fits(name, profile.viewport);
          console.log(`${engine.name()} ${profile.viewport.width}×${profile.viewport.height} ${native ? 'switch' : 'vibrate'} OK`);
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
