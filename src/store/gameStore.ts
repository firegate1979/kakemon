import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PARTNERS, rarityOf, WILD_IDS, type PartnerKey } from '../data/monsters';
import { nextPlayableDan } from '../data/stages';
import type { BattleMode, BattleState } from '../engine/battle';
import { dayKey, drawWithTicket, grantDaily, type DailyGrant } from '../engine/daily';
import { applyDrops, markSeen, type DropResult } from '../engine/drops';
import { fuse, undoFusion, type FusionRecord } from '../engine/fusion';
import type { GachaResult } from '../engine/gacha';
import { allMastered, applyResults } from '../engine/mastery';
import { joinParty, leaveParty, normalizeParty, PARTY_POOL, recommendParty, swapIn, type Party } from '../engine/party';
import type { Difficulty } from '../engine/session';
import type { MasteryMap } from '../engine/types';
import { freshSave, masteryOf, mergeSave, partyMine, stageProgress, type PlayRecord, type SaveData, type SavedData } from './saveData';

export { freshSave, type PlayRecord, type SaveData };

export type Screen = 'title' | 'choose' | 'intro' | 'home' | 'battle' | 'result' | 'gacha' | 'evolve' | 'zukan' | 'party' | 'fusion';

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
  /** どの しま（だん）の バトルだったか */
  dan: number;
  /** きょうの なかま（ぼうけんで バッグに 入った子・3びきまで）。リザルトで まとめて あける */
  drops: DropResult[];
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
  /** がったい: ベースに そざい（1〜2ひき）を あわせる。できない時は null（なにも かわらない） */
  fuseMons: (baseId: string, materials: readonly string[]) => FusionRecord | null;
  /** 保護者メニュー: さいごの がったいを もどす（1回分）。もどせたら true */
  undoLastFusion: () => boolean;
  /** 保護者メニュー: バックアップを 読みこんで いまの セーブと 入れかえる */
  importSave: (save: SaveData) => void;
  resetAll: () => void;
}

/** おすすめ編成（あいぼうの ぞくせいも 見て、3すくみが かぶらない子を えらびやすくする）。 */
export function recommendFor(save: SaveData): Party {
  return recommendParty(partyMine(save), PARTY_POOL, undefined, undefined, {
    partnerType: save.partner ? PARTNERS[save.partner].type : undefined,
  });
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
        const dan = save.currentDan;
        const sessionId = save.sessionCount + 1;
        const before = masteryOf(save, dan);
        const stage = stageProgress(save, dan);
        const after = applyResults(before, battle.results, sessionId);
        const firstTry = battle.results.filter((r) => r.firstTryCorrect).length;
        const unlockedNow = allMastered(after);
        const isBoss = battle.mode === 'boss';
        const bossFirstDefeat = isBoss && !stage.bossDefeated;
        // きょうの さいしょの クリア: チケット1まい ＋ スタンプ1こ（端末の ローカル日付）
        const { state: daily, grant } = grantDaily(save, dayKey(new Date()));
        const gained = battle.medalsEarned + grant.medalBonus;
        // であった子に「みた」しるし → バッグの子が なかまに なる（いま いる数 +1）
        const met = battle.enemies.slice(0, battle.enemyIndex + 1).flatMap((e) => (e.id && !isBoss ? [e.id] : []));
        const { collection, results: drops } = applyDrops(markSeen(save.collection, met), isBoss ? [] : battle.drops);
        const record: PlayRecord = {
          at: Date.now(),
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: battle.medalsEarned,
          maxCombo: battle.maxCombo,
          seconds: Math.round(seconds),
          dan,
        };
        const summary: SessionSummary = {
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: battle.medalsEarned,
          maxCombo: battle.maxCombo,
          before,
          after,
          bossJustUnlocked: !stage.bossUnlocked && unlockedNow,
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
          dan,
          drops,
        };
        const stages = {
          ...save.stages,
          [dan]: { unlocked: true, bossUnlocked: stage.bossUnlocked || unlockedNow, bossDefeated: stage.bossDefeated || isBoss },
        };
        // ぬしを たおすと、順番で 次の「あそべる」しまが ひらく（いまは 5のしま だけなので まだ ない）
        const next = isBoss ? nextPlayableDan(dan) : null;
        if (next !== null) stages[next] = { ...stageProgress(save, next), unlocked: true };
        set({
          summary,
          screen: bossFirstDefeat ? 'evolve' : 'result',
          save: {
            ...save,
            masteryByDan: { ...save.masteryByDan, [dan]: after },
            stages,
            collection,
            sessionCount: sessionId,
            medals: save.medals + gained,
            totalMedals: save.totalMedals + gained,
            dailyDay: daily.dailyDay,
            dailyTickets: daily.dailyTickets,
            stamps: daily.stamps,
            shinyBoost: daily.shinyBoost,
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
        if ((partyMine(save)[id]?.count ?? 0) === 0) return false;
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
            party: normalizeParty(swapIn(s.save.party, slot, id), partyMine(s.save), PARTY_POOL),
          },
        })),

      leaveParty: (id) => set((s) => ({ save: { ...s.save, party: leaveParty(s.save.party, id) } })),

      autoParty: () =>
        set((s) => ({
          pendingJoin: null,
          save: { ...s.save, party: recommendFor(s.save) },
        })),

      setPendingJoin: (id) => set({ pendingJoin: id }),

      setReducedFx: (on) => set((s) => ({ save: { ...s.save, reducedFx: on } })),

      setDifficulty: (difficulty) => set((s) => ({ save: { ...s.save, difficulty } })),

      fuseMons: (baseId, materials) => {
        const { save } = get();
        try {
          const { collection, evoPoints, record } = fuse({ collection: save.collection, evoPoints: save.evoPoints }, baseId, materials);
          set({ save: { ...save, collection, evoPoints, lastFusion: record } });
          return record;
        } catch {
          return null;
        }
      },

      undoLastFusion: () => {
        const { save } = get();
        const record = save.lastFusion;
        if (!record) return false;
        const { collection, evoPoints } = undoFusion({ collection: save.collection, evoPoints: save.evoPoints }, record);
        const next = { ...save, collection, evoPoints, lastFusion: null };
        // しんか後の子が いなくなった時は、パーティからも 外れる（ほかの子は そのまま）
        set({ save: { ...next, party: normalizeParty(next.party, partyMine(next), PARTY_POOL) } });
        return true;
      },

      importSave: (save) => set({ save: mergeSave(save), screen: 'title', summary: null, pendingJoin: null }),

      resetAll: () => set({ save: freshSave(), screen: 'title', summary: null, pendingJoin: null }),
    }),
    {
      name: 'kakemon-phase0-save',
      // セーブの かたちの ちがいは mergeSave が 見る（persist の version は かえない: かえると 古いセーブが すてられる）
      version: 1,
      partialize: (s) => ({ save: s.save }),
      merge: (persisted, current) => {
        const saved = (persisted as { save?: SavedData } | undefined)?.save;
        return { ...current, save: mergeSave(saved) };
      },
    },
  ),
);
