/**
 * セーブデータの形と、読みこみ時の後方互換（Vitest でテスト）。
 * zustand や localStorage には さわらない純粋なロジック。
 */
import { BOSS_ID, type PartnerKey } from '../data/monsters';
import { isStageDan, STAGE_ORDER, START_DAN, stageOf } from '../data/stages';
import type { BattleMode } from '../engine/battle';
import { freshDaily, MAX_DAILY_TICKETS, type DailyState } from '../engine/daily';
import { canBeBase, EVO_NEED, type EvoPoints, type FusionRecord } from '../engine/fusion';
import type { Collection, CollectionEntry } from '../engine/gacha';
import { initialFact, initialMastery } from '../engine/mastery';
import { normalizeParty, PARTY_POOL, partyCollection, recommendParty, type Party } from '../engine/party';
import type { Difficulty } from '../engine/session';
import { MULTIPLIERS, type FactState, type Mastery, type MasteryMap } from '../engine/types';

/** 保護者用のプレイ記録（1セッション1行）。 */
export interface PlayRecord {
  at: number;
  mode: BattleMode;
  total: number;
  firstTry: number;
  medals: number;
  maxCombo: number;
  seconds: number;
  /** どの しま（だん）か。むかしの記録には ない → 5のしま */
  dan?: number;
}

/** しま 1つぶんの すすみぐあい。 */
export interface StageProgress {
  /** しまが ひらいている */
  unlocked: boolean;
  /** ぬしバトルが ひらいた（9問 ぜんぶ おぼえ度2） */
  bossUnlocked: boolean;
  /** ぬしを たおした */
  bossDefeated: boolean;
}

/** いまの セーブの かたち。2 = しまごと（だんごと）に 保存。 */
export const SAVE_VERSION = 2;

/** localStorage に保存するデータ。個人情報は入れない・端末の外に出さない。 */
export interface SaveData extends DailyState {
  saveVersion: number;
  partner: PartnerKey | null;
  partnerStage: 1 | 2;
  introDone: boolean;
  /** いま いる しま（だん） */
  currentDan: number;
  /** だんごとの おぼえ度（だん → かける数 → 状態）。むかしのセーブの mastery は 5のだんに うつす */
  masteryByDan: Record<number, MasteryMap>;
  /** しまごとの すすみぐあい（だん → ひらいたか・ぬし）。むかしのセーブは 5のしまが ひらいている */
  stages: Record<number, StageProgress>;
  sessionCount: number;
  medals: number;
  totalMedals: number;
  collection: Collection;
  dupStreak: number;
  gachaCount: number;
  reducedFx: boolean;
  log: PlayRecord[];
  /** いっしょに ぼうけんする なかま（やせいモン か、たおした あとの ぬし・2体まで）。あいぼうは べつ */
  party: Party;
  /** てきの つよさ（保護者メニュー）。むかしのセーブには ない → ふつう */
  difficulty: Difficulty;
  /** ガチャ: ★2以上が 出ていない回数（レア天井） */
  sinceRare: number;
  /** ガチャ: ★3が 出ていない回数（スーパーレア天井） */
  sinceSuper: number;
  /** がったい: ベースごとに たまっている しんかポイント（0〜99） */
  evoPoints: EvoPoints;
  /** がったい: さいごの 1回（保護者メニューの「さいごの がったいを もどす」用） */
  lastFusion: FusionRecord | null;
  // きょうの ガチャ（DailyState）: dailyDay・dailyTickets・stamps・shinyBoost。
  // 日付は「YYYY-MM-DD」だけ（時刻や 場所は 入れない）。
}

/** むかしの セーブ（v1）に あった項目。読みこむ時に 新しい かたちへ うつす。 */
interface LegacyFields {
  mastery?: MasteryMap;
  bossUnlocked?: boolean;
  bossDefeated?: boolean;
}

export type SavedData = Partial<SaveData> & LegacyFields;

export function freshStage(unlocked = false): StageProgress {
  return { unlocked, bossUnlocked: false, bossDefeated: false };
}

function freshStages(): Record<number, StageProgress> {
  const out: Record<number, StageProgress> = {};
  for (const dan of STAGE_ORDER) out[dan] = freshStage(dan === START_DAN);
  return out;
}

