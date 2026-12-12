import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PARTNERS, wildRarityOf, type PartnerKey } from '../data/monsters';
import { isStageDan, nextPlayableDan, stageOf } from '../data/stages';
import type { BattleMode, BattleState } from '../engine/battle';
import { dayKey, drawWithTicket, grantDaily, type DailyGrant } from '../engine/daily';
import { completeDungeon, dungeonReward, type DungeonTheme } from '../engine/dungeon';
import { applyDrops, markSeen, type DropResult } from '../engine/drops';
import { fuse, undoFusion, type FusionRecord } from '../engine/fusion';
import type { GachaResult } from '../engine/gacha';
import { allMastered, applyResults } from '../engine/mastery';
import { questCleared } from '../engine/quest';
import { joinParty, leaveParty, normalizeParty, PARTY_POOL, recommendParty, swapIn, type Party } from '../engine/party';
import { resultsByDan, type Difficulty } from '../engine/session';
import type { MasteryMap } from '../engine/types';
import { freshSave, introSeen, masteryOf, mergeSave, openDans, partyMine, stageProgress, type PlayRecord, type SaveData, type SavedData } from './saveData';

export { freshSave, type PlayRecord, type SaveData };

export type Screen = 'title' | 'choose' | 'intro' | 'home' | 'map' | 'quest' | 'battle' | 'result' | 'gacha' | 'evolve' | 'zukan' | 'party' | 'fusion';

/**
 * バトルの ばしょ（保存しない）。出題・おぼえ度の 判定は どこでも 同じ。かわるのは てきの つよさと ごほうび だけ。
 * - quest: ぼうけんマップの マス（1〜6。おくの マスほど てきが つよい）。ぬしバトルでは つかわない。
 * - dungeon: きょうの ダンジョン。day は 入った日（その日の テーマ）。practice は クリアした あとの れんしゅう（ごほうびなし）。
 */
export type BattleVenue = { kind: 'quest'; tile: number } | { kind: 'dungeon'; theme: DungeonTheme; day: string; practice: boolean };

export const DEFAULT_VENUE: BattleVenue = { kind: 'quest', tile: 1 };

/** リザルトに 見せる ダンジョンの まとめ。 */
export interface DungeonSummary {
  theme: DungeonTheme;
  /** その日の さいしょの クリア（ごほうびを もらった） */
  first: boolean;
  /** れんしゅう（クリアした あとの 2回目から） */
  practice: boolean;
  /** おりた かいすう（はらした かず） */
  floors: number;
  /** いちばん ふかい きろくを こうしん した */
  newBest: boolean;
  /** テーマの ボーナス（おたからデーの 2ばいぶん）と たからばこ。medals に ふくまれる */
  themeBonus: number;
  chest: number;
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
  /** この ぬしバトルで モヤが はれて ひらいた 次の しま（なければ null） */
  unlockedDan: number | null;
  /** この ぬしバトルで あいぼうが しんかした（はじめて ぬしを たおした時 だけ） */
  partnerEvolved: boolean;
  /** おさらい（まえの しまの 3問）: どの だんで、いくつ いっぱつで できたか。おさらいなしは null */
  review: { dan: number; total: number; firstTry: number } | null;
  /** きょうの ダンジョンの まとめ（ぼうけん・ぬしバトルは null） */
  dungeon: DungeonSummary | null;
}

