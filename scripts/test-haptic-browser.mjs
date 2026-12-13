// Run against npm run dev after npx playwright install chromium webkit.
import assert from 'node:assert/strict';
import { chromium, webkit, devices } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const sizes = [
  { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
  { ...devices['iPhone SE'], viewport: { width: 375, height: 667 } },
  { ...devices['iPad (gen 7) landscape'], viewport: { width: 1024, height: 768 } },
];
const controls = {
  battle: ['.btn-special-ready:not(:disabled)', '.choice:not(.choice-wait):not(:disabled)'],
  gacha: ['.gacha-screen .btn-gacha'],
  quest: ['.quest-main-btn.btn-ready'],
};

async function open(browser, profile, native) {
  const context = await browser.newContext({ ...profile, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(({ native }) => {
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { configurable: true, value: 5 });
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: native ? undefined : () => true });
    Math.random = () => 0.42;
    window.gameActivations = [];
    document.addEventListener('click', (event) => {
      if (event.target.matches('[data-haptic-switch]')) {
        window.gameActivations.push([event.isTrusted, event.target.checked]);
      }
    }, true);
    document.addEventListener('input', (event) => {
      if (event.target.matches('[data-haptic-switch]')) {
        window.gameActivations.push(['input', event.target.checked]);
      }
    }, true);
  }, { native });
  await page.goto(url);
  await page.waitForFunction(() => !!window.useGame);
  await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' });
  await page.evaluate(() => {
    const game = window.useGame;
    game.getState().choosePartner('fire');
    game.setState(({ save }) => ({
      save: { ...save, reducedFx: false, medals: 900, dice: 3, powerUp: true },
    }));
    window.gameCalls = { dice: 0, gacha: 0 };
    for (const [key, name] of [['rollSugorokuDice', 'dice'], ['drawGacha', 'gacha']]) {
      const run = game.getState()[key];
      game.setState({ [key]: (...args) => { window.gameCalls[name]++; return run(...args); } });
    }
  });
  return { context, page };
}

async function onScreen(page, screen) {
  await page.evaluate((screen) => {
    const game = window.useGame.getState();
    if (screen === 'battle') game.startBattle('adventure', { kind: 'quest', tile: 1 });
    else game.go(screen);
  }, screen);
}

async function box(locator) {
  return locator.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    const content = Array.from(node.childNodes)
      .filter((child) => child.nodeType !== Node.COMMENT_NODE && child.nodeName !== 'INPUT')
      .filter((child) => child.nodeType !== Node.TEXT_NODE || child.textContent.trim())
      .map((child) => {
        const range = document.createRange();
        range.selectNode(child);
        const rect = range.getBoundingClientRect();
        return [rect.x - bounds.x, rect.y - bounds.y, rect.width, rect.height];
      });
    return {
      frame: [bounds.x, bounds.y, bounds.width, bounds.height, getComputedStyle(node).borderRadius],
      content,
    };
  });
}

async function tap(page, locator, native) {
  if (native) {
    const switchInput = locator.locator('input[switch]');
    const [x, y] = await locator.evaluate((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    });
    assert.equal(await switchInput.evaluate((input, [x, y]) => document.elementFromPoint(x, y) === input, [x, y]), true);
    const checked = await switchInput.evaluate((input) => input.checked);
    await page.evaluate(() => { window.gameActivations = []; });
    await switchInput.tap();
    assert.deepEqual(await page.evaluate(() => window.gameActivations), [[true, !checked], ['input', !checked]]);
  } else {
    assert.equal(await locator.evaluate((node) => node.tagName), 'BUTTON');
    await locator.tap();
  }
}

for (const engine of [webkit, chromium]) {
  const browser = await engine.launch();
  try {
    for (const profile of sizes) {
      const ios = await open(browser, profile, true);
      const fallback = await open(browser, profile, false);
      try {
        for (const [screen, selectors] of Object.entries(controls)) {
          for (const { page } of [ios, fallback]) await onScreen(page, screen);
          for (const selector of selectors) {
            const left = ios.page.locator(selector).first();
            const right = fallback.page.locator(selector).first();
            await Promise.all([left.waitFor(), right.waitFor()]);
            const [a, b] = await Promise.all([box(left), box(right)]);
            const description = `${engine.name()} ${screen} ${selector}`;
            assert.deepEqual(a.frame, b.frame, `${description} button bounds and radius`);
            assert.equal(a.content.length, b.content.length, `${description} visible children`);
            for (const [index, rect] of a.content.entries()) {
              for (const [axis, value] of rect.entries()) {
                assert.ok(Math.abs(value - b.content[index][axis]) < 1, `${description} content ${rect} vs ${b.content[index]}`);
              }
            }
            for (const [page, locator, native] of [[ios.page, left, true], [fallback.page, right, false]]) {
              await tap(page, locator, native);
              if (selector.startsWith('.btn-special-ready')) await page.locator('.btn-special-armed').waitFor();
              if (selector.startsWith('.choice')) await page.locator('.choice-picked').waitFor();
              if (screen !== 'battle') {
                const key = screen === 'quest' ? 'dice' : 'gacha';
                assert.equal(await page.evaluate((key) => window.gameCalls[key], key), 1);
              }
            }
          }
        }
        console.log(`${engine.name()} ${profile.viewport.width}×${profile.viewport.height}: trusted taps, actions and matching bounds`);
      } finally {
        await Promise.all([ios.context.close(), fallback.context.close()]);
      }
    }
  } finally {
    await browser.close();
  }
}
