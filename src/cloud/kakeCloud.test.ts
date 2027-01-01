// @vitest-environment node
// かけモン ⇄ family cloud: iPad A → B hand-off, offline play on both iPads
// (currencies spent on one, earned on the other), CAS loser, v1 upgrade and the
// numbers-only daily card.
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { CloudSave } from './client';
import { fakeCloud } from './fakeServer';
import { kakeAdapter, kakeCard, kakeManifest } from './kakeCloud';
import { committedSave, dayLabel, localSaveKey } from '../family/project';
import { freshSave, type SaveData } from '../store/saveData';
import { fuse, fusionPoints } from '../engine/fusion';
import { buildAdventure, resultsByDan } from '../engine/session';
import { recordReviewCare } from '../engine/reviewCare';
import { initialMastery, applyResults } from '../engine/mastery';
import { seededRng } from '../engine/rng';
import { recordZpd } from '../engine/zpd';
import type { Question, QuestionResult } from '../engine/types';

const ORIGIN = 'https://family.test';
const envelope = (save: SaveData) => JSON.stringify({state: {save}, version: 1});
function ipad(cloud: ReturnType<typeof fakeCloud>, opts: {calm?: () => boolean} = {}) {
  const rows = new Map<string, string>();
  const storage = {getItem: (k: string) => rows.get(k) ?? null, setItem: (k: string, v: string) => void rows.set(k, v)};
  const applied: SaveData[] = [];
  const adapter = kakeAdapter({
    safe: opts.calm ?? (() => true),
    apply: (s, e) => { rows.set(localSaveKey, e); applied.push(s); return true; },
  }, storage, ORIGIN);
  const client = new CloudSave(adapter, cloud.origin, {indexedDB: new IDBFactory(), fetch: cloud.fetch});
  return {
    client, adapter, rows, applied,
    get save() { return committedSave(rows.get(localSaveKey) ?? null); },
    play(fn: (s: SaveData) => SaveData) { rows.set(localSaveKey, envelope(fn(this.save))); client.committed('kake'); },
    async login() { await client.login(); cloud.approveAll(); expect(await client.checkLogin()).toBe(true); },
  };
}
const q = (a: number, b: number, op: Question['op'] = 'mul'): Question =>
  ({a, b, op, answer: op === 'div' ? a / b : a * b, choices: [], zpdLevel: 0} as unknown as Question);
const res = (b: number, ok: boolean, op: Question['op'] = 'mul'): QuestionResult =>
  ({b, op, firstTryCorrect: ok, usedHint: false} as unknown as QuestionResult);
const today = dayLabel(new Date());