/** ガチャに 出る子: ひらいている しまの やせいモン（しまの 順番どおり）。 */
export function gachaPool(save: Pick<SaveData, 'stages'>): string[] {
  return openDans(save).flatMap((dan) => stageOf(dan).wildIds);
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
  /** バトルの ばしょ（ぼうけんマップの マス / きょうの ダンジョン）。保存しない */
  battleVenue: BattleVenue;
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
  /** しまえらび: ひらいている しまへ いく（はじめての しまは とびいしから） */
  selectIsland: (dan: number) => void;
  /** 保護者メニュー: しまを 手で ひらく（あそべる しま だけ）。ひらけたら true */
  unlockIsland: (dan: number) => boolean;
  /** venue を わたさない時は ぼうけんマップの マス 1（いままでと 同じ つよさ） */
  startBattle: (mode: BattleMode, venue?: BattleVenue) => void;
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
      battleVenue: DEFAULT_VENUE,
      battleKey: 0,
      summary: null,
      pendingJoin: null,
      save: freshSave(),

      go: (screen) => set({ screen }),

      startFromTitle: () => {
        const { save } = get();
        if (!save.partner) set({ screen: 'choose' });
        else if (!introSeen(save, save.currentDan)) set({ screen: 'intro' });
        else set({ screen: 'home' });
      },

      startNewGame: () => set({ save: freshSave(), screen: 'choose', summary: null, pendingJoin: null }),

      choosePartner: (key) => set((s) => ({ save: { ...s.save, partner: key, partnerStage: 1 }, screen: 'intro' })),

      finishIntro: () =>
        set((s) => {
          const dan = s.save.currentDan;
          const introDans = introSeen(s.save, dan) ? s.save.introDans : [...s.save.introDans, dan];
          return { save: { ...s.save, introDone: true, introDans }, screen: 'home' };
        }),

      selectIsland: (dan) => {
        const { save } = get();
        if (!isStageDan(dan) || !stageOf(dan).playable || !stageProgress(save, dan).unlocked) return;
        const next = { ...save, currentDan: dan };
        set({ save: next, screen: introSeen(next, dan) ? 'home' : 'intro' });
      },

      unlockIsland: (dan) => {
        const { save } = get();
        if (!isStageDan(dan) || !stageOf(dan).playable || stageProgress(save, dan).unlocked) return false;
        set({ save: { ...save, stages: { ...save.stages, [dan]: { ...stageProgress(save, dan), unlocked: true } } } });
        return true;
      },

      startBattle: (mode, venue) =>
        set((s) => ({
          battleMode: mode,
          // ダンジョンは ぼうけん（12問）だけ。ぬしバトルは いつも ぼうけんマップの おく
          battleVenue: mode === 'adventure' && venue ? venue : DEFAULT_VENUE,
          battleKey: s.battleKey + 1,
          screen: 'battle',
        })),

      completeBattle: (battle, seconds) => {
        const { save, battleVenue } = get();
        const dan = save.currentDan;
        const sessionId = save.sessionCount + 1;
        const before = masteryOf(save, dan);
        const stage = stageProgress(save, dan);
        // おさらいの 問題は まえの しまの おぼえ度に 入る（この しまの 9問は この しまへ）
        const byDan = resultsByDan(battle.questions, battle.results, dan);
        const after = applyResults(before, byDan.get(dan) ?? [], sessionId);
        const masteryByDan = { ...save.masteryByDan, [dan]: after };
        let review: SessionSummary['review'] = null;
        const otherDans = [...byDan.keys()].filter((d) => d !== dan && isStageDan(d));
        for (const d of otherDans) {
          const results = byDan.get(d) ?? [];
          masteryByDan[d] = applyResults(masteryOf(save, d), results, sessionId);
          // 「○のだんの おさらい」は まえの しま 1つの時だけ 見せる（ダンジョンの ミックス出題は いろんな だんが まざる）
          review = otherDans.length === 1 ? { dan: d, total: results.length, firstTry: results.filter((r) => r.firstTryCorrect).length } : null;
        }
        const firstTry = battle.results.filter((r) => r.firstTryCorrect).length;
        const unlockedNow = allMastered(after);
        const isBoss = battle.mode === 'boss';
        const bossFirstDefeat = isBoss && !stage.bossDefeated;
        // あいぼうの しんかは はじめて ぬしを たおした時（1回だけ）
        const partnerEvolved = bossFirstDefeat && save.partnerStage === 1;
        // ぬしを たおすと、順番で 次の「あそべる」しまの モヤが はれる
        const next = isBoss ? nextPlayableDan(dan) : null;
        const unlockedDan = next !== null && !stageProgress(save, next).unlocked ? next : null;
        // きょうの さいしょの クリア: チケット1まい ＋ スタンプ1こ（端末の ローカル日付）
        const { state: daily, grant } = grantDaily(save, dayKey(new Date()));
        // きょうの ダンジョン: その日の さいしょの クリアで テーマの ボーナス ＋ たからばこ（れんしゅうは なし）
        const inDungeon = !isBoss && battleVenue.kind === 'dungeon' ? battleVenue : null;
        const dungeonDone = inDungeon ? completeDungeon(save, inDungeon.day, battle.cleared, inDungeon.practice) : null;
        const reward = inDungeon && dungeonDone ? dungeonReward(inDungeon.theme, battle.medalsEarned, dungeonDone.first) : null;
        const dungeon: DungeonSummary | null =
          inDungeon && dungeonDone && reward
            ? { theme: inDungeon.theme, first: dungeonDone.first, practice: !dungeonDone.first, floors: battle.cleared, newBest: dungeonDone.newBest, themeBonus: reward.themeBonus, chest: reward.chest }
            : null;
        // バトルの メダル ＋ ダンジョンの ごほうび（リザルトで いっしょに 数える）
        const earned = battle.medalsEarned + (reward?.total ?? 0);
        const gained = earned + grant.medalBonus;
        // であった子に「みた」しるし → バッグの子が なかまに なる（いま いる数 +1）
        const met = battle.enemies.slice(0, battle.enemyIndex + 1).flatMap((e) => (e.id && !isBoss ? [e.id] : []));
        const { collection, results: drops } = applyDrops(markSeen(save.collection, met), isBoss ? [] : battle.drops);
        const record: PlayRecord = {
          at: Date.now(),
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: earned,
          maxCombo: battle.maxCombo,
          seconds: Math.round(seconds),
          dan,
        };
        const summary: SessionSummary = {
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: earned,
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
          unlockedDan,
          partnerEvolved,
          review,
          dungeon,
        };
        // ぼうけんマップの コマ: すすんだ マスは おぼえておく（ほうせきが うすく なっても もどらない）
        const bossUnlocked = stage.bossUnlocked || unlockedNow;
        const questBest = questCleared(after, bossUnlocked, stage.questBest);
        const stages: SaveData['stages'] = {
          ...save.stages,
          [dan]: { unlocked: true, bossUnlocked, bossDefeated: stage.bossDefeated || isBoss, ...(questBest > 0 ? { questBest } : {}) },
        };
        if (next !== null) stages[next] = { ...stageProgress(save, next), unlocked: true };
        set({
          summary,
          screen: bossFirstDefeat ? 'evolve' : 'result',
          save: {
            ...save,
            masteryByDan,
            stages,
            collection,
            sessionCount: sessionId,
            medals: save.medals + gained,
            totalMedals: save.totalMedals + gained,
            dailyDay: daily.dailyDay,
            dailyTickets: daily.dailyTickets,
            stamps: daily.stamps,
            shinyBoost: daily.shinyBoost,
            ...(dungeonDone ? dungeonDone.state : {}),
            partnerStage: partnerEvolved ? 2 : save.partnerStage,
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
            gachaPool(save),
            Math.random,
            wildRarityOf,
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
