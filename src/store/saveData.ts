/**
 * セーブデータの形と、読みこみ時の後方互換（Vitest でテスト）。
 * zustand や localStorage には さわらない純粋なロジック。
 */
import { WILD_IDS, type PartnerKey } from '../data/monsters';
import type { BattleMode } from '../engine/battle';
import { freshDaily, MAX_DAILY_TICKETS, type DailyState } from '../engine/daily';
import type { Collection } from '../engine/gacha';
import { initialMastery } from '../engine/mastery';
import { normalizeParty, recommendParty, type Party } from '../engine/party';
import type { MasteryMap } from '../engine/types';

/** 保護者用のプレイ記録（1セッション1行）。 */
export interface PlayRecord {
  at: number;
  mode: BattleMode;
  total: number;
  firstTry: number;
  medals: number;
  maxCombo: number;
  seconds: number;
}

/** localStorage に保存するデータ。個人情報は入れない・端末の外に出さない。 */
export interface SaveData extends DailyState {
  partner: PartnerKey | null;
  partnerStage: 1 | 2;
  introDone: boolean;
  mastery: MasteryMap;
  sessionCount: number;
  medals: number;
  totalMedals: number;
  collection: Collection;
  dupStreak: number;
  gachaCount: number;
  bossUnlocked: boolean;
  bossDefeated: boolean;
  reducedFx: boolean;
  log: PlayRecord[];
  /** いっしょに ぼうけんする なかま（やせいモンの id・2体まで）。あいぼうは べつ */
  party: Party;
  /** ガチャ: ★2以上が 出ていない回数（レア天井） */
  sinceRare: number;
  /** ガチャ: ★3が 出ていない回数（スーパーレア天井） */
  sinceSuper: number;
  // きょうの ガチャ（DailyState）: dailyDay・dailyTickets・stamps・shinyBoost。
  // 日付は「YYYY-MM-DD」だけ（時刻や 場所は 入れない）。
}

export function freshSave(): SaveData {
  return {
    partner: null,
    partnerStage: 1,
    introDone: false,
    mastery: initialMastery(),
    sessionCount: 0,
    medals: 0,
    totalMedals: 0,
    collection: {},
    dupStreak: 0,
    gachaCount: 0,
    bossUnlocked: false,
    bossDefeated: false,
    reducedFx: false,
    log: [],
    party: [],
    sinceRare: 0,
    sinceSuper: 0,
    ...freshDaily(),
  };
}

/** セーブデータがあるか（あいぼうを えらび済みか）を 返す。 */
export function hasSaveData(save: SaveData): boolean {
  return save.partner !== null;
}

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 保存されていたデータを いまの形に合わせる。
 * - なかった項目は はじめの値で うめる（むかしのセーブも そのまま つづきから あそべる）。
 * - パーティが まだない むかしのセーブ: もっている子から おすすめの2体を ならべておく。
 * - パーティの中の、もっていない子・知らない id は 外す。
 * - きょうの ガチャが まだない むかしのセーブ: チケット0・スタンプ0 から はじまる。
 */
export function mergeSave(saved: Partial<SaveData> | null | undefined): SaveData {
  const base = freshSave();
  if (!saved || typeof saved !== 'object') return base;
  const collection: Collection = { ...base.collection, ...saved.collection };
  const party =
    saved.party === undefined ? recommendParty(collection, WILD_IDS) : normalizeParty(saved.party, collection, WILD_IDS);
  return {
    ...base,
    ...saved,
    mastery: { ...base.mastery, ...saved.mastery },
    collection,
    party,
    sinceRare: count(saved.sinceRare),
    sinceSuper: count(saved.sinceSuper),
    dailyDay: typeof saved.dailyDay === 'string' && DAY_KEY.test(saved.dailyDay) ? saved.dailyDay : '',
    dailyTickets: Math.min(MAX_DAILY_TICKETS, count(saved.dailyTickets)),
    stamps: count(saved.stamps),
    shinyBoost: saved.shinyBoost === true,
  };
}
