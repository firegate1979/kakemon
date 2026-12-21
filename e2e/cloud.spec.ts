import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { fakeCloud } from '../src/cloud/fakeServer';
import { freshSave, type SaveData } from '../src/store/saveData';

// Two iPads (two browser contexts = two storages) and one family cloud. The
// Worker is the in-memory protocol fake, routed at the real public origin.
const ORIGIN = 'https://mojikazu-family-woff.kichijoji-osaki-clinic.workers.dev';
const KEY = 'kakemon-phase0-save';
const SHOTS = process.env.CLOUD_SHOTS_DIR;
type Cloud = ReturnType<typeof fakeCloud>;
declare global { interface Window { game: { getState(): { save: SaveData; screen: string }; setState(p: object): void } } }

async function ipad(browser: Browser, cloud: Cloud, baseURL: string, seed?: SaveData) {
  const ctx = await browser.newContext({ ...devices['iPad Mini landscape'], viewport: { width: 1024, height: 768 }, baseURL });
  await ctx.route(ORIGIN + '/**', async (route) => {
    const req = route.request();
    const cors = { 'access-control-allow-origin': new URL(baseURL).origin, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>LINE WORKS (test)</p>' });
    const url = new URL(req.url());
    if (url.pathname.startsWith('/sync/v1/')) return route.fulfill({ status: 404, headers: cors }); // v1 link not paired here
    try {
      const res = await cloud.fetch(req.url(), { method: 'POST', headers: req.headers(), body: req.postData() ?? '' });
      const text = await res.text();
      return route.fulfill({ status: res.status, headers: { ...cors, 'content-type': 'application/json' }, body: text });
    } catch { return route.abort('internetdisconnected'); }
  });
  const base = { ...freshSave(), bgmAsked: true };
  await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { if (v) localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } },
    [KEY, seed ? JSON.stringify({ state: { save: { ...base, ...seed } }, version: 1 }) : ''] as const);
  const page = await ctx.newPage();
  await page.goto('./');
  await page.evaluate(async () => { window.game = (await import('/src/store/gameStore.ts')).useGame; });
  return { ctx, page };
}
const save = (p: Page) => p.evaluate(() => window.game.getState().save);
const screen = (p: Page) => p.evaluate(() => window.game.getState().screen);
const resume = (p: Page) => p.evaluate(() => window.dispatchEvent(new Event('pageshow')));
const doc = (c: Cloud) => c.slots.get('kake')?.doc as Partial<SaveData> | undefined;
/** A finished battle / purchase, committed through the real store (persist → localStorage → push). */
const commit = (p: Page, patch: string) => p.evaluate((f) => {
  const s = window.game.getState().save;
  window.game.setState({ save: { ...s, ...(new Function('s', 'return ' + f))(s) } });
}, patch);

/** A child's tap: the iPad input guard drops taps < 140 ms apart, so pause like a hand does. */
async function tap(l: Locator) { await l.page().waitForTimeout(250); await l.click(); }

async function login(page: Page, cloud: Cloud) {
  await expect(page.locator('.title-logo')).toBeVisible();
  for (let i = 0; i < 5; i++) await page.locator('.title-logo').dispatchEvent('pointerdown');
  await tap(page.getByRole('button', { name: '家族レポート' }));
  const panel = page.getByTestId('cloud-panel');
  await expect(panel).toHaveAttribute('data-cloud-status', 'none');
  const popup = page.context().waitForEvent('page');
  await tap(page.getByTestId('cloud-login'));
  await popup;
  await expect(panel).toHaveAttribute('data-cloud-status', 'pending');
  cloud.approveAll();                                    // parent taps 「この端末をログインする」 in LINE WORKS
  await tap(page.getByTestId('cloud-check'));
  await expect(panel).toHaveAttribute('data-cloud-status', 'active');
  return panel;
}

