// Run against npm run dev after npx playwright install chromium webkit.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, devices, webkit } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const screenshots = process.argv[3];
const profiles = [
  ['iPad (gen 7) landscape', 1024, 768, 7],
  ['iPhone 13', 390, 844, 4],
  ['iPhone SE', 375, 667, 4],
];

async function tap(locator) {
  // The app guards rapid consecutive taps.
  await locator.page().waitForTimeout(150);
  await locator.tap();
}

async function checkLayout(layout, label) {
  const issues = await layout.evaluate((root) => {
    const bounds = root.getBoundingClientRect();
    const epsilon = 1;
    const issues = [];
    const texts = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!node.textContent.trim() || parent.closest('svg')) continue;
      if (parent.closest('details:not([open])') && !parent.closest('summary')) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height) continue;
        if (rect.left < bounds.left - epsilon || rect.right > bounds.right + epsilon) issues.push(['horizontal', node.textContent]);
        for (let el = parent; el && el !== root; el = el.parentElement) {
          const style = getComputedStyle(el);
          const clip = el.getBoundingClientRect();
          if (style.overflowX === 'hidden' && (rect.left < clip.left - epsilon || rect.right > clip.right + epsilon)) {
            issues.push(['clipping', node.textContent]);
            break;
          }
          if (style.overflowY === 'hidden' && (rect.top < clip.top - epsilon || rect.bottom > clip.bottom + epsilon)) {
            issues.push(['clipping', node.textContent]);
            break;
          }
        }
        // Skip text outside the current scroll window when checking overlaps.
        const scroller = parent.closest('[data-scroll]');
        const visible = scroller?.getBoundingClientRect();
        if (!visible || (rect.top >= visible.top - epsilon && rect.bottom <= visible.bottom + epsilon)) {
          texts.push({ text: node.textContent, rect });
        }
      }
    }
    for (let i = 0; i < texts.length; i++) {
      const a = texts[i];
      for (const b of texts.slice(i + 1)) {
        const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const height = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (width > 2 && height > 4) issues.push(['overlap', a.text, b.text]);
      }
    }
    const header = root.querySelector('.party-header').getBoundingClientRect();
    const bgm = document.querySelector('.bgm-control').getBoundingClientRect();
    if (bgm.bottom > header.top && bgm.left < header.right) issues.push(['BGM overlap']);
    for (const el of root.querySelectorAll('header, footer, [data-scroll]')) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom > Math.min(innerHeight, bounds.bottom) + epsilon || rect.top < bounds.top - epsilon) issues.push(['outside stage', el.className]);
      if (el.scrollWidth > el.clientWidth) issues.push(['scroll width', el.className, el.scrollWidth, el.clientWidth]);
    }
    return issues;
  });
  assert.equal(issues.length, 0, `${label}: ${JSON.stringify(issues.slice(0, 12))}`);
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const [device, width, height, columns] of profiles) {
      const context = await browser.newContext({ ...devices[device], viewport: { width, height }, serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        await page.goto(url);
        await page.waitForFunction(() => window.useGame);
        const fixture = await page.evaluate(async () => {
          const { MONS } = await import('/src/data/monsters.ts');
          const { PARTY_POOL } = await import('/src/engine/party.ts');
          const { plusOf } = await import('/src/engine/fusion.ts');
          const { EQUIPMENT_CATALOG } = await import('/src/engine/shop.ts');
          const maxLength = Math.max(...Object.values(MONS).map(({ name }) => [...name].length));
          const longest = PARTY_POOL.filter((id) => [...MONS[id].name].length === maxLength);
          const boosted = longest.filter((id) => plusOf({ [id]: 5 }, id) === 5);
          const game = window.useGame;
          game.getState().choosePartner('fire');
          game.setState(({ save }) => ({ save: {
            ...save,
            medals: 12000,
            party: boosted.slice(0, 2),
            partnerStage: 3,
            reducedFx: true,
            bgmOn: false,
            divisionCelebrated: true,
            zukanComplete: true,
            stages: Object.fromEntries(Object.entries(save.stages).map(([key, stage]) => [key, { ...stage, bossDefeated: true, unlocked: true }])),
            collection: Object.fromEntries(PARTY_POOL.map((id) => [id, { count: 9, kizuna: 5, shiny: false }])),
            plus: Object.fromEntries(boosted.map((id) => [id, 5])),
            evoPoints: Object.fromEntries(longest.map((id) => [id, 100])),
            shop: { ...save.shop, owned: EQUIPMENT_CATALOG.map(({ id }) => id), equipment: {} },
          } }));
          game.getState().go('party');
          return { longest, boosted, maxLength, count: PARTY_POOL.length, names: Object.fromEntries(longest.map((id) => [id, MONS[id].name])) };
        });
        await page.evaluate(() => document.fonts.ready);
        const layout = page.locator('.party-layout');
        const view = `${engine.name()} ${width}×${height}`;
        const screenshot = async (name) => {
          if (screenshots) await page.screenshot({ path: join(screenshots, `${engine.name()}-${width}-${name}.png`) });
        };
        const roster = page.locator('.party-roster-scroll');
        const cards = roster.locator('.party-monster-card');
        assert.equal(await cards.count(), fixture.count);
        assert.equal(await roster.locator('.party-monster-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length), columns);
        const names = await cards.locator('.party-card-name').evaluateAll((elements) => elements.map((el) => ({
          name: el.textContent, width: el.clientWidth, scroll: el.scrollWidth, overflow: getComputedStyle(el).textOverflow,
        })));
        assert.ok(names.every(({ width, scroll, overflow }) => width > 0 && scroll <= width && overflow !== 'ellipsis'));
        for (const id of fixture.longest) {
          const card = roster.locator(`[data-monster-id="${id}"]`);
          await tap(card);
          assert.equal(await card.locator('.party-card-name').textContent(), fixture.names[id]);
          const bar = page.locator('.party-selection-bar');
          const name = await bar.locator('.party-selection-name').evaluate((el) => ({
            text: el.textContent, width: el.clientWidth, scroll: el.scrollWidth, overflow: getComputedStyle(el).textOverflow,
          }));
          assert.ok(name.width > 0 && name.scroll <= name.width && name.overflow !== 'ellipsis', JSON.stringify(name));
          assert.equal(name.text.trim(), fixture.names[id] + (fixture.boosted.includes(id) ? ' +5' : ''));
        }

        const longest = roster.locator(`[data-monster-id="${fixture.boosted.at(-1)}"]`);
        if (await longest.getAttribute('aria-pressed') === 'false') await tap(longest);
        await checkLayout(layout, view + ' roster');
        await screenshot('roster');
        await roster.evaluate((el) => { el.scrollTop = el.scrollHeight; });
        const end = await cards.last().evaluate((el) => {
          const roster = el.closest('[data-scroll]');
          const footer = document.querySelector('.party-selection-bar');
          const bounds = roster.getBoundingClientRect();
          const card = el.getBoundingClientRect();
          const name = el.querySelector('.party-card-name').getBoundingClientRect();
          const gap = bounds.bottom - card.bottom;
          return {
            height: roster.clientHeight, top: roster.scrollTop, gap: Math.round(gap * 10) / 10,
            fits: card.top >= bounds.top && gap >= 8 && card.bottom <= footer.getBoundingClientRect().top
              && card.bottom <= innerHeight && name.top >= card.top && name.bottom <= card.bottom,
            hit: el.contains(document.elementFromPoint(name.x + name.width / 2, name.y + name.height / 2)),
          };
        });
        assert.ok(end.fits && end.hit, JSON.stringify(end));
        await screenshot('roster-end');
        await tap(page.getByRole('button', { name: /つよさを みる/ }));
        assert.ok((await page.locator('.party-status-hero h2').textContent()).includes('+5'));
        await checkLayout(layout, view + ' status');
        await screenshot('status');
        await tap(page.getByRole('button', { name: /なかまに もどる/ }));
        assert.equal(await roster.evaluate((el) => el.scrollTop), end.top);
        await tap(page.getByRole('button', { name: /★・ならびかえ/ }));
        await checkLayout(layout, view + ' filter drawer');
        await tap(page.getByRole('button', { name: /★・ならびかえ/ }));
        await tap(page.getByRole('button', { name: /そうび・つよさ/ }));
        await checkLayout(layout, view + ' gear');
        await screenshot('gear');
        const gear = page.locator('.party-sub-scroll');
        await gear.evaluate((el) => { el.scrollTop = el.scrollHeight; });
        await checkLayout(layout, view + ' gear end');
        const lastGear = gear.locator('.shop-product').last();
        await tap(lastGear);
        assert.equal(await lastGear.getAttribute('aria-pressed'), 'true');
        await tap(lastGear);
        assert.equal(await lastGear.getAttribute('aria-pressed'), 'false');
        console.log(JSON.stringify({ engine: engine.name(), width, height, columns, names: names.length, longest: fixture.longest.length, plus5: fixture.boosted.length, maxLength: fixture.maxLength, rosterHeight: end.height, lastCardGap: end.gap }));
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