describe('かけモン family cloud', () => {
  it('continues on iPad B what was played on iPad A; sound settings stay on each iPad', async () => {
    const cloud = fakeCloud(ORIGIN);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play(s => ({...s, partner: 'fire' as SaveData['partner'], medals: 30, totalMedals: 30, sessionCount: 3, bgmVolume: 0.1,
      stages: {...s.stages, 2: {unlocked: true, bossUnlocked: false, bossDefeated: false}}}));
    expect((await a.client.sync('kake')).state).toBe('synced');
    b.rows.set(localSaveKey, envelope({...freshSave(), bgmVolume: 0.9}));
    const r = await b.client.syncBeforeStart('kake', 1500);
    expect(r).toMatchObject({state: 'synced', changed: true, timedOut: false});
    expect(b.save).toMatchObject({medals: 30, totalMedals: 30, sessionCount: 3, bgmVolume: 0.9});
    expect(b.save.stages[2].unlocked).toBe(true);
    expect(b.save.familyResetEpoch).toBe(0);            // a cloud merge is never a reset
    for (const p of cloud.pushes) expect(p.doc).not.toHaveProperty('bgmVolume');
  });

  it('offline on both iPads: spent medals stay spent, earned ones add, unlocks and monsters are kept', async () => {
    const cloud = fakeCloud(ORIGIN);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play(s => ({...s, medals: 50, totalMedals: 50, collection: {slime: {count: 2, kizuna: 1, shiny: false}}}));
    await a.client.sync('kake'); await b.client.sync('kake');
    cloud.setMode('offline');
    // A buys equipment for 20 medals and fuses one slime away; B wins 15 medals and meets a new monster
    a.play(s => ({...s, medals: 30, shop: {...s.shop, owned: [...s.shop.owned, 'stick' as never]},
      collection: {...s.collection, slime: {...s.collection.slime, count: 1, kizuna: 3}}}));
    b.play(s => ({...s, medals: 65, totalMedals: 65, sessionCount: s.sessionCount + 1,
      collection: {...s.collection, bat: {count: 1, kizuna: 0, shiny: true}},
      zpd: recordZpd(s.zpd, [q(7, 8)], [res(8, true)], today)}));
    expect((await a.client.sync('kake')).state).toBe('offline');
    cloud.setMode('v2');
    await a.client.sync('kake'); await b.client.sync('kake'); await a.client.sync('kake');
    for (const d of [a, b]) {
      const s = d.save;
      expect(s.medals).toBe(45);                      // 50 − 20 + 15
      expect(s.totalMedals).toBe(65);
      expect(s.sessionCount).toBe(1);
      expect(s.shop.owned).toContain('stick');
      expect(s.collection.slime).toMatchObject({count: 1, kizuna: 3});
      expect(s.collection.bat).toMatchObject({count: 1, shiny: true});
      expect(s.zpd.days[today]).toMatchObject({answered: 1, independent: 1});
    }
    expect(kakeManifest(a.save)).toEqual(kakeManifest(b.save));
  });

  it('keeps the legacy evolution credit through sync, spends it once, and preserves a zero balance', async () => {
    const cloud = fakeCloud(ORIGIN);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    a.play(s => ({ ...s, collection: { hitoden: { count: 1, kizuna: 2, shiny: true } },
      party: ['hitoden'], plus: { hitoden: 1 }, evoPoints: { hitoden: 30 } }));
    await a.client.sync('kake');
    await b.client.sync('kake');
    expect(fusionPoints(b.save.evoPoints, b.save.plus, b.save.directEvoPoints ?? {}, 'hitoden')).toBe(80);
    b.play(s => {
      const { record, ...progress } = fuse(s, 'hitoden', []);
      return { ...s, ...progress, lastFusion: record };
    });
    await b.client.sync('kake');
    await a.client.sync('kake');
    expect(a.save).toMatchObject({
      party: ['hitoden'], directEvoPoints: { hitoden: 0 }, lastFusion: { direct: true, materials: [] },
      collection: { hitoden: { count: 1, kizuna: 2 }, koinobon: { count: 1, shiny: true } },
    });
    expect(fusionPoints(a.save.evoPoints, a.save.plus, a.save.directEvoPoints ?? {}, 'hitoden')).toBe(0);
  });

  it('never overwrites a save that changed meanwhile (the CAS loser has no side effect)', async () => {
    const cloud = fakeCloud(ORIGIN);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    b.play(s => ({...s, medals: 7, totalMedals: 7}));
    await b.client.sync('kake');
    a.play(s => ({...s, sessionCount: 1}));
    const stale = a.adapter.read('kake');
    a.play(s => ({...s, sessionCount: 2}));             // a battle finished after the read
    expect(a.adapter.write('kake', stale.doc!, stale.token)).toBe(false);
    expect(a.applied).toHaveLength(0);
    expect(a.save.sessionCount).toBe(2);
    await a.client.sync('kake');
    expect(a.save).toMatchObject({sessionCount: 2, medals: 7});
  });

  it('waits for the title / home / map before applying another iPad’s progress', async () => {
    const cloud = fakeCloud(ORIGIN);
    let calm = false;
    const a = ipad(cloud, {calm: () => calm}), b = ipad(cloud);
    await a.login(); await b.login();
    b.play(s => ({...s, medals: 9, totalMedals: 9}));
    await b.client.sync('kake');
    a.play(s => s);
    expect((await a.client.sync('kake')).state).toBe('deferred');
    expect(a.save.medals).toBe(0);
    calm = true;
    await a.client.sync('kake');
    expect(a.save.medals).toBe(9);
  });

  it('upgrades a device that was paired with the v1 family link (no new login)', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    const {device} = await import('../family/store');
    const keys = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign', 'verify']) as CryptoKeyPair;
    await device('kake', () => ({slot: 'kake', origin: ORIGIN, deviceId: 'V'.repeat(24), key: keys.privateKey, state: 'active', pairEpoch: 1, resetEpoch: 0, revision: 3}));
    const cloud = fakeCloud(ORIGIN);
    const a = ipad(cloud);
    a.play(s => ({...s, medals: 4, totalMedals: 4}));
    expect((await a.client.sync('kake')).state).toBe('synced');
    expect(await a.client.status()).toMatchObject({device: 'active', legacy: true});
    expect(cloud.slots.get('kake')?.doc).toMatchObject({medals: 4});
    vi.unstubAllGlobals();
  });

  it('exchanges review intervals with a pre-bridge save and only uploads evidence based on ordinary facts', async () => {
    const cloud = fakeCloud(ORIGIN);
    const a = ipad(cloud), b = ipad(cloud);
    await a.login(); await b.login();
    const mastery = initialMastery();
    for (const fact of Object.values(mastery)) Object.assign(fact, { level: 2, seen: 2, correct: 2 });
    a.play(s => ({ ...s, stages: { ...s.stages, 7: { ...s.stages[7], unlocked: true, bossDefeated: true } },
      masteryByDan: { ...s.masteryByDan, 7: mastery } }));
    expect((await a.client.sync('kake')).state).toBe('synced');
    expect((await b.client.syncBeforeStart('kake', 1500)).state).toBe('synced');
    expect(b.save.reviewCare.streaks).toBeUndefined();
    a.play(s => {
      const { questions } = buildAdventure(mastery, seededRng(12), { dan: 7, bridgeRound: 0, zpd: s.zpd });
      expect(questions.filter(q => q.bridge)).toHaveLength(2);
      const results = questions.map(q => res(q.b, !q.bridge));
      const updated = { ...s.masteryByDan, 7: applyResults(mastery, resultsByDan(questions, results, 7).get(7)!, 1) };
      return { ...s, sessionCount: 1, masteryByDan: updated, zpd: recordZpd(s.zpd, questions, results, today),
        reviewCare: recordReviewCare(s, updated, questions, results, true, null, null) };
    });
    b.play(s => ({ ...s, medals: 5, totalMedals: 5 }));
    expect((await b.client.sync('kake')).state).toBe('synced');
    expect((await a.client.sync('kake')).state).toBe('synced');
    expect((await b.client.syncBeforeStart('kake', 1500)).state).toBe('synced');
    expect(b.save).toMatchObject({ sessionCount: 1, medals: 5, reviewCare: { completed: 1, streaks: { 7: 1 } } });
    expect(kakeManifest(b.save)).toMatchObject({ seen: 28, answered: 10 });
    expect(kakeCard(b.save, today)).toMatchObject({ events: 10, ind: 10, weak: [] });
    expect(JSON.stringify(cloud.pushes)).not.toMatch(/ひらめき|りんご|クッキー/);
  });

  it('makes a numbers-only daily card: today’s formulas, island clears, no names', () => {
    let s = freshSave();
    s = {...s, currentDan: 7, zpd: recordZpd(s.zpd,
      [q(7, 8), q(7, 8), q(7, 6), q(7, 6), q(7, 3), q(12, 4, 'div'), q(7, 6)],
      [res(8, true), res(8, true), res(6, false), res(6, false), res(3, true), res(4, false, 'div'), res(6, true)], today),
      log: [{at: Date.now(), mode: 'boss', total: 9, firstTry: 9, medals: 3, maxCombo: 9, seconds: 60, dan: 7}]};
    const card = kakeCard(s, today)!;
    expect(card).toMatchObject({v: 1, day: today, events: 7, ind: 4, dan: 7, clears: [7]});
    expect(card.ops).toEqual({mul: [6, 4], div: [1, 0]});
    expect(card.strong).toEqual([['mul', 7, 8]]);
    expect(card.weak[0]).toEqual(['mul', 7, 6, 2]);
    expect(card.weak).toContainEqual(['div', 12, 4, 1]);
    expect(Object.keys(card).sort()).toEqual(['clears', 'dan', 'day', 'events', 'ind', 'ops', 'strong', 'v', 'weak']);
    expect(kakeCard(s, '2000-01-01')).toBeNull();
  });

  it('sends the cards of today, yesterday and the day before (play synced two days late still reaches the report)', () => {
    const now = new Date(), back = (n: number) => dayLabel(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12));
    let s = freshSave();
    for (const day of [back(3), back(2), back(1), back(0)]) s = {...s, zpd: recordZpd(s.zpd, [q(7, 8)], [res(8, true)], day)};
    const cards = kakeAdapter({safe: () => true, apply: () => true}, {getItem: () => null}, ORIGIN).cards('kake', s as never);
    expect(cards.map(c => c.day)).toEqual([back(2), back(1), back(0)]);   // ≤ 3: the Worker's limit and window
  });
});
