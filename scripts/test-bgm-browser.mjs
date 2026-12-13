// Run against npm run dev after installing the Chromium and WebKit Playwright browsers.
import assert from 'node:assert/strict';
import { chromium, devices, webkit } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const profiles = [
  { ...devices['iPad (gen 7) landscape'], viewport: { width: 1024, height: 768 } },
  { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } },
  { ...devices['iPhone SE'], viewport: { width: 375, height: 667 } },
];

async function checkPosition(page, label, screen) {
  await page.locator('[data-screen="' + screen + '"] .screen').waitFor();
  const result = await page.locator('.bgm-control').evaluate((button) => {
    const b = button.getBoundingClientRect();
    const stage = document.querySelector('.stage').getBoundingClientRect();
    const overlap = (rect) => Math.min(b.right, rect.right, stage.right) > Math.max(b.left, rect.left, stage.left)
      && Math.min(b.bottom, rect.bottom, stage.bottom) > Math.max(b.top, rect.top, stage.top);
    const all = document.querySelectorAll('.stage button, .stage a, .stage input, .stage [role="button"]');
    const hits = [...all].filter((el) => getComputedStyle(el).visibility === 'visible' && overlap(el.getBoundingClientRect()))
      .map((el) => el.textContent.trim() || el.className);
    const walker = document.createTreeWalker(document.querySelector('.stage'), NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue.trim() || getComputedStyle(node.parentElement).visibility !== 'visible') continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some(overlap)) hits.push(node.nodeValue.trim());
    }
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return {
      button: [b.x, b.y, b.width, b.height],
      stageTop: stage.top,
      inBounds: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight,
      ownsHit: button.contains(hit),
      hits,
    };
  });
  assert(result.inBounds && result.ownsHit, label + ': ' + JSON.stringify(result));
  assert(result.button[2] >= 44 && result.button[3] >= 44, label + ': ' + JSON.stringify(result));
  assert(result.stageTop >= result.button[1] + result.button[3], label + ': ' + JSON.stringify(result));
  assert.deepEqual(result.hits, [], label);
  return result;
}

async function visit(page, screen) {
  await page.evaluate(async (screen) => {
    const game = window.useGame;
    if (screen === 'battle') {
      game.getState().startBattle('adventure', { kind: 'quest', tile: 1 });
    } else if (screen === 'result') {
      const { createBattle } = await import('/src/engine/battle.ts');
      const questions = Array.from({ length: 12 }, (_, i) => ({
        a: 1, b: i % 9 + 1, op: 'mul', answer: i % 9 + 1, choices: [i % 9 + 1, 10, 11],
      }));
      const plan = { questions, enemies: [{ hp: 10, attack: 1 }], attackEvery: 3 };
      const state = createBattle('adventure', plan);
      const results = questions.map(({ b }) => ({ b, firstTryCorrect: true, usedHint: false }));
      game.getState().completeBattle({
        ...state, results, finished: true, won: true, maxCombo: 12, cleared: 1, medalsEarned: 18,
      }, 60);
    } else {
      game.getState().go(screen);
    }
  }, screen);
  await page.locator('[data-screen="' + screen + '"] .screen').waitFor();
}

for (const [name, browserType] of [['Chromium', chromium], ['WebKit', webkit]]) {
  const browser = await browserType.launch();
  try {
    for (const profile of profiles) {
      const context = await browser.newContext(profile);
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(url);
        await page.waitForFunction(() => !!window.useGame);
        const bgm = page.locator('.bgm-control');
        const measured = [];
        const measure = async (label, screen = label) => {
          const geometry = await checkPosition(page, label, screen);
          measured.push(label);
          return geometry;
        };

        const geometry = await measure('title');
        await page.locator('.title-start').tap();
        await page.getByRole('dialog', { name: '🎵 おんがくを ならす？' }).waitFor();
        await measure('first prompt', 'title');
        const enable = profile.viewport.width === 390;
        const choice = page.getByRole('button', { name: enable ? '🎵 ならす！' : '🔇 おとなしで あそぶ', exact: true });
        await choice.tap();
        await measure('choose');
        assert.equal(await bgm.getAttribute('aria-pressed'), String(enable));
        assert.equal(await page.evaluate(() => window.useGame.getState().save.bgmAsked), true);
        await page.evaluate(() => {
          const game = window.useGame;
          game.getState().choosePartner('fire');
          game.setState(({ save }) => ({
            save: { ...save, medals: 900, dice: 3, reducedFx: true, shop: { ...save.shop, legacyAccess: true } },
          }));
        });
        await measure('intro');
        await page.evaluate(() => window.useGame.getState().finishIntro());
        await measure('home');

        for (const screen of ['map', 'quest', 'battle', 'result', 'evolve', 'gacha', 'party', 'fusion', 'shop', 'zukan']) {
          await visit(page, screen);
          if (screen === 'battle') await page.locator('.choice:not(:disabled)').first().waitFor();
          if (screen === 'result') await page.locator('.result-title').waitFor();
          await measure(screen);
        }
        await visit(page, 'title');
        const logo = await page.locator('.title-logo').boundingBox();
        await page.mouse.move(logo.x + logo.width / 2, logo.y + logo.height / 2);
        await page.mouse.down();
        await page.getByRole('heading', { name: '保護者メニュー' }).waitFor();
        await page.mouse.up();
        if (profile.viewport.width < profile.viewport.height) {
          await page.getByRole('button', { name: '定着・設定' }).tap();
          // The title's long-press release can count as the previous click.
          const settingsTab = page.getByRole('button', { name: '定着・設定' });
          if (await settingsTab.getAttribute('aria-pressed') === 'false') {
            await page.waitForTimeout(150);
            await settingsTab.tap();
          }
        }
        const slider = page.getByRole('slider', { name: 'BGMのおおきさ' });
        await slider.scrollIntoViewIfNeeded();
        assert.equal(await slider.inputValue(), '60');
        await slider.press('ArrowRight');
        assert.equal(await slider.inputValue(), '61');
        await measure('parent settings', 'title');
        await page.getByRole('button', { name: 'とじる', exact: true }).click();

        await bgm.tap();
        assert.equal(await bgm.getAttribute('aria-pressed'), String(!enable));
        await page.reload();
        assert.equal(await bgm.getAttribute('aria-pressed'), String(!enable));
        assert.equal(await page.evaluate(() => window.useGame.getState().save.bgmVolume), .61);
        await page.locator('.title-start').tap();
        await page.locator('[data-screen="home"]').waitFor();
        assert.equal(await page.locator('.bgm-dialog').count(), 0);
        assert.deepEqual(errors, []);
        console.log(name + ' ' + profile.viewport.width + '×' + profile.viewport.height
          + ' | ' + measured.join(', ') + ' | button ' + geometry.button.join(', ') + ' | stage top ' + geometry.stageTop);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