function freshMasteryByDan(): Record<number, MasteryMap> {
  const out: Record<number, MasteryMap> = {};
  for (const dan of STAGE_ORDER) out[dan] = initialMastery();
  return out;
}

export function freshSave(): SaveData {
  return {
    saveVersion: SAVE_VERSION,
    partner: null,
    partnerStage: 1,
    introDone: false,
    currentDan: START_DAN,
    masteryByDan: freshMasteryByDan(),
    stages: freshStages(),
    sessionCount: 0,
    medals: 0,
    totalMedals: 0,
    collection: {},
    dupStreak: 0,
    gachaCount: 0,
    reducedFx: false,
    log: [],
    party: [],
    difficulty: 'normal',
    sinceRare: 0,
    sinceSuper: 0,
    evoPoints: {},
    lastFusion: null,
    ...freshDaily(),
  };
}

/** セーブデータがあるか（あいぼうを えらび済みか）を 返す。 */
export function hasSaveData(save: SaveData): boolean {
  return save.partner !== null;
}

/* ───── よみとり（しま・だん）───── */

/** その だんの おぼえ度（わたさない時は いまの しま）。 */
export function masteryOf(save: Pick<SaveData, 'masteryByDan' | 'currentDan'>, dan: number = save.currentDan): MasteryMap {
  return save.masteryByDan[dan] ?? initialMastery();
}

/** その しまの すすみぐあい（わたさない時は いまの しま）。 */
export function stageProgress(save: Pick<SaveData, 'stages' | 'currentDan'>, dan: number = save.currentDan): StageProgress {
  return save.stages[dan] ?? freshStage();
}

/** たおした ぬしの id（なかまに できる）。 */
export function defeatedBossIds(save: Pick<SaveData, 'stages'>): string[] {
  const out: string[] = [];
  for (const dan of STAGE_ORDER) {
    const bossId = stageOf(dan).bossId;
    if (bossId && save.stages[dan]?.bossDefeated) out.push(bossId);
  }
  return out;
}

/** なかま編成で つかう「もっている子」（やせいモン ＋ たおした ぬし）。 */
export function partyMine(save: Pick<SaveData, 'collection' | 'stages'>): Collection {
  return partyCollection(save.collection, defeatedBossIds(save).includes(BOSS_ID));
}

/* ───── 読みこみ（後方互換）───── */

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

function cleanFact(v: unknown): FactState {
  const base = initialFact();
  if (!isObject(v)) return base;
  const level = v.level === 1 || v.level === 2 ? (v.level as Mastery) : 0;
  return { level, levelSession: count(v.levelSession), seen: count(v.seen), correct: count(v.correct), wrong: count(v.wrong) };
}

/** 9問ぶんが かならず そろった おぼえ度に する（なかった問題は はじめの値）。 */
function cleanMastery(v: unknown): MasteryMap {
  const out = initialMastery();
  if (!isObject(v)) return out;
  for (const b of MULTIPLIERS) if (b in v) out[b] = cleanFact(v[b]);
  return out;
}

function cleanCollection(v: unknown): Collection {
  const out: Collection = {};
  if (!isObject(v)) return out;
  for (const [id, raw] of Object.entries(v)) {
    if (!isObject(raw)) continue;
    const n = count(raw.count);
    const entry: CollectionEntry = { count: n, kizuna: count(raw.kizuna), shiny: raw.shiny === true };
    // もっている子は「であった」ことに する（むかしのセーブには seen が ない）
    if (raw.seen === true || n > 0) entry.seen = true;
    out[id] = entry;
  }
  return out;
}

function cleanEvoPoints(v: unknown): EvoPoints {
  const out: EvoPoints = {};
  if (!isObject(v)) return out;
  for (const [id, raw] of Object.entries(v)) {
    const n = Math.min(EVO_NEED - 1, count(raw));
    if (n > 0 && canBeBase(id)) out[id] = n;
  }
  return out;
}

function cleanFusionRecord(v: unknown): FusionRecord | null {
  if (!isObject(v)) return null;
  const { baseId, targetId, materials } = v;
  if (typeof baseId !== 'string' || typeof targetId !== 'string' || !Array.isArray(materials)) return null;
  if (!materials.every((m): m is string => typeof m === 'string') || materials.length === 0) return null;
  return {
    baseId,
    targetId,
    materials: materials.slice(),
    pointsBefore: Math.min(EVO_NEED - 1, count(v.pointsBefore)),
    pointsAfter: Math.min(EVO_NEED - 1, count(v.pointsAfter)),
    evolutions: count(v.evolutions),
    targetWasNew: v.targetWasNew === true,
  };
}

