import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { rarityOf, WILD_IDS, type PartnerKey } from '../data/monsters';
import type { BattleMode, BattleState } from '../engine/battle';
import { dayKey, drawWithTicket, grantDaily, type DailyGrant } from '../engine/daily';
import type { GachaResult } from '../engine/gacha';
import { allMastered, applyResults } from '../engine/mastery';
import { joinParty, leaveParty, normalizeParty, PARTY_POOL, partyCollection, recommendParty, swapIn, type Party } from '../engine/party';
import type { Difficulty } from '../engine/session';
import type { MasteryMap } from '../engine/types';
import { freshSave, mergeSave, type PlayRecord, type SaveData } from './saveData';

export { freshSave, type PlayRecord, type SaveData };

export type Screen = 'title' | 'choose' | 'intro' | 'home' | 'battle' | 'result' | 'gacha' | 'evolve' | 'zukan' | 'party';

/** リザルト画面に見せる、直前のセッションのまとめ。 */
export interface SessionSummary {
  mode: BattleMode;
  total: number;
  firstTry: number;
  medals: number;
  maxCombo: number;
  before: MasteryMap;
  after: MasteryMap;
  bossJustUnlocked: boolean;
  bossFirstDefeat: boolean;
  /** いっしょに たたかった なかま */
  party: Party;
  /** モヤを はらした かず */
  cleared: number;
  /** げんきボーナス（medals に ふくまれる）: HP 80%以上 +3 / 50%以上 +2 / ダウンなし +1 */
  genkiBonus: number;
  /** ノーダウンおうかん（げんきが 1回も 0 に ならなかった） */
  crown: boolean;
  /** おわった時の げんき（HP）と さいだい */
  hp: number;
  maxHp: number;
  /** ひっさつを 出した回数 */
  specials: number;
  /** きょうの ごほうび（その日の さいしょの クリアなら チケット＋スタンプ） */
  daily: DailyGrant;
  /** クリアした あとの 通算スタンプ */
  stamps: number;
}

/** ガチャ1回の結果（チケットで タダだったか・いろちがい かくていを つかったか も わかる）。 */
export interface GachaDraw extends GachaResult {
  free: boolean;
  boosted: boolean;
}

const LOG_LIMIT = 60;

interface GameStore {
  screen: Screen;
  battleMode: BattleMode;
  /** バトル画面を作り直すためのキー */
  battleKey: number;
  summary: SessionSummary | null;
  /** ガチャの「いっしょに いく！」で、こうたい相手を えらんでいる子（保存しない） */
  pendingJoin: string | null;
  save: SaveData;

  go: (screen: Screen) => void;
  startFromTitle: () => void;
  startNewGame: () => void;
  choosePartner: (key: PartnerKey) => void;
  finishIntro: () => void;
  startBattle: (mode: BattleMode) => void;
  completeBattle: (battle: BattleState, seconds: number) => void;
  /** ガチャを 1回。きょうの チケットが あれば 先に つかう（タダ） */
  drawGacha: () => GachaDraw | null;
  /** なかまに くわえる。あきが なければ false（こうたい相手を えらんでもらう） */
  joinParty: (id: string) => boolean;
  swapParty: (slot: number, id: string) => void;
  leaveParty: (id: string) => void;
  autoParty: () => void;
  setPendingJoin: (id: string | null) => void;
  setReducedFx: (on: boolean) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  resetAll: () => void;
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      screen: 'title',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
      save: freshSave(),

      go: (screen) => set({ screen }),

      startFromTitle: () => {
        const { save } = get();
        if (!save.partner) set({ screen: 'choose' });
        else if (!save.introDone) set({ screen: 'intro' });
        else set({ screen: 'home' });
      },

      startNewGame: () => set({ save: freshSave(), screen: 'choose', summary: null, pendingJoin: null }),

      choosePartner: (key) => set((s) => ({ save: { ...s.save, partner: key, partnerStage: 1 }, screen: 'intro' })),

      finishIntro: () => set((s) => ({ save: { ...s.save, introDone: true }, screen: 'home' })),

      startBattle: (mode) => set((s) => ({ battleMode: mode, battleKey: s.battleKey + 1, screen: 'battle' })),

