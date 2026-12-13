// Run against npm run dev with Playwright Chromium installed.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const browser = await chromium.launch();

// The app's global input guard suppresses consecutive taps within 140 ms.
async function click(locator) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  await locator.click();
}

async function fits(page, selectors) {
  for (const [selector, parent] of selectors) {
    const geometry = await page.locator(selector).first().evaluate((el, outer) => {
      const rect = el.getBoundingClientRect();
      const bounds = outer ? el.closest(outer).getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      return {
        inBounds: rect.left >= Math.max(0, bounds.left) - 1 && rect.top >= Math.max(0, bounds.top) - 1
          && rect.right <= Math.min(innerWidth, bounds.right) + 1 && rect.bottom <= Math.min(innerHeight, bounds.bottom) + 1,
        readable: el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
      };
    }, parent);
    assert.deepEqual(geometry, { inBounds: true, readable: true }, selector);
  }
}

async function separate(page, selectors) {
  const boxes = await Promise.all(selectors.map((selector) => page.locator(selector).first().boundingBox()));
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    assert.ok(a, selectors[i]);
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      assert.ok(b, selectors[j]);
      const x = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const y = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      assert.ok(x <= 1 || y <= 1, `${selectors[i]} overlaps ${selectors[j]} by ${x} × ${y}`);
    }
  }
}

async function run(width, height) {
  if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} context `);
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} navigate `);
    await page.goto(url);
    await page.waitForFunction(() => window.useGame && window.gsap, null, { timeout: 8000 });
    await page.evaluate(() => {
      const game = window.useGame;
      game.getState().choosePartner('water');
      game.setState(({ save }) => ({ save: {
        ...save, currentDan: 5, partnerStage: 2, introDone: true, introDans: [5], reducedFx: true, bgmOn: false,
        stages: { ...save.stages, 5: { ...save.stages[5], unlocked: true, sugorokuNode: 'n5' } },
        collection: { koinobon: { count: 1, kizuna: 0, shiny: false, seen: true } },
        party: [],
        shop: { ...save.shop, owned: ['light-shield', 'life'], equipment: { shield: 'light-shield', charm: 'life' } },
      }, screen: 'quest' }));
    });

    if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} preview `);
    const preview = page.locator('.quest-main-btn.quest-wall-btn');
    const dialog = page.getByRole('dialog');
    const checkDialog = async () => {
      await click(preview);
      await dialog.waitFor();
      assert.match(await dialog.innerText(), /めやすパワー \d+/);
      assert.match(await dialog.innerText(), /チームパワー \d+/);
      await fits(page, [['.wall-dialog'], ['.wall-dialog .power-comparison', '.wall-dialog'], ['.wall-dialog-buttons', '.wall-dialog']]);
      await separate(page, ['.wall-dialog-top', '.wall-forecast', '.wall-dialog-buttons']);
    };
    if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} dialog `);
    await checkDialog();
    await click(dialog.locator('.wall-dialog-back'));

    await page.evaluate(() => {
      const game = window.useGame;
      game.setState(({ save }) => ({ save: { ...save, stages: { ...save.stages,
        5: { ...save.stages[5], bossUnlocked: true, wall3: true, wall6: true, sugorokuNode: 'n14' },
      } } }));
      window.gsap.globalTimeline.timeScale(3);
    });
    await checkDialog();
    await click(dialog.getByRole('button', { name: 'ちょうせん！', exact: true }));

    if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} battle `);
    const remaining = page.locator('.pips-lap');
    for (let left = 18; left > 0; left--) {
      await page.waitForFunction((text) => document.querySelector('.pips-lap')?.textContent === text, `あと ${left}もん`, { timeout: 12000 }).catch(async (error) => {
        throw new Error(`${width}×${height}, expected ${left} left, got ${await remaining.allTextContents()}, ${errors}`, { cause: error });
      });
      if (left === 18 || left === 9) {
        await fits(page, [['.pips-lap', '.pips']]);
        await separate(page, ['.btn-pause', '.pips-lap', '.pip']);
      }
      if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} question ${left}`);
      const choices = page.locator('.choice:not([disabled]):not(.choice-wait)');
      await choices.first().waitFor().catch(async (error) => {
        throw new Error(`${width}×${height}, ${left} left, ${await page.locator('.battle-banner').allTextContents()}, ${errors}`, { cause: error });
      });
      const nums = (await page.locator('.question-inner .q-num').allTextContents()).slice(0, 2).map(Number);
      const button = choices.getByText(String(nums[0] * nums[1]), { exact: true });
      if (left === 10) {
        await page.evaluate(() => { window.gsap.globalTimeline.timeScale(1); });
        const cutin = page.locator('.boss-rage-cutin');
        await Promise.all([cutin.waitFor(), click(button)]);
        assert.match(await cutin.innerText(), /ぬしが ほんきを だした！/);
        assert.match(await cutin.innerText(), /ほんきモード・のこり9もん！/);
        await fits(page, [['.boss-rage-cutin']]);
        await page.evaluate(() => { window.gsap.globalTimeline.timeScale(3); });
      } else {
        await click(button);
      }
    }

    if (process.env.KAKEMON_BROWSER_TRACE) console.log(`${width}×${height} result `);
    const advice = page.getByRole('region', { name: 'あいぼうの さくせん' });
    await advice.waitFor();
    const summary = await page.evaluate(() => window.useGame.getState().summary);
    assert.equal(summary.total, 18);
    assert.equal(summary.defeat.questionLimitReached, true);
    assert.equal(summary.challengerEarned, 1);
    assert.equal(await remaining.count(), 0);
    await fits(page, [['.result-title'], ['.defeat-advice'], ['.defeat-speech p', '.defeat-advice'], ['.defeat-advice button', '.defeat-advice'], ['.result-card']]);
    await separate(page, ['.result-title', '.result-challenge', '.defeat-advice', '.result-card']);
    assert.equal(await advice.getByRole('button').count(), 1);
    await click(advice.getByRole('button', { name: 'なかま', exact: true }));
    await page.locator('[data-screen="party"]').waitFor();
    assert.deepEqual(errors, []);
    console.log(`${width}×${height}: wall and boss dialog, countdown, rage, retreat and direct action passed`);
  } finally {
    await context.close();
  }
}

try {
  for (const [width, height] of [[1024, 768], [390, 844], [375, 667]]) await run(width, height);
} finally {
  await browser.close();
}
