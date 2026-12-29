import { expect, test, type Locator } from '@playwright/test';
import { join } from 'node:path';
import { freshSave } from '../src/store/saveData';
import { initialMastery } from '../src/engine/mastery';

async function tap(target: Locator) {
  await target.page().waitForTimeout(180); // The app guards against double taps across screens.
  await target.click();
}

test('ひらめきの式えらびと、7×8のヒントで5と3のまとまりを表示する', async ({ page }, testInfo) => {
  const save = freshSave();
  const mastery = initialMastery();
  for (const fact of Object.values(mastery)) Object.assign(fact, { level: 2, seen: 3, correct: 3 });
  Object.assign(save, { currentDan: 7, partner: 'fire', introDone: true, introDans: [7], sessionCount: 12,
    bgmAsked: true, bgmOn: false, sfxOn: false, reducedFx: true, sansuMode: 'off', upwardInvites: false });
  Object.assign(save.stages[7], { unlocked: true, adventureStarted: true });
  save.masteryByDan[7] = mastery;
  await page.addInitScript((initial) => localStorage.setItem('kakemon-phase0-save', JSON.stringify({ state: { save: initial }, version: 1 })), save);
  await page.goto('/');
  await page.getByRole('button', { name: 'つづきから', exact: true }).click();
  await expect(page.locator('.home-screen')).toBeVisible();
  await tap(page.locator('.btn-adventure'));
  await tap(page.getByRole('button', { name: /^7のだん / }));
  await expect(page.locator('.quest-screen')).toBeVisible();
  await page.evaluate(() => {
    let seed = 91;
    Math.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
  });
  await tap(page.getByRole('button', { name: /^ぼうけん（12もん）/ }));

  const panel = page.locator('.question-panel');
  const activeChoices = page.locator('.choice:not(.choice-wait):enabled');
  const screenshot = (name: string) => page.screenshot({
    path: process.env.KAKEMON_SCREENSHOTS ? join(process.env.KAKEMON_SCREENSHOTS, name) : testInfo.outputPath(name),
    animations: 'disabled',
  });
  let operation = false, blocks = false;
  const fitting = async () => expect(await panel.evaluate(el => ({
    promptFits: el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
    choicesFit: [...document.querySelectorAll('.choice')].every(choice => choice.scrollWidth <= choice.clientWidth + 1),
  }))).toEqual({ promptFits: true, choicesFit: true });

  for (let turn = 0; turn < 12; turn++) {
    await expect(activeChoices).toHaveCount(3);
    const prompt = await panel.innerText();
    const nums = prompt.match(/\d+/g)!.map(Number);
    if (prompt.includes('りんご')) {
      operation = true;
      await fitting();
      await screenshot('kakemon-bridge-question.png');
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(activeChoices).toHaveCount(3);
      await fitting();
      await page.setViewportSize({ width: 1024, height: 768 });
      await tap(activeChoices.and(page.getByRole('button', { name: `${nums[1]} × ${nums[2]}`, exact: true })));
      await expect(page.getByText('ひらめき アタック！', { exact: true }).first()).toBeVisible();
    } else if (!prompt.includes('ひらめき') && nums[0] === 7 && nums[1] === 8) {
      blocks = true;
      await tap(page.getByRole('button', { name: 'ヒント', exact: true }));
      const hint = page.locator('.hint-card');
      await expect(hint).toContainText('7×5 と 7×3 に わける');
      await expect(hint.locator('.block-row')).toHaveCount(8);
      await expect(hint.locator('.block')).toHaveCount(56);
      await screenshot('kakemon-block-5plus.png');
      await tap(activeChoices.and(page.getByRole('button', { name: '56', exact: true })));
    } else {
      const solution = prompt.includes('ひらめき') ? nums[1] / nums[0] : nums[0] * nums[1];
      await tap(activeChoices.and(page.getByRole('button', { name: String(solution), exact: true })));
    }
    if (operation && blocks) break;
    await expect(activeChoices).toHaveCount(0);
  }
  expect({ operation, blocks }).toEqual({ operation: true, blocks: true });
});
