// かけモン ⇄ family cloud (slot "kake").
// The cloud document is the save itself minus this device's sound/effects
// settings. Each value has a merge rule so two iPads never lose play:
// unlocks and records only grow, counters and spendable currencies add the
// changes each device made (spent medals stay spent), settings and the
// adaptive controller follow the newest activity. A parent reset
// (familyResetEpoch) wins outright. Remote changes are applied only on the
// title / home / map screens, never during an adventure or a battle.
import { CloudSave, type CloudAdapter, type Doc } from './client';
import type { Rules } from './merge3';
import { committedSave, dayLabel, localSaveKey, projectFamily } from '../family/project';
import { device } from '../family/store';
import { mergeSave, SAVE_VERSION, type SaveData } from '../store/saveData';
import { getTrack } from '../engine/zpd';
import {flushFestivalReports} from '../festival/reportQueue';

export const FAMILY_ORIGIN = 'https://mojikazu-family-woff.kichijoji-osaki-clinic.workers.dev';
// Same build variable as the v1 family link (src/family/sync.ts), so both talk to one Worker.
const ORIGIN = (import.meta as {env?: Record<string, string|undefined>}).env?.VITE_KAKE_FAMILY_SYNC_ORIGIN ?? FAMILY_ORIGIN;
/** Device-only: never uploaded, never overwritten by another iPad. */
export const KAKE_LOCAL = ['reducedFx', 'bgmOn', 'bgmMusicOn', 'sfxOn', 'bgmVolume', 'bgmAsked'] as const;
const mastery = (base: string): Rules => [
  [base + '.*.*.level', 'max'], [base + '.*.*.levelSession', 'max'],
  [base + '.*.*.seen', 'add'], [base + '.*.*.correct', 'add'], [base + '.*.*.wrong', 'add'],
];
const counts = (base: string): Rules => [[base + '.answered', 'add'], [base + '.independent', 'add']];