/**
 * 保存されていたデータを いまの形に合わせる（なにも へらさない）。
 * - なかった項目は はじめの値で うめる（むかしのセーブも そのまま つづきから あそべる）。
 * - むかしのセーブ（mastery・bossUnlocked・bossDefeated が ひとつずつ）: 5のしまの ものとして うつす。
 *   5のしまは ひらいている ことに なる。おぼえ度・ぬしの 記録・かぶりの数（count）は そのまま。
 * - パーティが まだない むかしのセーブ: もっている子から おすすめの2体を ならべておく。
 * - パーティの中の、もっていない子・知らない id は 外す（ぬしは たおした あとだけ なかまに できる）。
 * - てきの つよさが まだない むかしのセーブ: ふつう。
 * - きょうの ガチャが まだない むかしのセーブ: チケット0・スタンプ0 から はじまる。
 */
export function mergeSave(saved: SavedData | null | undefined): SaveData {
  const base = freshSave();
  if (!saved || typeof saved !== 'object') return base;
  const { mastery: legacyMastery, bossUnlocked: legacyUnlocked, bossDefeated: legacyDefeated, ...rest } = saved;

  // だんごとの おぼえ度: 新しい かたちが あれば それを、なければ むかしの mastery を 5のだんへ
  const masteryByDan = freshMasteryByDan();
  if (isObject(rest.masteryByDan)) {
    for (const dan of STAGE_ORDER) if (dan in rest.masteryByDan) masteryByDan[dan] = cleanMastery(rest.masteryByDan[dan]);
  } else if (legacyMastery !== undefined) {
    masteryByDan[START_DAN] = cleanMastery(legacyMastery);
  }

  const stages = freshStages();
  if (isObject(rest.stages)) {
    for (const dan of STAGE_ORDER) {
      const s = (rest.stages as Record<number, Partial<StageProgress> | undefined>)[dan];
      if (!isObject(s)) continue;
      const bossDefeated = s.bossDefeated === true;
      const bossUnlocked = s.bossUnlocked === true || bossDefeated;
      // あそんだ あとが ある しまは ひらいている
      stages[dan] = { unlocked: s.unlocked === true || bossUnlocked || dan === START_DAN, bossUnlocked, bossDefeated };
    }
    // むかしの しるしが まざっていても へらさない（たおした ぬしは たおした まま）
    if (legacyDefeated === true || legacyUnlocked === true) {
      const s = stages[START_DAN];
      stages[START_DAN] = { unlocked: true, bossUnlocked: true, bossDefeated: s.bossDefeated || legacyDefeated === true };
    }
  } else {
    const bossDefeated = legacyDefeated === true;
    stages[START_DAN] = { unlocked: true, bossUnlocked: legacyUnlocked === true || bossDefeated, bossDefeated };
  }

  const collection = cleanCollection(rest.collection);
  const mine = partyMine({ collection, stages });
  const party = rest.party === undefined ? recommendParty(mine, PARTY_POOL) : normalizeParty(rest.party, mine, PARTY_POOL);
  const currentDan = isStageDan(rest.currentDan) && stages[rest.currentDan].unlocked && stageOf(rest.currentDan).playable ? rest.currentDan : START_DAN;

  return {
    ...base,
    ...rest,
    saveVersion: SAVE_VERSION,
    currentDan,
    masteryByDan,
    stages,
    collection,
    party,
    log: Array.isArray(rest.log) ? rest.log : [],
    difficulty: rest.difficulty === 'easy' ? 'easy' : 'normal',
    sinceRare: count(rest.sinceRare),
    sinceSuper: count(rest.sinceSuper),
    evoPoints: cleanEvoPoints(rest.evoPoints),
    lastFusion: cleanFusionRecord(rest.lastFusion),
    dailyDay: typeof rest.dailyDay === 'string' && DAY_KEY.test(rest.dailyDay) ? rest.dailyDay : '',
    dailyTickets: Math.min(MAX_DAILY_TICKETS, count(rest.dailyTickets)),
    stamps: count(rest.stamps),
    shinyBoost: rest.shinyBoost === true,
  };
}
