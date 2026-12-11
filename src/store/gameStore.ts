import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { WILD_IDS, type PartnerKey } from '../data/monsters';
import type { BattleMode, BattleState } from '../engine/battle';
import { draw, type Collection, type GachaResult } from '../engine/gacha';
import { allMastered, applyResults, initialMastery } from '../engine/mastery';
import type { MasteryMap } from '../engine/types';

export type Screen = 'title' | 'choose' | 'intro' | 'home' | 'battle' | 'result' | 'gacha' | 'evolve' | 'zukan';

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
export interface SaveData {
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
}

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
  };
}

const LOG_LIMIT = 60;

interface GameStore {
  screen: Screen;
  battleMode: BattleMode;
  /** バトル画面を作り直すためのキー */
  battleKey: number;
  summary: SessionSummary | null;
  save: SaveData;

  go: (screen: Screen) => void;
  startFromTitle: () => void;
  choosePartner: (key: PartnerKey) => void;
  finishIntro: () => void;
  startBattle: (mode: BattleMode) => void;
  completeBattle: (battle: BattleState, seconds: number) => void;
  drawGacha: () => GachaResult | null;
  setReducedFx: (on: boolean) => void;
  resetAll: () => void;
}

export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      screen: 'title',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      save: freshSave(),

      go: (screen) => set({ screen }),

      startFromTitle: () => {
        const { save } = get();
        if (!save.partner) set({ screen: 'choose' });
        else if (!save.introDone) set({ screen: 'intro' });
        else set({ screen: 'home' });
      },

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
        };
        set({
          summary,
          screen: bossFirstDefeat ? 'evolve' : 'result',
          save: {
            ...save,
            mastery: after,
            sessionCount: sessionId,
            medals: save.medals + battle.medalsEarned,
            totalMedals: save.totalMedals + battle.medalsEarned,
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
          const { state, result } = draw(
            { medals: save.medals, collection: save.collection, dupStreak: save.dupStreak },
            WILD_IDS,
            Math.random,
          );
          set({ save: { ...save, ...state, gachaCount: save.gachaCount + 1 } });
          return result;
        } catch {
          return null;
        }
      },

      setReducedFx: (on) => set((s) => ({ save: { ...s.save, reducedFx: on } })),

      resetAll: () => set({ save: freshSave(), screen: 'title', summary: null }),
    }),
    {
      name: 'kakemon-phase0-save',
      version: 1,
      partialize: (s) => ({ save: s.save }),
      merge: (persisted, current) => {
        const saved = (persisted as { save?: Partial<SaveData> } | undefined)?.save;
        return { ...current, save: { ...current.save, ...saved, mastery: { ...current.save.mastery, ...saved?.mastery } } };
      },
    },
  ),
);