export const kakeRules: Rules = [
  ...KAKE_LOCAL.map(k => [k, 'local'] as const),
  ['familyResetEpoch', 'max'], ['saveVersion', 'max'],
  // islands: unlocks / clears only grow; the sugoroku position follows the newest play
  ...(['unlocked', 'bossUnlocked', 'bossDefeated', 'wall3', 'wall6', 'adventureStarted', 'landfallClaimed', 'graduationCelebrated']
    .map(k => ['stages.*.' + k, 'or'] as const)),
  ['stages.*.questBest', 'max'], ['stages.*.bossMarks', 'add'], ['stages.*.sugorokuClaimed', 'union'],
  ['stages.*.wallEquipDays.*', 'max'], ['stages.*.wallLosses', 'lww'], ['stages.*.nushiLoss', 'lww'], ['stages.*.sugorokuNode', 'lww'], ['stages.*.sugorokuBranch', 'lww'],
  ['introDans', 'union'], ['islandCommandReceipts', 'union'],
  ['zukanComplete', 'or'], ['introDone', 'or'], ['divisionCelebrated', 'or'], ['mythBossGift', 'or'], ['zukanAnniversary', 'or'],
  ['advanced.m3Full', 'or'], ['advanced.d3Celebrated', 'or'], ['advanced.templeCelebrated', 'or'], ['advanced.templeCleared', 'or'],
  // monsters: met / shiny / bond only grow; how many you hold is a ledger (fusion spends them)
  ['collection.*.seen', 'or'], ['collection.*.shiny', 'or'], ['collection.*.kizuna', 'max'], ['collection.*.count', 'add'],
  ['plus.*', 'max'], ['partnerStage', 'max'], ['dungeonBest', 'max'], ['challengerStars', 'max'], ['stamps', 'max'],
  ['personalTimes.*', 'min'],
  ['shop.owned', 'union'], ['shop.legacyAccess', 'or'], ['shop.equipment', 'lww'], ['shop.wish', 'lww'], ['shop.lastPurchase', 'lww'],
  // totals and currencies (R + this device's change since the last sync, never below 0)
  ['sessionCount', 'add'], ['totalMedals', 'add'], ['gachaCount', 'add'],
  ['medals', 'add'], ['dice', 'add'], ['dailyTickets', 'add'], ['mythShards', 'add'],
  ['festivalReceipt.day','max'], ['festivalReceipt.cycle','max'],
  ...mastery('masteryByDan'), ...mastery('divMasteryByDan'), ...mastery('advanced.d3'), ...mastery('advanced.m3'),
  ['reviewCare.completed', 'add'], ['reviewCare.lastPlayed.*', 'max'], ['reviewCare.setbacks', 'lww'], ['reviewCare.streaks.*', 'lww'],
  // adaptive difficulty: evidence adds up, the controller state follows the newest activity
  ...counts('zpd.tracks.*'), ...counts('zpd.tracks.*.byFact.*'), ...counts('zpd.tracks.*.byLevel.*'),
  ['zpd.tracks.*.auto', 'lww'], ['zpd.tracks.*.fixed', 'lww'], ['zpd.tracks.*.cooldown', 'lww'], ['zpd.tracks.*.window', 'lww'],
  ...counts('zpd.days.*'), ...counts('zpd.days.*.ops.*'), ['zpd.days.*.facts.*.n', 'add'], ['zpd.days.*.facts.*.i', 'add'],
  ['zpd.occasion', 'max'],
  // once-a-day rewards: the newest date wins, so the same day is not claimed twice
  ['dailyDay', 'max'], ['dungeonDay', 'max'], ['mythDungeonDay', 'max'], ['mythRematchDay', 'max'], ['mythStarDay', 'max'],
  ['log', {by: 'at', limit: 60, sort: true}],
  ['sansu', 'lww'], ['quickPace', 'lww'], ['missedFacts', 'lww'], ['lastFusion', 'lww'], ['party', 'lww'], ['evoPoints', 'lww'], ['directEvoPoints.*', 'lww'],
];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function toSave(doc: Doc): SaveData|null {
  if (!isObj(doc) || !Number.isSafeInteger(doc.saveVersion) || (doc.saveVersion as number) < 1 || (doc.saveVersion as number) > SAVE_VERSION ||
    !Array.isArray(doc.log) || !Number.isSafeInteger(doc.sessionCount) || !isObj(doc.masteryByDan) || !isObj(doc.zpd)) return null;
  try { return mergeSave(doc as Partial<SaveData>); } catch { return null; }
}
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Monotone totals: the server refuses a document that would make any of them smaller. */
export function kakeManifest(save: SaveData): Record<string, number> {
  const cells = Object.values(save.masteryByDan).flatMap(m => Object.values(m ?? {}));
  return {
    sessions: save.sessionCount, totalMedals: save.totalMedals, gacha: save.gachaCount,
    seen: sum(cells.map(c => c.seen ?? 0)),
    answered: sum(Object.values(save.zpd.tracks).map(t => t.answered)),
    cleared: Object.values(save.stages).filter(s => s?.bossDefeated).length,
    unlocked: Object.values(save.stages).filter(s => s?.unlocked).length,
  };
}

type Op = 'mul'|'div'|'add'|'sub';
/** That day's numbers for the 20:00 report (numbers and formula IDs only). */
export function kakeCard(save: SaveData, day: string) {
  const d = save.zpd.days[day];
  if (!d || !d.answered) return null;
  const ops: Partial<Record<Op, [number, number]>> = {};
  for (const [op, c] of Object.entries(d.ops)) if (c && c.answered) ops[op as Op] = [c.answered, Math.min(c.answered, c.independent)];
  const facts = Object.entries(d.facts ?? {}).map(([k, v]) => {
    const [op, a, b] = k.split(':');
    return {op: op as Op, a: Number(a), b: Number(b), n: v.n, i: v.i};
  }).filter(f => f.n > 0 && f.a <= 999 && f.b <= 999);
  const overall = (f: {op: Op; a: number; b: number}) => {
    const c = getTrack(save.zpd, f.op, f.a).byFact[f.a + ':' + f.b];
    return ((c?.independent ?? 0) + 1) / ((c?.answered ?? 0) + 2);
  };
  const id = (f: {op: Op; a: number; b: number}) => f.op + ':' + String(f.a).padStart(3, '0') + ':' + String(f.b).padStart(3, '0');
  const strong = facts.filter(f => f.n >= 2 && f.i === f.n)
    .sort((x, y) => y.n - x.n || (id(x) < id(y) ? -1 : 1)).slice(0, 4).map(f => [f.op, f.a, f.b] as [Op, number, number]);
  const weak = facts.filter(f => f.n > f.i)
    .sort((x, y) => (y.n - y.i) - (x.n - x.i) || overall(x) - overall(y) || (id(x) < id(y) ? -1 : 1))
    .slice(0, 3).map(f => [f.op, f.a, f.b, f.n - f.i] as [Op, number, number, number]);
  const clears = [...new Set(save.log.filter(r => r.mode === 'boss' && r.won !== false && r.wall === undefined && !r.temple &&
    r.dan && dayLabel(new Date(r.at)) === day).map(r => r.dan!))].filter(n => n >= 1 && n <= 19).sort((a, b) => a - b);
  const events = d.answered;
  return {v: 1, day, events, ind: Math.min(events, d.independent), ops,
    dan: save.currentDan >= 1 && save.currentDan <= 19 ? save.currentDan : 0, clears, strong, weak};
}