      completeBattle: (battle, seconds) => {
        const { save } = get();
        const sessionId = save.sessionCount + 1;
        const after = applyResults(save.mastery, battle.results, sessionId);
        const firstTry = battle.results.filter((r) => r.firstTryCorrect).length;
        const unlockedNow = allMastered(after);
        const bossFirstDefeat = battle.mode === 'boss' && !save.bossDefeated;
        // きょうの さいしょの クリア: チケット1まい ＋ スタンプ1こ（端末の ローカル日付）
        const { state: daily, grant } = grantDaily(save, dayKey(new Date()));
        const gained = battle.medalsEarned + grant.medalBonus;
        const record: PlayRecord = {
          at: Date.now(),
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: battle.medalsEarned,
          maxCombo: battle.maxCombo,
          seconds: Math.round(seconds),
        };
        const summary: SessionSummary = {
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: battle.medalsEarned,
          maxCombo: battle.maxCombo,
          before: save.mastery,
          after,
          bossJustUnlocked: !save.bossUnlocked && unlockedNow,
          bossFirstDefeat,
          party: save.party,
          cleared: battle.cleared,
          genkiBonus: battle.genkiBonus,
          crown: battle.downs === 0,
          hp: battle.partyHp,
          maxHp: battle.team.maxHp,
          specials: battle.specials,
          daily: grant,
          stamps: daily.stamps,
        };
        set({
          summary,
          screen: bossFirstDefeat ? 'evolve' : 'result',
          save: {
            ...save,
            mastery: after,
            sessionCount: sessionId,
            medals: save.medals + gained,
            totalMedals: save.totalMedals + gained,
            dailyDay: daily.dailyDay,
            dailyTickets: daily.dailyTickets,
            stamps: daily.stamps,
            shinyBoost: daily.shinyBoost,
            bossUnlocked: save.bossUnlocked || unlockedNow,
            bossDefeated: save.bossDefeated || battle.mode === 'boss',
            partnerStage: bossFirstDefeat ? 2 : save.partnerStage,
            log: [...save.log, record].slice(-LOG_LIMIT),
          },
        });
      },

      drawGacha: () => {
        const { save } = get();
        try {
          const { gacha, daily, result, free, boosted } = drawWithTicket(
            {
              medals: save.medals,
              collection: save.collection,
              dupStreak: save.dupStreak,
              sinceRare: save.sinceRare,
              sinceSuper: save.sinceSuper,
            },
            { dailyDay: save.dailyDay, dailyTickets: save.dailyTickets, stamps: save.stamps, shinyBoost: save.shinyBoost },
            WILD_IDS,
            Math.random,
            rarityOf,
          );
          set({ save: { ...save, ...gacha, ...daily, gachaCount: save.gachaCount + 1 } });
          return { ...result, free, boosted };
        } catch {
          return null;
        }
      },

      joinParty: (id) => {
        const { save } = get();
        if ((partyCollection(save.collection, save.bossDefeated)[id]?.count ?? 0) === 0) return false;
        const party = joinParty(save.party, id);
        if (!party.includes(id)) return false;
        set({ save: { ...save, party } });
        return true;
      },

      swapParty: (slot, id) =>
        set((s) => ({
          pendingJoin: null,
          save: {
            ...s.save,
            party: normalizeParty(swapIn(s.save.party, slot, id), partyCollection(s.save.collection, s.save.bossDefeated), PARTY_POOL),
          },
        })),

      leaveParty: (id) => set((s) => ({ save: { ...s.save, party: leaveParty(s.save.party, id) } })),

      autoParty: () =>
        set((s) => ({
          pendingJoin: null,
          save: { ...s.save, party: recommendParty(partyCollection(s.save.collection, s.save.bossDefeated), PARTY_POOL) },
        })),

      setPendingJoin: (id) => set({ pendingJoin: id }),

      setReducedFx: (on) => set((s) => ({ save: { ...s.save, reducedFx: on } })),

      setDifficulty: (difficulty) => set((s) => ({ save: { ...s.save, difficulty } })),

      resetAll: () => set({ save: freshSave(), screen: 'title', summary: null, pendingJoin: null }),
    }),
    {
      name: 'kakemon-phase0-save',
      version: 1,
      partialize: (s) => ({ save: s.save }),
      merge: (persisted, current) => {
        const saved = (persisted as { save?: Partial<SaveData> } | undefined)?.save;
        return { ...current, save: mergeSave(saved) };
      },
    },
  ),
);