test('2 iPads: かけモン continues on the other iPad, and offline play on both converges', async ({ browser, baseURL }) => {
  test.setTimeout(240000);
  const cloud = fakeCloud(ORIGIN);
  const played: Partial<SaveData> = { partner: 'fire' as SaveData['partner'], introDans: [1], medals: 30, totalMedals: 30, sessionCount: 3, bgmVolume: 0.2 };
  const A = await ipad(browser, cloud, baseURL!, { ...freshSave(), ...played });
  const panel = await login(A.page, cloud);
  await expect.poll(() => doc(cloud)?.medals, { timeout: 15000 }).toBe(30);
  if (SHOTS) await panel.screenshot({ path: `${SHOTS}/kake-panel.png` });
  await tap(A.page.getByRole('button', { name: 'とじる' }).first());

  // iPad B is new: logging in brings the adventure, 「つづきから」 pulls once more
  const B = await ipad(browser, cloud, baseURL!);
  await expect(B.page.getByRole('button', { name: 'はじめる' })).toBeVisible();
  await login(B.page, cloud);
  await expect.poll(async () => (await save(B.page)).medals, { timeout: 15000 }).toBe(30);
  await tap(B.page.getByRole('button', { name: 'とじる' }).first());
  await expect(B.page.getByRole('button', { name: 'つづきから' })).toBeVisible();
  await tap(B.page.getByRole('button', { name: 'つづきから' }));
  await tap(B.page.getByRole('button', { name: '🔇 おとなしで あそぶ' }));  // a new iPad asks about music first
  await expect(B.page.getByTestId('cloud-loading')).toHaveText(/つづきを よみこみちゅう/);
  await expect(B.page.getByTestId('cloud-loading')).toHaveCount(0, { timeout: 5000 });
  await expect.poll(() => screen(B.page)).not.toBe('title');
  const b0 = await save(B.page);
  expect(b0).toMatchObject({ medals: 30, totalMedals: 30, sessionCount: 3 });
  expect(b0.bgmVolume).not.toBe(0.2);                     // sound settings stay on each iPad

  // B wins a battle → pushed; A comes back to the app and continues from B
  await commit(B.page, '({medals: s.medals + 15, totalMedals: s.totalMedals + 15, sessionCount: s.sessionCount + 1})');
  await expect.poll(() => doc(cloud)?.medals, { timeout: 15000 }).toBe(45);
  await resume(A.page);
  await expect.poll(async () => (await save(A.page)).medals, { timeout: 15000 }).toBe(45);
  expect((await save(A.page)).sessionCount).toBe(4);

  // both offline: A buys a stick for 20 medals, B wins 10 more → 45 − 20 + 10
  cloud.setMode('offline');
  await commit(A.page, '({medals: s.medals - 20, shop: {...s.shop, owned: [...s.shop.owned, "stick"]}})');
  await commit(B.page, '({medals: s.medals + 10, totalMedals: s.totalMedals + 10, sessionCount: s.sessionCount + 1})');
  await A.page.waitForTimeout(1000);
  cloud.setMode('v2');
  for (const p of [A.page, B.page, A.page]) { await resume(p); await p.waitForTimeout(800); }
  for (const p of [A.page, B.page]) {
    await expect.poll(async () => (await save(p)).medals, { timeout: 15000 }).toBe(35);
    const s = await save(p);
    expect(s.totalMedals).toBe(55);
    expect(s.sessionCount).toBe(5);
    expect(s.shop.owned).toContain('stick');
    expect(s.familyResetEpoch).toBe(0);
  }
  for (const p of cloud.pushes) expect(p.doc).not.toHaveProperty('bgmVolume');
  await A.ctx.close();
  await B.ctx.close();
});

test('cloud badge next to 「おうちのひと」: not logged in → tap → waiting → approved by itself → local play uploaded', async ({ browser, baseURL }) => {
  const cloud = fakeCloud(ORIGIN);
  // Played on this home-screen app only (never logged in): must reach the cloud the moment it logs in.
  const A = await ipad(browser, cloud, baseURL!, { ...freshSave(), partner: 'fire' as SaveData['partner'], introDans: [1], medals: 12, totalMedals: 12, sessionCount: 2 });
  const badge = A.page.getByTestId('cloud-badge');
  await expect(badge).toHaveAttribute('data-cloud-badge', 'off');
  await expect(badge).toHaveText(/クラウド未ログイン/);
  await expect(badge).toBeInViewport();
  if (SHOTS) { await A.page.waitForTimeout(1200); await A.page.screenshot({ path: `${SHOTS}/kake-badge-title-off.png` }); }
  const popup = A.page.context().waitForEvent('page');
  await tap(badge);
  await (await popup).close();
  await expect(badge).toHaveAttribute('data-cloud-badge', 'pending');
  await expect(badge).toHaveText(/ログイン承認待ち/);
  if (SHOTS) { await A.page.waitForTimeout(1200); await A.page.screenshot({ path: `${SHOTS}/kake-badge-title-pending.png` }); }
  cloud.approveAll();                                    // approved in Safari / LINE WORKS: no button press here
  await expect(badge).toHaveAttribute('data-cloud-badge', 'ok', { timeout: 10000 });
  await expect(badge).toHaveText(/同期OK/);
  await expect.poll(() => doc(cloud)?.medals, { timeout: 15000 }).toBe(12);
  if (SHOTS) { await A.page.waitForTimeout(1200); await A.page.screenshot({ path: `${SHOTS}/kake-badge-title-ok.png` }); }
  await A.page.evaluate(() => window.game.setState({ screen: 'home' }));
  await expect(A.page.getByTestId('cloud-badge')).toHaveText(/同期OK/);
  await expect(A.page.getByTestId('cloud-badge')).toBeInViewport();
  if (SHOTS) { await A.page.waitForTimeout(1200); await A.page.screenshot({ path: `${SHOTS}/kake-badge-home-ok.png` }); }
  // a result / map screen push: no calm screen needed
  await A.page.evaluate(() => window.game.setState({ screen: 'result' }));
  await commit(A.page, '({medals: s.medals + 5, totalMedals: s.totalMedals + 5})');
  await expect.poll(() => doc(cloud)?.medals, { timeout: 15000 }).toBe(17);
  await A.ctx.close();
});

test('cloud badge on the home screen while not logged in', async ({ browser, baseURL }) => {
  const cloud = fakeCloud(ORIGIN);
  const A = await ipad(browser, cloud, baseURL!, { ...freshSave(), partner: 'fire' as SaveData['partner'], introDans: [1] });
  await A.page.evaluate(() => window.game.setState({ screen: 'home' }));
  const badge = A.page.getByTestId('cloud-badge');
  await expect(badge).toHaveAttribute('data-cloud-badge', 'off');
  await expect(badge).toBeInViewport();
  if (SHOTS) { await A.page.waitForTimeout(1200); await A.page.screenshot({ path: `${SHOTS}/kake-badge-home-off.png` }); }
  await A.ctx.close();
});
