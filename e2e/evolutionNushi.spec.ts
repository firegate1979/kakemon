import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { join } from 'node:path';
import { freshSave } from '../src/store/saveData';

const savedMon = (count: number) => ({ count, seen: true, shiny: false, kizuna: 0 });

async function open(page: Page, overrides: Partial<ReturnType<typeof freshSave>>) {
  const save = { ...freshSave(), partner: 'fire' as const, introDone: true, introDans: [1], bgmAsked: true, bgmOn: false,
    sfxOn: false, reducedFx: true, ...overrides };
  await page.addInitScript((initial) => localStorage.setItem('kakemon-phase0-save',
    JSON.stringify({ state: { save: initial }, version: 1 })), save);
  await page.goto('/');
  await page.getByRole('button', { name: 'つづきから', exact: true }).click();
  await expect(page.locator('.home-screen')).toBeVisible();
}

async function capture(page: Page, testInfo: TestInfo, filename: string) {
  const directory = process.env.KAKEMON_RELEASE_SCREENSHOTS;
  await page.screenshot({ path: directory ? join(directory, filename) : testInfo.outputPath(filename), animations: 'disabled' });
}

test('chooses three spares, shows one evolution gauge and evolves with a fourth spare', async ({ page }, testInfo) => {
  await open(page, { collection: { koinobon: savedMon(2), tebukuron: savedMon(4) }, plus: { koinobon: 1 } });
  await page.waitForTimeout(180);
  await page.locator('.btn-fusion').click();
  await expect(page.locator('.fusion-screen')).toBeVisible();
  await page.waitForTimeout(180);
  await page.getByRole('button', { name: /^コイノボン（/ }).click();
  const spare = page.getByRole('button', { name: /^テブクロン（/ });
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(180); // Allow the app's accidental double-tap guard to clear.
    await spare.click();
  }
  await expect(spare).toBeDisabled();
  await expect(page.locator('.fusion-gauge')).toHaveCount(1);
  await expect(page.locator('.fusion-gauge')).toContainText('あと 60pt で しんか！');
  await expect(page.locator('.fusion-slot-mat')).toContainText('3 / 12ひき');
  await capture(page, testInfo, 'kakemon-evolution-direct.png');
  await page.waitForTimeout(180);
  await page.getByRole('button', { name: /^コイノボン（/ }).click();
  await expect(page.locator('.fusion-gauge')).toContainText('しんか できる！');
  const evolve = page.getByRole('button', { name: 'ながおしで しんか' });
  await evolve.hover();
  await page.mouse.down();
  try {
    await expect(page.locator('.fusion-anim')).toBeVisible();
  } finally {
    await page.mouse.up();
  }
  await expect(page.locator('.fusion-anim-text')).toContainText('リュウセイ');
  const collection = await page.evaluate(() => JSON.parse(localStorage.getItem('kakemon-phase0-save')!).state.save.collection);
  expect(collection).toMatchObject({ koinobon: { count: 1 }, tebukuron: { count: 1 }, ryusei: { count: 1 } });
});

test('shows the owned guard advice after an actual 8-times-table boss HP defeat', async ({ page }, testInfo) => {
  const { stages } = freshSave();
  Object.assign(stages[7], { unlocked: true, bossDefeated: true });
  Object.assign(stages[8], { unlocked: true, bossUnlocked: true, wall3: true, wall6: true });
  await open(page, { stages, currentDan: 8, introDans: [7, 8],
    party: ['rocchi', 'hachibon'], collection: { hachibon: savedMon(1) } });
  await page.evaluate(async () => {
    const { useGame } = await import('/src/store/gameStore.ts');
    const { seededRng } = await import('/src/engine/rng.ts');
    const { buildWall, NUSHI_TILE } = await import('/src/engine/wall.ts');
    const { answer, createBattle, currentQuestion } = await import('/src/engine/battle.ts');
    const { teamStats } = await import('/src/engine/party.ts');
    const { save, startBattle } = useGame.getState();
    startBattle('boss', { kind: 'wall', tile: NUSHI_TILE });
    const team = teamStats(save.party, save.partnerStage, undefined, 'ほのお', 8);
    let battle = createBattle('boss', buildWall(seededRng(17), { dan: 8, tile: NUSHI_TILE }), team);
    while (!battle.finished) {
      battle = answer(battle, currentQuestion(battle).answer, { elapsedMs: 7000, quickThresholdMs: 4000 }).state;
    }
    useGame.getState().completeBattle(battle, 70);
  });
  const advice = page.getByRole('region', { name: 'あいぼうの さくせん' });
  await expect(advice).toContainText('げんきが なくなった！');
  await expect(advice).toContainText('くさの ナナッチを いれよう！');
  await capture(page, testInfo, 'kakemon-dan8-defeat-advice.png');
  await advice.getByRole('button', { name: 'なかまに いれる' }).click();
  await expect(page.locator('.party-screen')).toBeVisible();
});