type Hooks = {safe: () => boolean; apply: (save: SaveData, envelope: string) => boolean};
export function kakeAdapter(hooks: Hooks, storage: Pick<Storage, 'getItem'> = globalThis.localStorage, origin = ORIGIN): CloudAdapter {
  const current = (raw: string|null) => committedSave(raw);
  return {
    app: 'kake', slots: ['kake'], schemaV: 1, rules: kakeRules,
    read() {
      const raw = storage.getItem(localSaveKey);
      if (raw === null) return {doc: null, token: null};
      try { return {doc: current(raw) as unknown as Doc, token: raw}; } catch { return {doc: null, token: raw}; }
    },
    write(_slot, doc, token) {
      if (storage.getItem(localSaveKey) !== token) return false;
      const merged = toSave(doc);
      if (!merged) return false;
      let local: SaveData|undefined;
      try { local = token === null ? undefined : current(token); } catch { return false; }
      const next: SaveData = {...merged};
      for (const k of KAKE_LOCAL) if (local) (next as unknown as Record<string, unknown>)[k] = local[k];
      return hooks.apply(next, JSON.stringify({state: {save: next}, version: 1}));
    },
    epoch: d => Number(d.familyResetEpoch) || 0,
    validate: (_s, d) => toSave(d) !== null,
    manifest: d => { const s = toSave(d); return s ? kakeManifest(s) : {}; },
    cards(_s, d) {
      const s = toSave(d);
      if (!s) return [];
      // today, yesterday and the day before (the Worker accepts ≤ 3 cards from
      // that window): play synced a day or two late still reaches the report.
      const now = new Date(), back = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12);
      return [kakeCard(s, dayLabel(back(2))), kakeCard(s, dayLabel(back(1))), kakeCard(s, dayLabel(now))].filter(Boolean) as never;
    },
    view(_s, d) { const s = toSave(d); try { return s ? projectFamily(s) : null; } catch { return null; } },
    safe: () => hooks.safe(),
    async legacy() {
      // A device already paired with the v1 family link keeps its key: no new login.
      const link = await device('kake');
      return link && link.state === 'active' && link.origin === new URL(origin).origin ? {deviceId: link.deviceId, slot: 'kake', key: link.key} : undefined;
    },
  };
}

let hooks: Hooks = {safe: () => false, apply: () => false};
const adapter=kakeAdapter({safe:()=>hooks.safe(),apply:(s,e)=>hooks.apply(s,e)});
adapter.afterSync=()=>{void flushFestivalReports(kakeCloud)};
export const kakeCloud=new CloudSave(adapter,ORIGIN);
export function bindKakeCloud(next: Hooks) { hooks = next; }

// ---------------------------------------------------------------- start gate
// 「つづきから」 and choosing an island first pull the cloud (0.3–1.5 s with
// 「☁️ つづきを よみこみちゅう…」), then start. Offline or slow: start locally.
let loading = false;
const loadingFans = new Set<() => void>();
export const cloudLoading = {
  get: () => loading,
  subscribe(fn: () => void) { loadingFans.add(fn); return () => { loadingFans.delete(fn); }; },
};
const setLoading = (v: boolean) => { loading = v; loadingFans.forEach(fn => fn()); };
export function beforePlay(then: () => void) { kakeCloud.beforePlay('kake', then, setLoading); }
