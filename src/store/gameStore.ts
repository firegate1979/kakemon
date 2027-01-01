import { newReplay, replayAnswer, type IslandReplay } from '../engine/islandReplay';
import { getTrack, recordZpd, setZpdFixed } from '../engine/zpd';
import {festivalDay,festivalOffer,festivalReward} from '../festival/schedule';
import {skippedFestival,queueFestival} from '../festival/reportQueue';
import type {Form,Probe} from '../festival/anchors';
import type { QuestionOp } from '../engine/types';
import { adventureMedalCap, adventureMedals, challengeReward, dungeonDans, eligibleRematch, frontierDan, isGraduated, landfallMon, scoutDan } from '../engine/challenge';
import { recordReviewCare, sosDans, SOS_MEDAL_CAP } from '../engine/reviewCare';
import type { MathMix } from '../engine/curriculum';
import type { EnemyStars } from '../engine/enemyStars';
import { SESSION_LENGTH } from '../engine/session';
import { awardEquipment, rollBossEquipment, rollEncounterEquipment, rollGachaEquipment, type EquipmentReward } from '../engine/equipmentRewards';
import { buyItem, itemAvailable, maxUnlockedEquipRarity, SHOP_ITEMS, SHOP_SLOTS, shopItem, undoPurchase, type ShopItemId, type ShopSlot } from '../engine/shop';
import { recordAdvanced, remainderUnlocked, templeUnlocked, type AdvancedMode, type AdvancedTopic } from '../engine/advanced';
import { divisionDans, divisionUnlocked, isDivisionFact, recordDivision } from '../engine/division';
import { recordSansu, type SansuMode } from '../engine/sansu';
import { recordMissedFacts, recordTimes, type QuickPace } from '../engine/battleBonuses';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MONS, PARTNERS, rarityOf, wildRarityOf, ZUKAN_TOTAL, type PartnerStage, type PartnerKey } from '../data/monsters';
import { CONTINENT_ORDER, isStageDan, nextPlayableDan, STAGE_ORDER, stageOf } from '../data/stages';
import type { BattleMode, BattleState } from '../engine/battle';
import { waveRemainingHp } from '../engine/battle';
import { dayKey, drawDailyGacha as drawDailyGachaEngine, drawWithTicket, grantDaily, type DailyGrant } from '../engine/daily';
import { completeDungeon, dungeonFloor, dungeonRecordBonus, dungeonReward, type DungeonTheme } from '../engine/dungeon';
import { applyDrops, markSeen, type DropResult } from '../engine/drops';
import { bestMaterials, evolvableBases, fuse, previewFusion, undoFusion, type FusionRecord } from '../engine/fusion';
import { draw as drawGachaEngine, drawFive, GACHA_COST, mileageShards, type GachaResult } from '../engine/gacha';
import { allMastered, applyResults } from '../engine/mastery';
import {
  adventureTierForNode,
  advanceSugoroku,
  diceForBattle,
  isBlockedAtWall,
  isSugorokuBranch,
  MAX_DICE,
  calculationTile,
  type CalculationTile,
  pickSugorokuAlly,
  QUEST_STEPS,
  questCleared,
  rollDice,
  STRONG_MOYA_BONUS,
  CALCULATION_MEDALS,
  SUGOROKU_FORK_NODE,
  SUGOROKU_GOAL,
  SUGOROKU_MAP,
  SUGOROKU_START,
  SUGOROKU_WALL1_NODE,
  SUGOROKU_WALL2_NODE,
  type SugorokuBranch,
  type SugorokuMoveResult,
  type SugorokuNodeId,
} from '../engine/quest';
import type { Rng } from '../engine/rng';
import { canPlaceMember, joinParty, leaveParty, normalizeParty, PARTY_POOL, PARTY_SIZE, recommendParty, rolePower, swapIn, teamPower, teamStats, type Party } from '../engine/party';
import { unitOf } from '../engine/scale';
import {
  expectedAccuracy,
  expectedCounterRate,
  forecastReason,
  forecastWall,
  isWallTile,
  nextWallTile,
  NUSHI_TILE,
  recommendForWall,
  revengeCut,
  WALL_DIFFICULTY,
  WALL_REWARD,
  wallMedals,
  wallEnemy,
  wallEnemyId,
  wallMinions,
  wallRage,
  wallWon,
  recommendedWallPower,
  type WallRecommendContext,
  type WallForecast,
  type WallTile,
} from '../engine/wall';
import { evolveKiwami, KIWAMI_COST, KIWAMI_RECIPES, kiwamiRecipe } from '../engine/kiwami';
import { ANNIVERSARY_COUNT, awardKuku, bossShardGift, fuseMyth, grantMythShards, KUKU_REWARD, MYTH_COST, ZUKAN_COMPLETE_MEDALS, zukanFound } from '../engine/shinwa';
import { resultsByDan, type Difficulty, type EnemyPlan } from '../engine/session';
import { learnedPartnerSkills } from '../engine/partnerSkills';
import { guardAdvice, missingGuardTypes, selectDefeatAdvice, type DefeatAdvice } from '../engine/defeatAdvice';
import { MULTIPLIERS, type MasteryMap, type Question, type QuestionLevel, type QuestionResult } from '../engine/types';
import {
  validCommandId,
  bossOpen,
  defaultWallThrill,
  defeatedBossIds,
  freshSave,
  introSeen,
  masteryOf,
  mergeSave,
  openDans,
  partyMine,
  questWalls,
  stageProgress,
  sugorokuNodeOf,
  wallLosses,
  type PlayRecord,
  type SaveData,
  type SavedData,
  type StageProgress,
} from './saveData';

export { freshSave, type PlayRecord, type SaveData };

export type Screen = 'shop' | 'title' | 'choose' | 'intro' | 'home' | 'map' | 'quest' | 'battle' | 'result' | 'gacha' | 'evolve' | 'zukan' | 'party' | 'fusion' | 'festival';

/**
 * バトルの ばしょ（保存しない）。出題・おぼえ度の 判定は どこでも 同じ。かわるのは てきの つよさと ごほうび だけ。
 * - quest: ぼうけんマップの マス（1〜6。おくの マスほど てきが つよい）。ぬしバトルでは つかわない。
 * - dungeon: きょうの ダンジョン。day は 入った日（その日の テーマ）。practice は クリアした あとの れんしゅう（ごほうびなし）。
 */
export type BattleVenue =
  | { kind: 'temple' }
  | { kind: 'quest'; tile: number; strong?: boolean }
  | { kind: 'dungeon'; theme: DungeonTheme; day: string; practice: boolean }
  /** かべバトル（おおモヤ③⑥・ぬし）。9問（ぬしは18問）で モヤを はらう */
  | { kind: 'wall'; tile: WallTile };

export const DEFAULT_VENUE: BattleVenue = { kind: 'quest', tile: 1 };
/** ぬしバトル（かべの さいご）。 */
export const NUSHI_VENUE: BattleVenue = { kind: 'wall', tile: NUSHI_TILE };

/** リザルトに 見せる かべバトルの まとめ。 */
export interface WallSummary {
  tile: WallTile;
  /** モヤを 0 に できた */
  won: boolean;
  /** のこった モヤ と さいだいの モヤ（「おしい！ あと ○○！」） */
  remaining: number;
  maxHp: number;
  /** はじめて かった（ごほうびを もらった） */
  firstWin: boolean;
  rewardMon: DropResult | null;
  /** 負けた時: つぎの ちょうせんで うすく なる モヤ（%。0 = もう かった かべの れんしゅう） */
  revengeNext: number;
  /** 負けた時: もう リベンジが さいだいまで きいている */
  revengeMax: boolean;
}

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
  /** しんきろくの ボーナス（medals に ふくまれる。きろくなしからの 1回目は 0） */
  recordBonus: number;
}

/** リザルト画面に見せる、直前のセッションのまとめ。 */
export interface SessionSummary {
  enemyStars?: EnemyStars;
  graduatedDans?: number[];
  landfall?: DropResult;
  scoutDan?: number;
  rescuedIsland?: boolean;
  guest?: { id: string; joined: boolean; medals: number };
  challengerEarned?: number;
  temple?: boolean;
  challengeEquipment?: EquipmentReward;
  challengeShard?: boolean;
  starVictory?: boolean;

  retreated: boolean;
  defeat?: DefeatSummary;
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
  bossMarksEarned?: number;
  /** この ぬしバトルで あいぼうが しんかした（はじめて ぬしを たおした時 だけ） */
  partnerEvolved: boolean;
  partnerStageBefore?: PartnerStage;
  /** おさらい（まえの しまの 3問）: どの だんで、いくつ いっぱつで できたか。おさらいなしは null */
  review: { dan: number; total: number; firstTry: number } | null;
  /** きょうの ダンジョンの まとめ（ぼうけん・ぬしバトルは null） */
  dungeon: DungeonSummary | null;
  mythShardsEarned: number;
  kukuJoined: boolean;
  /** かべバトルの まとめ（ふつうの ぼうけん・ダンジョンは null） */
  wall: WallSummary | null;
  /** この バトルで かくとく した サイコロ回数（ぼうけん +1 / ノーミス +2） */
  diceEarned: number;
  /** ノーミスで サイコロ 2回 かくとく したか */
  noMissDice: boolean;
  /** つよいモヤマス クリアの ボーナス メダル（medals に ふくまれる） */
  strongBonus: number;
  equipmentReward: EquipmentReward | null;
  quickHits: number;
  preyClears: number;
}

/** すごろくの サイコロで 止まったマスの できごと。 */
export type SugorokuTileEvent =
  | { kind: 'calculation'; tile: CalculationTile; node: SugorokuNodeId }
  | { kind: 'treasure'; medals: number; alreadyClaimed: boolean }
  | { kind: 'ally'; drop: DropResult | null; rare: boolean; alreadyClaimed: boolean }
  | { kind: 'powerup'; alreadyActive: boolean }
  | { kind: 'extraDice'; added: number; alreadyClaimed: boolean }
  | { kind: 'strongMoya'; tier: number; bonus: number }
  | { kind: 'back'; from: SugorokuNodeId; to: SugorokuNodeId }
  | { kind: 'wall'; wall: WallTile; stoppedEarly: boolean }
  | { kind: 'boss'; stoppedEarly: boolean; bossOpen: boolean }
  | { kind: 'adventure'; tier: number };

export interface SugorokuRollOutcome {
  dan: number;
  move: SugorokuMoveResult;
  event: SugorokuTileEvent;
  challengeEquipment?: EquipmentReward;
  challengeShard?: boolean;
}

/** ガチャに 出る子: ひらいている しまの やせいモン（しまの 順番どおり）。 */
export function gachaPool(save: Pick<SaveData, 'stages'>): string[] {
  return openDans(save).flatMap((dan) => stageOf(dan).wildIds);
}

/** ガチャ1回の結果（チケットで タダだったか・いろちがい かくてい・確率2倍を つかったか も わかる）。 */
export interface GachaDraw extends GachaResult {
  shardsEarned: number;
  equipmentReward: EquipmentReward | null;
  free: boolean;
  boosted: boolean;
  rateUp: boolean;
}

function gachaEquipment(save: SaveData, count: number) {
  let shop = save.shop;
  const maxRarity = maxUnlockedEquipRarity(save.stages);
  let medals = 0;
  const rewards = Array.from({ length: count }, () => {
    const award = awardEquipment(shop, rollGachaEquipment(maxRarity, Math.random));
    shop = award.shop;
    medals += award.reward?.duplicateMedals ?? 0;
    return award.reward;
  });
  const shardsEarned = mileageShards(save.gachaCount, count);
  return {
    save: {
      ...save,
      shop,
      medals: save.medals + medals,
      totalMedals: save.totalMedals + medals,
      gachaCount: save.gachaCount + count,
      mythShards: save.mythShards + shardsEarned,
    },
    rewards,
    shardsEarned,
  };
}

// Keep legacy aggregate history for charts/unlocks, but do not let its old speed rule
// promote one operation because of the other. New fixed levels never count as promotion.
function study(save:SaveData,questions:readonly Question[],results:readonly QuestionResult[],day:string) {
  const zpd=recordZpd(save.zpd,questions,results,day);
  const history=recordSansu(save.sansu,results,0);
  // Preserve earlier advanced unlock eligibility even after an adaptive downshift.
  const level=Math.max(save.sansu.level,Math.min(getTrack(zpd,'add').auto,getTrack(zpd,'sub').auto)) as QuestionLevel;
  return {zpd,sansu:{...history,level}};
}
const LOG_LIMIT = 60;

export type IslandCommandStatus = 'applied'|'duplicate'|'deferred'|'locked'|'invalid'|'storage-error';
interface GameStore {
  festivalForm?:Form;
  startFestival:()=>void;
  finishFestival:(epoch:number,probe:Probe)=>boolean;
  applyIslandCommand:(dan:number,commandId:string)=>IslandCommandStatus;
  /** Family cloud: replace the save with a merged cloud document (title / home / map only). Never a reset: the epoch is the merged one. */
  applyCloudMerge:(save:SaveData,envelope:string)=>boolean;
  replay:IslandReplay|null;
  startIslandReplay:(dan:number)=>boolean;
  answerReplay:(turn:number,choice:number,branch?:SugorokuBranch)=>void;
  setOpLevel:(op:QuestionOp,level:QuestionLevel|null,dan?:number)=>void;
  screen: Screen;
  battleMode: BattleMode;
  /** バトルの ばしょ（ぼうけんマップの マス / きょうの ダンジョン）。保存しない */
  battleVenue: BattleVenue;
  /** バトル画面を作り直すためのキー */
  battleKey: number;
  summary: SessionSummary | null;
  /** ガチャの「いっしょに いく！」で、こうたい相手を えらんでいる子（保存しない） */
  pendingJoin: string | null;
  /** しんか後の「なかまに いれる」で、もといた ベースの スロットを 光らせるためにおぼえる（保存しない） */
  pendingSwapBase: string | null;
  /** なかま画面の「しんか させる」で がったい画面に もっていく ベースの子（保存しない） */
  fusionBase: string | null;
  fusionAltar: boolean;
  /** とびいしを おえた・もどる時に どこへ かえるか（保存しない）。 */
  introReturnTo: 'home' | 'quest';
  /** この バトルが パワーアップ（ひっさつ まんたん開始）を つかうか（保存しない）。 */
  battlePowerUp: boolean;
  battleRevenge: boolean;
  save: SaveData;

  go: (screen: Screen) => void;
  shopReturnTo: Screen;
  leaveShop: () => void;
  buyEquipment: (id: ShopItemId) => boolean;
  equipItem: (slot: ShopSlot, id: ShopItemId | null) => void;
  setShopWish: (id: ShopItemId | null) => void;
  undoShopPurchase: () => boolean;
  startFromTitle: () => void;
  startNewGame: () => void;
  choosePartner: (key: PartnerKey) => void;
  finishIntro: () => void;
  /** しまえらび: ひらいている しまを えらんで すごろくマップへ（はじめての しまは とびいしから すごろくマップへ） */
  selectIsland: (dan: number) => void;
  /** わかれみち: いまの しまの ルートを えらぶ */
  chooseSugorokuBranch: (branch: SugorokuBranch) => void;
  /** すごろく: サイコロを 1回 消費して すすみ、マスの できごとを おこす */
  rollSugorokuDice: (opts?: { branch?: SugorokuBranch; rng?: Rng }) => SugorokuRollOutcome | null;
  /** 保護者メニュー: しまを 手で ひらく（あそべる しま だけ）。ひらけたら true */
  unlockIsland: (dan: number) => boolean;
  /** 保護者メニュー: 指定の島より前の島をクリア済み（ぬし撃破・卒業）にして、この島から始める。 */
  startFromIsland: (dan: number) => boolean;
  claimCalculationTile: (node: SugorokuNodeId, result: QuestionResult, question?: Question) => number;
  celebrateDivision: () => void;
  /** venue を わたさない時は ぼうけんマップの マス 1（いままでと 同じ つよさ） */
  startBattle: (mode: BattleMode, venue?: BattleVenue) => void;
  completeBattle: (battle: BattleState, seconds: number) => void;
  /** デイリーガチャ（チケット 1まい 消費・タダ・確率2倍）を 1回。 */
  drawFiveGacha: () => GachaDraw[] | null;
  drawDailyGacha: () => GachaDraw | null;
  /** ガチャを 1回。mode なしなら チケット優先、'medal' なら 20メダル通常ガチャ、'daily' なら デイリーガチャ */
  drawGacha: (opts?: { mode?: 'auto' | 'medal' | 'daily' }) => GachaDraw | null;
  /** なかまに くわえる。あきが なければ false（こうたい相手を えらんでもらう） */
  joinParty: (id: string) => boolean;
  swapParty: (slot: number, id: string) => void;
  leaveParty: (id: string) => void;
  autoParty: () => void;
  setPendingJoin: (id: string | null, swapBase?: string | null) => void;
  /** なかま画面 → がったい画面: この子を ベースに して ひらく（null で けす） */
  setFusionBase: (id: string | null, altar?: boolean) => void;
  setReducedFx: (on: boolean) => void;
  setBgmEnabled: (on: boolean) => void;
  setBgmMusicEnabled: (on: boolean) => void;
  setSfxEnabled: (on: boolean) => void;
  setBgmVolume: (volume: number) => void;
  /** てきの つよさ。かべの スリルは「やりごたえ」で ON・「ふつう」「やさしい」で OFF に そろえる（あとから べつに きりかえられる） */
  setDifficulty: (difficulty: Difficulty) => void;
  /** かべの スリル（じかん＆まちがい）の ON / OFF */
  setWallThrill: (on: boolean) => void;
  setAdvancedMode: (topic: AdvancedTopic, mode: AdvancedMode) => void;
  celebrateAdvanced: (topic: AdvancedTopic) => void;
  setSansuMode: (mode: SansuMode) => void;
  setMathMix: (mix: MathMix) => void;
  setFixedSansuLevel: (level: QuestionLevel | null) => void;
  setUpwardInvites: (enabled: boolean) => void;
  setQuickPace: (pace: QuickPace) => void;
  /** がったい: ベースに そざい（1〜2ひき）を あわせる。できない時は null（なにも かわらない） */
  fuseMons: (baseId: string, materials: readonly string[]) => FusionRecord | null;
  evolveKiwamiMon: (target: string) => boolean;
  fuseMythMons: (base: string, target: string) => boolean;
  claimZukanAnniversary: () => boolean;
  claimZukanComplete: () => boolean;
  /** 保護者メニュー: さいごの がったいを もどす（1回分）。もどせたら true */
  undoLastFusion: () => boolean;
  /** 保護者メニュー: バックアップを 読みこんで いまの セーブと 入れかえる */
  importSave: (save: SaveData) => void;
  resetAll: () => void;
}

/** いまの しまで つぎに こえる かべ（ぜんぶ こえていたら null）。 */
export function nextWallOf(save: SaveData, dan: number = save.currentDan): WallTile | null {
  return nextWallTile(stageProgress(save, dan));
}

/** かべの 予報（ちょうせん前に 見せる）。 */
export interface WallOutlook {
  tile: WallTile;
  enemy: EnemyPlan;
  minions: EnemyPlan[];
  forecast: WallForecast;
  power: number;
  recommendedPower: number;
  /** りゆう（1ぎょう） */
  reason: string;
  /** これまでに 負けた 回数 と、リベンジで うすく なっている わりあい（%） */
  losses: number;
  revenge: number;
  /** もう かった かべ（もういちど あそぶだけ） */
  won: boolean;
  cheer?: StageProgress["nushiLoss"];
  missingGuards: ReturnType<typeof missingGuardTypes>;
}

/** いまの パーティで その かべに いどんだ時の 予報。 */
export function wallOutlook(save: SaveData, tile: WallTile, dan: number = save.currentDan): WallOutlook {
  const stage = stageProgress(save, dan);
  const won = wallWon(stage, tile);
  const losses = won ? 0 : wallLosses(stage, tile);
  const enemy = wallEnemy(dan, tile, save.difficulty, losses);
  const minions = wallMinions(dan, tile, save.difficulty, losses);
  const mine = partyMine(save);
  const party = save.party.filter((id) => MONS[id]).slice(0, PARTY_SIZE);
  const team = teamStats(party, save.partnerStage, undefined, save.partner ? PARTNERS[save.partner].type : undefined, unitOf(dan), save.shop.equipment, save.plus);
  const forecast = forecastWall(
    team,
    enemy,
    dan,
    expectedAccuracy(masteryOf(save, dan)),
    WALL_DIFFICULTY[save.difficulty].regen,
    tile === NUSHI_TILE ? { rage: wallRage(dan, tile, save.difficulty) } : null,
    minions,
    expectedCounterRate(masteryOf(save, dan), save.difficulty),
    save.difficulty,
  );
  const revenge = Math.round(revengeCut(losses, save.difficulty) * 100);
  const reason = forecastReason(forecast, enemy.type, {
    emptySlot: party.length < PARTY_SIZE && PARTY_POOL.some((id) => (mine[id]?.count ?? 0) > 0 && !party.includes(id)),
    canEvolve: evolvableBases(mine, save.evoPoints, save.plus, save.directEvoPoints).length > 0,
    revenge,
  });
  return {
    tile, enemy, minions, forecast, reason, losses, revenge, won,
    cheer: tile === NUSHI_TILE && !won ? stage.nushiLoss : undefined,
    missingGuards: missingGuardTypes(team.partnerType, team.allyTypes ?? [], [enemy.type, ...minions.map((m) => m.type)]),
    power: teamPower(team).total,
    recommendedPower: recommendedWallPower(dan, tile, save.difficulty, losses),
  };
}

/**
 * おすすめ編成。いまの しまに まだ こえていない かべが あれば、その かべに 合わせて えらぶ
 * （◎ とくいな子の ついげき 2ばい・ガード と、ダウンしにくさ を 見る）。
 * かべを ぜんぶ こえた しまでは、つよい順（あいぼうの ぞくせいも 見て、3すくみが かぶらない子を えらびやすくする）。
 */
export function recommendFor(save: SaveData): Party {
  const partnerType = save.partner ? PARTNERS[save.partner].type : undefined;
  const tile = save.partner ? nextWallOf(save) : null;
  if (tile !== null) {
    const dan = save.currentDan;
    const losses = wallLosses(stageProgress(save, dan), tile);
    return recommendForWall(partyMine(save), PARTY_POOL, {
      dan,
      enemy: wallEnemy(dan, tile, save.difficulty, losses),
      minions: wallMinions(dan, tile, save.difficulty, losses),
      evolved: save.partnerStage,
      partnerType,
      equipment: save.shop.equipment,
      plus: save.plus,
      regen: WALL_DIFFICULTY[save.difficulty].regen,
      difficulty: save.difficulty,
      accuracy: expectedAccuracy(masteryOf(save, dan)),
      counterRate: expectedCounterRate(masteryOf(save, dan), save.difficulty),
      nushi: tile === NUSHI_TILE ? { rage: wallRage(dan, tile, save.difficulty) } : null,
    });
  }
  return recommendParty(partyMine(save), PARTY_POOL, (id) => rolePower(id, undefined, save.plus[id]), undefined, { partnerType });
}

interface DefeatSummary {
  remaining: number;
  maxHp: number;
  power: number;
  recommendedPower: number;
  questionLimitReached: boolean;
  cause?: "hp" | "limit";
  advice: DefeatAdvice;
}

function summarizeDefeat(
  save: SaveData, battle: BattleState, dan: number, wall: WallSummary | null,
  quickHits: number, remainingHp: ReturnType<typeof waveRemainingHp>,
): DefeatSummary | undefined {
  const partnerType = save.partner ? PARTNERS[save.partner].type : undefined;
  const mine = partyMine(save);
  const emptySlot = save.party.length < PARTY_SIZE && PARTY_POOL.some((id) =>
    (mine[id]?.count ?? 0) > 0 && !save.party.includes(id) && canPlaceMember(save.party, id));
  const losses = wall ? wallLosses(stageProgress(save, dan), wall.tile) : 0;
  const enemy = wall ? wallEnemy(dan, wall.tile, save.difficulty, losses) : battle.enemies[battle.enemyIndex];
  if (!enemy) return undefined;
  const minions = wall ? wallMinions(dan, wall.tile, save.difficulty, losses) : enemy.minions;
  const ctx: WallRecommendContext = {
    dan, enemy, minions, evolved: save.partnerStage, partnerType, equipment: save.shop.equipment, plus: save.plus,
    accuracy: expectedAccuracy(masteryOf(save, dan)),
    counterRate: expectedCounterRate(masteryOf(save, dan), save.difficulty),
    regen: wall ? WALL_DIFFICULTY[save.difficulty].regen : 0,
    difficulty: save.difficulty,
    nushi: wall?.tile === NUSHI_TILE ? { rage: wallRage(dan, wall.tile, save.difficulty) } : null,
  };
  const stats = (party: Party, gear = save.shop.equipment) =>
    teamStats(party, save.partnerStage, undefined, partnerType, unitOf(dan), gear, save.plus);
  const forecast = (team: ReturnType<typeof stats>) =>
    forecastWall(team, enemy, dan, ctx.accuracy, ctx.regen, ctx.nushi, minions, ctx.counterRate, ctx.difficulty);
  const current = forecast(stats(save.party));
  const recommended = emptySlot ? save.party : recommendForWall(mine, PARTY_POOL, ctx);
  const changed = recommended.length > 0 && recommended.some((id) => !save.party.includes(id));
  const recommendation = changed ? { party: recommended, improvement: forecast(stats(recommended)).ratio - current.ratio } : undefined;
  const fusionId = emptySlot || (recommendation?.improvement ?? 0) > 1e-9 ? undefined
    : save.party.find((id) => {
        const materials = bestMaterials(mine, save.evoPoints, id, save.plus, save.directEvoPoints);
        const f = previewFusion(save.evoPoints, id, materials, save.plus, save.directEvoPoints);
        return f.evolutions > 0 || f.plusAfter > f.plusBefore;
      }) ?? evolvableBases(mine, save.evoPoints, save.plus, save.directEvoPoints)[0];
  const shopItem = emptySlot || (recommendation?.improvement ?? 0) > 1e-9 || fusionId ? undefined
    : SHOP_ITEMS.filter((item) => 'effect' in item && itemAvailable(item, save.stages, save.shop)
        && !save.shop.owned.includes(item.id) && item.price <= save.medals)
      .map((item) => ({ item, ratio: forecast(stats(save.party, { ...save.shop.equipment, [item.slot]: item.id })).ratio }))
      .filter(({ ratio }) => ratio > current.ratio + 1e-9)
      .sort((a, b) => b.ratio - a.ratio || a.item.price - b.item.price)[0]?.item.name;
  const cause = wall?.tile === NUSHI_TILE ? (battle.questionLimitReached ? 'limit' : 'hp') : undefined;
  const burstAvailable = learnedPartnerSkills(battle.partnerClears).some((skill) => skill.id === 'burst');
  const guards = missingGuardTypes(battle.team.partnerType, battle.team.allyTypes ?? [], [enemy.type, ...(minions ?? []).map((m) => m.type)]);
  return {
    ...remainingHp,
    cause,
    power: teamPower(battle.team).total,
    recommendedPower: wall
      ? recommendedWallPower(dan, wall.tile, save.difficulty, Math.max(0, losses - 1))
      : recommendedWallPower(dan, (enemy.stars ?? 1) >= 5 ? NUSHI_TILE : 6, save.difficulty, 0),
    questionLimitReached: battle.questionLimitReached === true,
    advice: selectDefeatAdvice({
      emptySlot, recommendation, fusionId, shopItem, cause,
      firstTryRate: battle.results.filter((r) => r.firstTryCorrect && !r.usedHint).length / Math.max(1, battle.results.length),
      burstAvailable, specialUsed: burstAvailable ? battle.burstUsed : battle.specials > 0,
      guardAdvice: guardAdvice(guards, PARTY_POOL.filter((id) => (mine[id]?.count ?? 0) > 0), (island) => stageProgress(save, island).unlocked),
      quickRate: quickHits / Math.max(1, battle.results.length),
      skillsUnused: battle.specials === 0 && !battle.skillsUsed,
    }),
  };
}

const SAVE_KEY = 'kakemon-phase0-save';
let precommitted: string | undefined;
const storage = createJSONStorage(()=> {
  const backing=localStorage;
  return {
    getItem:(k:string)=>backing.getItem(k), removeItem:(k:string)=>backing.removeItem(k),
    setItem:(k:string,v:string)=>{ if(k!==SAVE_KEY || v!==precommitted) backing.setItem(k,v); },
  };
});
export const useGame = create<GameStore>()(
  persist(
    (set, get) => ({
      screen: 'title',
      shopReturnTo: 'home',
      leaveShop: () => set((s) => ({ screen: s.shopReturnTo })),
      battleMode: 'adventure',
      battleVenue: DEFAULT_VENUE,
      battleKey: 0,
      summary: null,
      pendingJoin: null,
      pendingSwapBase: null,
      fusionBase: null,
      fusionAltar: false,
      introReturnTo: 'home',
      battlePowerUp: false,
      battleRevenge: false,
      save: freshSave(),

      startFestival:()=>{
        const {screen,save}=get();
        if(screen!=='home')return;
        const form=festivalOffer(save,skippedFestival(save.familyResetEpoch));
        if(form)set({screen:'festival',festivalForm:form});
      },
      finishFestival:(epoch,probe)=>{
        const {screen,save,festivalForm}=get();
        const day=festivalDay();
        if(screen!=='festival'||save.familyResetEpoch!==epoch||festivalForm!==probe.form)return false;
        if(save.festivalReceipt&&day-save.festivalReceipt.day<14)return false;
        const next={...save,medals:save.medals+festivalReward,festivalReceipt:{day,cycle:(save.festivalReceipt?.cycle??0)+1}};
        const envelope=JSON.stringify({state:{save:next},version:1});
        try {localStorage.setItem(SAVE_KEY,envelope);precommitted=envelope;}
        catch {return false;}
        try {set({save:next});queueFestival(epoch,probe);}
        finally {precommitted=undefined;}
        return true;
      },

      go: (screen) =>
        set((s) => ({
          screen, replay:null,
          ...(screen === 'shop' && s.screen !== 'shop' ? { shopReturnTo: s.screen } : {}),
          ...(screen === 'intro' ? { introReturnTo: s.screen === 'quest' ? 'quest' : 'home' } : {}),
        })),

      buyEquipment: (id) => {
        const { save } = get();
        const item = shopItem(id);
        if (!item || !itemAvailable(item, save.stages, save.shop) || save.shop.owned.includes(id) || save.medals < item.price) return false;
        set({ save: { ...save, medals: save.medals - item.price, shop: buyItem(save.shop, item) } });
        return true;
      },

      equipItem: (slot, id) => set(({ save }) => {
        if (!SHOP_SLOTS.includes(slot) || (id !== null && (shopItem(id)?.slot !== slot || !save.shop.owned.includes(id)))) return {};
        const equipment = { ...save.shop.equipment };
        if (id === null) delete equipment[slot];
        else equipment[slot] = id;
        return { save: { ...save, shop: { ...save.shop, equipment } } };
      }),

      setShopWish: (id) => set(({ save }) => {
        if (id !== null && (shopItem(id)?.source !== 'shop' || save.shop.owned.includes(id))) return {};
        return { save: { ...save, shop: { ...save.shop, wish: id } } };
      }),

      undoShopPurchase: () => {
        const { save } = get();
        const purchase = save.shop.lastPurchase;
        if (!purchase) return false;
        set({ save: { ...save, medals: save.medals + purchase.price, shop: undoPurchase(save.shop) } });
        return true;
      },

      startFromTitle: () => {
        const { save } = get();
        if (!save.partner) set({ screen: 'choose' });
        else if (!introSeen(save, save.currentDan)) set({ screen: 'intro', introReturnTo: 'home' });
        else set({ screen: 'home' });
      },

      startNewGame: () => set(({ save: { bgmOn, bgmAsked, bgmVolume, bgmMusicOn, sfxOn, familyResetEpoch } }) => ({
        replay:null, save: { ...freshSave(), familyResetEpoch:familyResetEpoch+1, bgmOn, bgmAsked, bgmVolume, bgmMusicOn, sfxOn },
        screen: 'choose', summary: null, pendingJoin: null, pendingSwapBase: null, fusionBase: null,
        fusionAltar: false, introReturnTo: 'home', battlePowerUp: false,
      })),

      choosePartner: (key) => set((s) => ({ save: { ...s.save, partner: key, partnerStage: 1 }, screen: 'intro', introReturnTo: 'home' })),

      finishIntro: () =>
        set((s) => {
          const dan = s.save.currentDan;
          const introDans = introSeen(s.save, dan) ? s.save.introDans : [...s.save.introDans, dan];
          return { save: { ...s.save, introDone: true, introDans }, screen: s.introReturnTo, introReturnTo: 'home' };
        }),

      replay:null,
      startIslandReplay:(dan)=>{
        const {save,screen}=get();
        if (!['home','map','quest','title'].includes(screen) || !save.partner || !isStageDan(dan) || !stageOf(dan).playable || !save.stages[dan]?.unlocked || !save.stages[dan]?.bossDefeated) return false;
        set({replay:newReplay(dan,save.zpd,Math.random,save.sansuMode!=='off',divisionDans(save.stages)),screen:'quest'});
        return true;
      },
      answerReplay:(turn,choice,branch)=>set(({screen,replay,save})=>screen==='quest' && replay
        ? {replay:replayAnswer(replay,save.zpd,turn,choice,Math.random,branch)} : {}),
      applyCloudMerge:(next,envelope)=>{
        const {screen}=get();
        if (screen!=='title' && screen!=='home' && screen!=='map') return false;
        // Same single-key commit as applyIslandCommand: storage first, then state.
        try { localStorage.setItem(SAVE_KEY,envelope); precommitted=envelope; } catch { return false; }
        try { set({save:next,replay:null}); } finally { precommitted=undefined; }
        return true;
      },
      applyIslandCommand:(dan,id)=>{
        const {screen,save}=get();
        if (!validCommandId(id) || !isStageDan(dan) || !stageOf(dan).playable) return 'invalid';
        if (save.islandCommandReceipts.includes(id)) return 'duplicate';
        if (screen!=='home' && screen!=='map') return 'deferred';
        if (!save.partner || !save.stages[dan]?.unlocked) return 'locked';
        const next={...save,currentDan:dan,islandCommandReceipts:[...save.islandCommandReceipts,id]};
        // Zustand persist notifies listeners BEFORE writing. Commit the identical single-key
        // envelope first: a quota/private-mode error must not move the child or acknowledge.
        try {
          const envelope=JSON.stringify({state:{save:next},version:1});
          localStorage.setItem(SAVE_KEY,envelope);
          precommitted=envelope;
        } catch {return 'storage-error';}
        try {set({save:next,replay:null,...(introSeen(next,dan) ? {screen:'quest' as const} : {screen:'intro' as const,introReturnTo:'quest' as const})});}
        finally {precommitted=undefined;}
        return 'applied';
      },
      selectIsland: (dan) => {
        const { save } = get();
        if (!isStageDan(dan) || !stageOf(dan).playable || !stageProgress(save, dan).unlocked) return;
        const next = { ...save, currentDan: dan };
        if (introSeen(next, dan)) set({ replay:null, save: next, screen: 'quest' });
        else set({ replay:null, save: next, screen: 'intro', introReturnTo: 'quest' });
      },

      chooseSugorokuBranch: (branch) => {
        if (!isSugorokuBranch(branch)) return;
        const { save } = get();
        const dan = save.currentDan;
        const stage = stageProgress(save, dan);
        const cur = sugorokuNodeOf(stage);
        if (SUGOROKU_MAP[cur].step > SUGOROKU_MAP[SUGOROKU_FORK_NODE].step) return;
        set({
          save: {
            ...save,
            stages: {
              ...save.stages,
              [dan]: { ...stage, sugorokuBranch: branch },
            },
          },
        });
      },

      rollSugorokuDice: (opts) => {
        const { save } = get();
        const dan = save.currentDan;
        const stage = stageProgress(save, dan);
        const walls = questWalls(stage);
        const currentId = sugorokuNodeOf(stage);
        if (stage.bossDefeated || currentId === SUGOROKU_GOAL) return null;
        if (save.dice <= 0) return null;
        if (isBlockedAtWall(currentId, walls, stage.bossDefeated) !== null) return null;
        const branch = opts?.branch && isSugorokuBranch(opts.branch) && SUGOROKU_MAP[currentId].step <= SUGOROKU_MAP[SUGOROKU_FORK_NODE].step
          ? opts.branch
          : stage.sugorokuBranch;
        if (SUGOROKU_MAP[currentId].nextByBranch && !branch) return null;

        const rng = opts?.rng ?? Math.random;
        const rolled = rollDice(rng);
        const move = advanceSugoroku(currentId, rolled, branch, walls, stage.bossDefeated);
        if (move.path.length === 0) return null;

        let dice = save.dice - 1;
        let medals = save.medals;
        let totalMedals = save.totalMedals;
        let collection = save.collection;
        let powerUp = save.powerUp;
        const claimed = new Set<SugorokuNodeId>(stage.sugorokuClaimed ?? []);
        const landedNode = SUGOROKU_MAP[move.landed];
        const stoppedEarly = move.stoppedByWall !== null && move.stepsUnused > 0;
        let event: SugorokuTileEvent;

        const calculation = calculationTile(move.landed, save.sansuMode !== 'off', divisionUnlocked(save.stages));
        if (calculation) {
          event = { kind: 'calculation', tile: calculation, node: move.landed };
        } else if (move.bouncedBack) {
          event = { kind: 'back', from: move.landed, to: move.final };
        } else {
          switch (landedNode.kind) {
            case 'treasure': {
              const alreadyClaimed = claimed.has(landedNode.id);
              const gain = alreadyClaimed ? 0 : (landedNode.medals ?? 0);
              if (!alreadyClaimed) {
                claimed.add(landedNode.id);
                medals += gain;
                totalMedals += gain;
              }
              event = { kind: 'treasure', medals: gain, alreadyClaimed };
              break;
            }
            case 'ally': {
              const alreadyClaimed = claimed.has(landedNode.id);
              const rare = landedNode.rare === true;
              if (alreadyClaimed) {
                event = { kind: 'ally', drop: null, rare, alreadyClaimed: true };
              } else {
                claimed.add(landedNode.id);
                const wildIds = stageOf(dan).wildIds;
                if (wildIds.length > 0) {
                  const chosen = pickSugorokuAlly(wildIds, rare, collection, rng);
                  const applied = applyDrops(collection, [chosen]);
                  collection = applied.collection;
                  event = { kind: 'ally', drop: applied.results[0] ?? null, rare, alreadyClaimed: false };
                } else {
                  event = { kind: 'ally', drop: null, rare, alreadyClaimed: false };
                }
              }
              break;
            }
            case 'powerup': {
              const alreadyActive = powerUp;
              powerUp = true;
              claimed.add(landedNode.id);
              event = { kind: 'powerup', alreadyActive };
              break;
            }
            case 'extraDice': {
              const alreadyClaimed = claimed.has(landedNode.id);
              const added = alreadyClaimed ? 0 : 1;
              if (!alreadyClaimed) {
                claimed.add(landedNode.id);
                dice = Math.min(MAX_DICE, dice + added);
              }
              event = { kind: 'extraDice', added, alreadyClaimed };
              break;
            }
            case 'strongMoya':
              event = { kind: 'strongMoya', tier: landedNode.tier ?? 4, bonus: landedNode.strongBonus ?? STRONG_MOYA_BONUS };
              break;
            case 'moya':
              event = { kind: 'wall', wall: landedNode.wall ?? 3, stoppedEarly };
              break;
            case 'boss':
              event = { kind: 'boss', stoppedEarly, bossOpen: bossOpen(stage) };
              break;
            default:
              event = { kind: 'adventure', tier: landedNode.tier ?? adventureTierForNode(landedNode.id) };
              break;
          }
        }

        const nextStage: StageProgress = {
          ...stage,
          ...(move.final !== SUGOROKU_START ? { sugorokuNode: move.final } : {}),
          ...(branch ? { sugorokuBranch: branch } : {}),
          ...(claimed.size > 0 ? { sugorokuClaimed: [...claimed] } : {}),
        };
        if (move.final === SUGOROKU_START) delete nextStage.sugorokuNode;
        const tookBoldRoute = move.path.includes('n6b');
        const challenge = tookBoldRoute ? challengeReward(save.shop, save.challengerStars, 2, maxUnlockedEquipRarity(save.stages), rng) : null;

        set({
          save: {
            ...save,
            ...(challenge ? { shop: challenge.shop, challengerStars: challenge.stars, mythShards: save.mythShards + challenge.shards } : {}),
            dice,
            medals,
            totalMedals,
            collection,
            party: event.kind === 'ally' && event.drop ? joinParty(save.party, event.drop.id) : save.party,
            powerUp,
            stages: { ...save.stages, [dan]: nextStage },
          },
        });
        return {
          dan, move, event,
          ...(challenge?.reward ? { challengeEquipment: challenge.reward } : {}),
          ...(challenge?.shards ? { challengeShard: true } : {}),
        };
      },

      celebrateDivision: () => set((s) => divisionUnlocked(s.save.stages)
        ? { save: { ...s.save, divisionCelebrated: true } }
        : s),
      claimCalculationTile: (node, result, question) => {
        const { save } = get();
        const dan = save.currentDan;
        const stage = stageProgress(save, dan);
        const claimed = stage.sugorokuClaimed ?? [];
        const tile = calculationTile(node, save.sansuMode !== 'off', divisionUnlocked(save.stages));
        if (!tile || sugorokuNodeOf(stage) !== node || claimed.includes(node)) return 0;
        const divided = tile === 'division';
        if (divided && (question?.op !== 'div' || result.op !== 'div' || !divisionDans(save.stages).includes(question.b) ||
          !isDivisionFact(question.a, question.b) || question.answer !== question.a / question.b)) return 0;
        const reward = tile === 'calculationChest' ? SUGOROKU_MAP[node].medals ?? 0 : CALCULATION_MEDALS;
        set({ save: {
          ...save,
          medals: save.medals + reward,
          totalMedals: save.totalMedals + reward,
          stages: { ...save.stages, [dan]: { ...stage, sugorokuClaimed: [...claimed, node] } },
          ...study(save,question?[question]:[],[result],dayKey(new Date())),
          ...(question ? {
            personalTimes: recordTimes(save.personalTimes, [question], [result]),
            missedFacts: recordMissedFacts(save.missedFacts, [{ ...question, prey: true }], [result]),
          } : {}),
          ...(divided && question ? {
            sessionCount: save.sessionCount + 1,
            divMasteryByDan: recordDivision(save.divMasteryByDan, [question], [result], save.sessionCount + 1),
          } : {}),
        } });
        return reward;
      },

      unlockIsland: (dan) => {
        const { save } = get();
        if (!isStageDan(dan) || !stageOf(dan).playable || stageProgress(save, dan).unlocked) return false;
        set({ save: { ...save, stages: { ...save.stages, [dan]: { ...stageProgress(save, dan), unlocked: true } } } });
        return true;
      },

      startFromIsland: (dan) => {
        const { save } = get();
        if (!save.partner || !isStageDan(dan) || !stageOf(dan).playable) return false;
        const idx = STAGE_ORDER.indexOf(dan);
        if (idx < 0) return false;
        const prevDans = STAGE_ORDER.slice(0, idx).filter((d) => stageOf(d).playable);
        const stages: SaveData['stages'] = { ...save.stages };
        const masteryByDan: SaveData['masteryByDan'] = { ...save.masteryByDan };
        const introSet = new Set(save.introDans);

        for (const prev of prevDans) {
          const curStage = stageProgress(save, prev);
          stages[prev] = {
            ...curStage,
            unlocked: true,
            adventureStarted: true,
            wall3: true,
            wall6: true,
            bossUnlocked: true,
            bossDefeated: true,
            graduationCelebrated: true,
            questBest: Math.max(curStage.questBest ?? 0, QUEST_STEPS),
            sugorokuNode: SUGOROKU_GOAL,
          };
          introSet.add(prev);
          const curMastery = masteryOf(save, prev);
          const nextMastery: MasteryMap = { ...curMastery };
          for (const b of MULTIPLIERS) {
            const cell = curMastery[b];
            nextMastery[b] = {
              seen: cell?.seen ?? 0,
              correct: cell?.correct ?? 0,
              wrong: cell?.wrong ?? 0,
              level: Math.max(cell?.level ?? 0, 2) as 0 | 1 | 2,
              levelSession: cell?.levelSession ?? 0,
            };
          }
          masteryByDan[prev] = nextMastery;
        }

        const targetStage = stageProgress(save, dan);
        stages[dan] = {
          ...targetStage,
          unlocked: true,
          ...(!targetStage.bossDefeated && !targetStage.sugorokuNode ? { sugorokuNode: SUGOROKU_START } : {}),
        };

        const bonusReceipt = 'starter-skip-bonus-v1';
        const bonusTarget = 150;
        const needsBonus = prevDans.length > 0 && save.totalMedals < bonusTarget && !save.islandCommandReceipts.includes(bonusReceipt);
        const bonus = needsBonus ? Math.max(0, bonusTarget - save.totalMedals) : 0;
        const islandCommandReceipts = needsBonus ? [...save.islandCommandReceipts, bonusReceipt] : save.islandCommandReceipts;

        set({
          replay: null,
          save: {
            ...save,
            currentDan: dan,
            stages,
            masteryByDan,
            introDans: [...introSet],
            medals: save.medals + bonus,
            totalMedals: save.totalMedals + bonus,
            islandCommandReceipts,
          },
        });
        return true;
      },

      startBattle: (mode, venue) =>
        set((s) => venue?.kind === 'temple' && (mode !== 'adventure' || !templeUnlocked(s.save)) ? s : ({
          battleMode: mode,
          // ダンジョン・ふつうの マスは ぼうけん（12問）。かべバトル（9問）は おおモヤ③⑥ か ぬし（わたさない時は ぬし）
          battleVenue: mode === 'boss' ? (venue?.kind === 'wall' ? venue : NUSHI_VENUE) : venue?.kind === 'dungeon' && venue.theme === 'calculation' && s.save.sansuMode === 'off' ? { ...venue, theme: 'review' } : venue && venue.kind !== 'wall' ? venue : DEFAULT_VENUE,
          battleKey: s.battleKey + 1,
          battlePowerUp: s.save.powerUp,
          battleRevenge: mode === 'adventure' && venue?.kind !== 'temple' && s.save.adventureRevenge,
          ...(mode === 'adventure' && venue?.kind !== 'temple' && s.save.adventureRevenge ? { save: { ...s.save, adventureRevenge: false } } : {}),
          screen: 'battle',
        })),

      completeBattle: (battle, seconds) => {
        const { save, battleVenue, battlePowerUp } = get();
        const temple = battleVenue.kind === 'temple';
        const dan = temple ? 19 : battleVenue.kind === 'dungeon' ? dungeonDans(save)[0] : save.currentDan;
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
        // てったいでは 学習記録と バトル中に 集めた メダルを もちかえる。
        const wallTile: WallTile | null = battle.mode === 'boss' ? (battleVenue.kind === 'wall' && isWallTile(battleVenue.tile) ? battleVenue.tile : NUSHI_TILE) : null;
        const won = battle.won !== false;
        // ぬしを たおした（ぬしの かべに かった）
        const isBoss = wallTile === NUSHI_TILE && won;
        const noDrops = battle.mode === 'boss';
        const bossFirstDefeat = isBoss && !stage.bossDefeated;
        const onContinent = CONTINENT_ORDER.some((island) => island === dan);
        const partnerStage = bossFirstDefeat && onContinent ? 3
          : bossFirstDefeat && save.partnerStage === 1 ? 2 : save.partnerStage;
        const partnerEvolved = partnerStage !== save.partnerStage;
        // ぬしを たおすと、順番で 次の「あそべる」しまの モヤが はれる
        const next = isBoss ? nextPlayableDan(dan) : null;
        const unlockedDan = next !== null && !stageProgress(save, next).unlocked ? next : null;
        // きょうの さいしょの クリア: チケット1まい ＋ スタンプ1こ（端末の ローカル日付）
        const today = dayKey(new Date());
        const { state: daily, grant } = grantDaily(save, today, won);
        // きょうの ダンジョン: その日の さいしょの クリアで テーマの ボーナス ＋ たからばこ（れんしゅうは なし）
        const inDungeon = wallTile === null && battleVenue.kind === 'dungeon' ? battleVenue : null;
        const dungeonDone = won && inDungeon ? completeDungeon(save, inDungeon.day, battle.cleared, inDungeon.practice) : null;
        // いちばん ふかい きろくを こうしん: しんきろくの ボーナス（れんしゅうでも もらえる）
        const recordBonus = inDungeon && dungeonDone?.newBest ? dungeonRecordBonus(save.dungeonBest, battle.cleared) : 0;
        const dungeon: DungeonSummary | null =
          inDungeon
            ? { theme: inDungeon.theme, first: dungeonDone?.first ?? false, practice: dungeonDone ? !dungeonDone.first : inDungeon.practice, floors: battle.cleared, newBest: dungeonDone?.newBest ?? false, recordBonus }
            : null;
        // かべ: はじめて かったら なかまの ごほうび。負けたら リベンジが たまる
        const wallWasWon = wallTile !== null && wallWon(stage, wallTile);
        const wallFirstWin = wallTile !== null && won && !wallWasWon;
        const wallReward = wallFirstWin && wallTile !== null ? WALL_REWARD[wallTile] : null;
        const lossesBefore = wallTile !== null ? wallLosses(stage, wallTile) : 0;
        const lossesAfter = wallTile === null || wallWasWon ? lossesBefore : won ? 0 : lossesBefore + 1;
        // サイコロ獲得（1ぼうけんクリアで +1、ノーミスで +2）と つよいモヤボーナス
        const diceEarned = won && !temple ? diceForBattle(battle.mode, battle.results.length, firstTry) : 0;
        const noMissDice = diceEarned >= 2;
        const graduated = isGraduated(save, dan);
        const front = frontierDan(save) === dan;
        const regular = wallTile === null && !inDungeon && !temple;
        const completedStudy = won && battle.finished && wallTile === null && battle.results.length === SESSION_LENGTH;
        const fullAdventure = completedStudy && regular;
        const rescuedIsland = fullAdventure && sosDans(save).includes(dan);
        const guestId = save.upwardInvites && fullAdventure ? battle.questions[SESSION_LENGTH - 1]?.guest : undefined;
        const joiningGuest = guestId && !save.collection[guestId]?.count ? guestId : undefined;
        const reached = battle.enemies.slice(0, battle.enemyIndex + 1);
        const defeated = reached.filter((_, i) => i < battle.enemyIndex || (battle.cleared > i));
        const enemyStars = reached.reduce<EnemyStars>((rank, enemy) => Math.max(rank, enemy.stars ?? 1) as EnemyStars, 1);
        const highVictory = defeated.some((enemy) => (enemy.stars ?? 1) >= 4);
        const starVictory = defeated.some((enemy) => enemy.stars === 5);
        const wildVictory = won && battleVenue.kind === 'quest' && battleVenue.strong;
        const adventureCap = adventureMedalCap(temple || front, !temple && graduated);
        const lucky = battle.gearMedalBonus ?? 0;
        const adventureBase = adventureMedals(battle.medalsEarned - lucky, firstTry, completedStudy, temple || front, !temple && graduated);
        const beforeStrong = Math.min(adventureCap, adventureBase + lucky);
        const strongBonus = wildVictory && fullAdventure && !rescuedIsland
          ? Math.min(STRONG_MOYA_BONUS, adventureCap - beforeStrong) : 0;
        const firstLandfall = fullAdventure && !stage.landfallClaimed && !stage.bossDefeated;
        const preyClears = battle.results.filter((r) => r.preyCleared).length;
        const challengerEarned = (!won && wallTile !== null) ? Number(battle.results.length > 0)
          : temple ? (won ? 3 : 1) : Number(!inDungeon && front && battle.results.length > 0)
          + (wallTile !== null || enemyStars >= 4 ? (won && (wallTile !== null || highVictory) ? 3 : 1) : 0)
          + Number(preyClears > 0);
        // バトルの メダル ＋ ダンジョン・かべ・つよいモヤの ごほうび（リザルトで いっしょに 数える）
        const quickHits = battle.results.filter((r) => r.quick).length;
        const progress = bossFirstDefeat ? { ...save.stages, [dan]: { ...stage, bossDefeated: true } } : save.stages;
        const maxRarity = maxUnlockedEquipRarity(progress);
        const wallEquipRoll = won && wallTile !== null && (wallFirstWin || (stage.wallEquipDays?.[wallTile] ?? '') < today);
        const equipment = awardEquipment(save.shop, wallEquipRoll
          ? rollBossEquipment(isBoss ? 'boss' : 'wall', wallFirstWin, maxRarity, Math.random)
          : won && wallTile === null && (temple || highVictory) ? rollEncounterEquipment(save.shop, maxRarity, Math.random) : undefined);
        const challenge = challengeReward(equipment.shop, save.challengerStars, challengerEarned, maxRarity, Math.random);
        const guestMedals = guestId && !joiningGuest && !rescuedIsland
          ? Math.min(2, adventureCap - beforeStrong - strongBonus) : 0;
        const adventureReward = rescuedIsland ? SOS_MEDAL_CAP : beforeStrong + strongBonus + guestMedals;
        const earned = wallTile !== null ? wallMedals(wallTile, won, wallFirstWin, firstTry, battle.results.length)
          : inDungeon
            ? dungeonDone
              ? dungeonReward(inDungeon.theme, battle.cleared, firstTry, dungeonDone.first, recordBonus)
              : wallMedals(NUSHI_TILE, false, false, firstTry, battle.results.length)
            : adventureReward;
        const gained = earned + grant.medalBonus + (equipment.reward?.duplicateMedals ?? 0);
        // であった子に「みた」しるし → バッグの子が なかまに なる（いま いる数 +1）
        const wallEnemyHere = wallTile !== null && wallTile !== NUSHI_TILE ? wallEnemyId(dan, wallTile) : null;
        const met = wallEnemyHere
          ? [wallEnemyHere, ...(battle.field?.slice(1) ?? []).flatMap((e) => (e.id ? [e.id] : []))]
          : battle.enemies.slice(0, battle.enemyIndex + 1).flatMap((e, i) => {
              if (noDrops) return [];
              const ids =
                i === battle.enemyIndex && battle.field?.length
                  ? battle.field.map((f) => f.id)
                  : [e.id, ...(e.minions?.map((m) => m.id) ?? [])];
              return ids.filter((id): id is string => !!id);
            });
        const rewardMons = wallReward?.mon && wallEnemyHere ? [wallEnemyHere] : [];
        // てったいでは いちばん レアな子だけ。同じレアなら さきに 出会った子。
        const rescued = battle.drops.reduce<string | undefined>(
          (best, id) => best === undefined || rarityOf(id) > rarityOf(best) ? id : best,
          undefined,
        );
        const bag = won ? battle.drops : rescued ? [rescued] : [];
        const eggId = firstLandfall ? landfallMon(dan, save.collection, Math.random) : undefined;
        // Add the egg first so that a simultaneous wild drop cannot hide a first discovery.
        if (guestId) met.push(guestId);
        const { collection, results: obtained } = applyDrops(markSeen(save.collection, met),
          [...(eggId ? [eggId] : []), ...(joiningGuest ? [joiningGuest] : []), ...(noDrops ? rewardMons : bag)]);
        const landfall = eggId ? obtained[0] : undefined;
        const drops = eggId ? obtained.slice(1) : obtained;
        const wallRem = waveRemainingHp(battle);
        const wall: WallSummary | null =
          wallTile === null
            ? null
            : {
                tile: wallTile,
                won,
                remaining: won ? 0 : wallRem.remaining,
                maxHp: wallRem.maxHp,
                firstWin: wallFirstWin,
                rewardMon: rewardMons.length > 0 ? (drops[0] ?? null) : null,
                revengeNext: won || wallWasWon ? 0 : Math.round(revengeCut(lossesAfter, save.difficulty) * 100),
                revengeMax: !won && !wallWasWon && revengeCut(lossesAfter, save.difficulty) === revengeCut(lossesBefore, save.difficulty),
              };
        // ぼうけんマップの コマ: すすんだ マスは おぼえておく（ほうせきが うすく なっても もどらない）。かべは かつまで こえられない
        const bossUnlocked = stage.bossUnlocked || unlockedNow;
        const before3 = questWalls(stage);
        const walls = {
          wall3: before3.wall3 || (wallTile === 3 && won) || isBoss,
          wall6: before3.wall6 || (wallTile === 6 && won) || isBoss,
        };
        const questBest = questCleared(after, bossUnlocked, stage.questBest, walls);
        const lossMap = { ...(stage.wallLosses ?? {}) };
        if (wallTile !== null) {
          if (lossesAfter > 0) lossMap[wallTile] = lossesAfter;
          else delete lossMap[wallTile];
        }
        const bossDefeated = stage.bossDefeated || isBoss;
        const nushiLoss = bossDefeated ? undefined : wallTile === NUSHI_TILE && !won
          ? battle.questionLimitReached ? 'limit' : 'hp'
          : stage.nushiLoss;
        const minNode = walls.wall6 ? SUGOROKU_WALL2_NODE : walls.wall3 ? SUGOROKU_WALL1_NODE : SUGOROKU_START;
        const prevNode = sugorokuNodeOf(stage);
        const keptNode = SUGOROKU_MAP[prevNode].step >= SUGOROKU_MAP[minNode].step ? prevNode : minNode;
        const marksEarned = isBoss && KIWAMI_RECIPES.some((recipe) => recipe.dan === dan)
          ? (stage.bossDefeated && firstTry === battle.results.length ? 2 : 1)
          : 0;
        const bossMarks = (stage.bossMarks ?? 0) + marksEarned;
        const nextStage: StageProgress = {
          unlocked: true,
          ...(stage.landfallClaimed || firstLandfall ? { landfallClaimed: true } : {}),
          ...(stage.graduationCelebrated ? { graduationCelebrated: true } : {}),
          bossUnlocked,
          bossDefeated,
          ...(stage.adventureStarted || (battle.mode === 'adventure' && battleVenue.kind !== 'dungeon') ? { adventureStarted: true } : {}),
          ...(bossMarks > 0 ? { bossMarks } : {}),
          ...(questBest > 0 ? { questBest } : {}),
          // ぬしを たおした しまは ぜんぶ かっている（しるしは いらない）
          ...(walls.wall3 && !bossDefeated ? { wall3: true } : {}),
          ...(walls.wall6 && !bossDefeated ? { wall6: true } : {}),
          ...(nushiLoss ? { nushiLoss } : {}),
          ...(Object.keys(lossMap).length > 0 ? { wallLosses: lossMap } : {}),
          ...(wallEquipRoll ? { wallEquipDays: { ...stage.wallEquipDays, [wallTile]: today } }
            : stage.wallEquipDays ? { wallEquipDays: stage.wallEquipDays } : {}),
          ...(!bossDefeated && keptNode !== SUGOROKU_START ? { sugorokuNode: keptNode } : {}),
          ...(stage.sugorokuBranch ? { sugorokuBranch: stage.sugorokuBranch } : {}),
          ...(stage.sugorokuClaimed && stage.sugorokuClaimed.length > 0 ? { sugorokuClaimed: stage.sugorokuClaimed } : {}),
        };
        const record: PlayRecord = {
          at: Date.now(),
          ...(temple ? { temple } : {}),
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: earned,
          maxCombo: battle.maxCombo,
          seconds: Math.round(seconds),
          dan,
          ...(wallTile !== null ? { wall: wallTile, won } : !won ? { won } : {}),
        };
        const stages: SaveData['stages'] = temple ? { ...save.stages } : { ...save.stages, [dan]: nextStage };
        if (next !== null) stages[next] = { ...stageProgress(save, next), unlocked: true };
        const graduatedDans = [dan, ...otherDans].filter((d) =>
          !temple && !save.stages[d]?.graduationCelebrated && !isGraduated(save, d) && isGraduated({ stages, masteryByDan }, d));
        for (const d of graduatedDans) stages[d] = { ...stages[d], graduationCelebrated: true };
        const invited = save.upwardInvites && won && !inDungeon && !rescuedIsland && !temple
          ? scoutDan({ stages, masteryByDan }, dan, fullAdventure, firstTry, quickHits) : null;
        const reviewCare = recordReviewCare(save, masteryByDan, battle.questions, battle.results,
          completedStudy && !temple, bossFirstDefeat ? dan : null, rescuedIsland ? dan : null);
        const answeredQuestions = battle.questions;
        const withKuku = awardKuku(collection, stages, masteryByDan);
        const shinwa = grantMythShards({ ...save, mythShards: save.mythShards + challenge.shards }, {
          dungeonDay: won && inDungeon && dungeonFloor(battle.cleared) >= 6 ? inDungeon.day : undefined,
          rematchDay: isBoss && stage.bossDefeated && (eligibleRematch(save, dan) || sosDans(save).includes(dan)) ? today : undefined,
          starDay: won && !inDungeon && (temple || (starVictory && !graduated && !stage.bossDefeated)) &&
            today > save.mythStarDay && Math.random() < 0.25 ? today : undefined,
          stampCardCompleted: grant.shinyBoost,
          bossGift: bossShardGift(stages, save.mythBossGift),
        });
        const party = obtained.reduce((members, drop) => joinParty(members, drop.id), save.party);
        const growthSave = { ...save, party, stages, masteryByDan, collection: withKuku, shop: challenge.shop, medals: save.medals + gained };
        const defeat = !won && (wall || temple || enemyStars >= 3 || (battleVenue.kind === 'quest' && battleVenue.strong))
          ? summarizeDefeat(growthSave, battle, dan, wall, quickHits, wallRem)
          : undefined;
        const summary: SessionSummary = {
          retreated: !won,
          ...(defeat ? { defeat } : {}),
          enemyStars,
          graduatedDans,
          ...(invited !== null ? { scoutDan: invited } : {}),
          ...(rescuedIsland ? { rescuedIsland } : {}),
          ...(guestId ? { guest: { id: guestId, joined: !!joiningGuest, medals: guestMedals } } : {}),
          ...(landfall ? { landfall } : {}),
          challengerEarned,
          ...(challenge.reward ? { challengeEquipment: challenge.reward } : {}),
          ...(challenge.shards ? { challengeShard: true } : {}),
          ...(won && starVictory ? { starVictory: true } : {}),
          ...(temple ? { temple } : {}),
          mode: battle.mode,
          total: battle.results.length,
          firstTry,
          medals: earned,
          maxCombo: battle.maxCombo,
          before,
          after,
          bossJustUnlocked: !temple && !bossOpen(stage) && bossOpen(nextStage),
          bossFirstDefeat,
          party: save.party,
          cleared: battle.cleared,
          crown: battle.downs === 0,
          hp: battle.partyHp,
          maxHp: battle.team.maxHp,
          specials: battle.specials,
          daily: grant,
          stamps: daily.stamps,
          dan,
          // かべの ごほうびの子は かべの おしらせで 見せる（「きょうの なかま」の バッグには 入れない）
          drops: wall ? [] : drops,
          unlockedDan,
          ...(marksEarned ? { bossMarksEarned: marksEarned } : {}),
          partnerEvolved,
          ...(partnerEvolved ? { partnerStageBefore: save.partnerStage } : {}),
          review,
          dungeon,
          mythShardsEarned: shinwa.mythShards - save.mythShards,
          kukuJoined: (withKuku[KUKU_REWARD]?.count ?? 0) > (collection[KUKU_REWARD]?.count ?? 0),
          wall,
          diceEarned,
          noMissDice,
          strongBonus,
          quickHits,
          equipmentReward: equipment.reward,
          preyClears,
        };
        set({
          summary,
          battlePowerUp: false,
          screen: bossFirstDefeat ? 'evolve' : 'result',
          save: {
            ...save,
            ...shinwa,
            masteryByDan: temple ? save.masteryByDan : masteryByDan,
            advanced: {
              ...recordAdvanced(save.advanced, answeredQuestions, battle.results, sessionId),
              templeCleared: save.advanced.templeCleared || (temple && completedStudy),
            },
            divMasteryByDan: recordDivision(save.divMasteryByDan, answeredQuestions, battle.results, sessionId),
            stages,
            collection: withKuku,
            shop: challenge.shop,
            challengerStars: challenge.stars,
            party,
            sessionCount: sessionId,
            reviewCare,
            ...study(save,answeredQuestions,battle.results,today),
            personalTimes: recordTimes(save.personalTimes, answeredQuestions, battle.results),
            missedFacts: recordMissedFacts(save.missedFacts, answeredQuestions, battle.results),
            medals: save.medals + gained,
            totalMedals: save.totalMedals + gained,
            dice: Math.min(MAX_DICE, save.dice + diceEarned),
            powerUp: battlePowerUp ? false : save.powerUp,
            adventureRevenge: save.adventureRevenge || (!temple && !won && wallTile === null),
            dailyDay: daily.dailyDay,
            dailyTickets: daily.dailyTickets,
            stamps: daily.stamps,
            shinyBoost: daily.shinyBoost,
            ...(dungeonDone ? dungeonDone.state : {}),
            partnerStage,
            log: [...save.log, record].slice(-LOG_LIMIT),
          },
        });
      },

      drawFiveGacha: () => {
        const { save } = get();
        try {
          const { state, results } = drawFive(save, gachaPool(save), Math.random, wildRarityOf, stageOf(save.currentDan).wildIds);
          const equipment = gachaEquipment({ ...save, ...state }, results.length);
          set({ save: equipment.save });
          return results.map((result, index) => ({
            ...result, free: false, boosted: false, rateUp: false,
            shardsEarned: mileageShards(save.gachaCount + index, 1),
            equipmentReward: equipment.rewards[index],
          }));
        } catch {
          return null;
        }
      },

      drawDailyGacha: () => {
        const { save } = get();
        try {
          const { gacha, daily, result, free, boosted, rateUp } = drawDailyGachaEngine(
            {
              medals: save.medals,
              collection: save.collection,
              dupStreak: save.dupStreak,
              sinceRare: save.sinceRare,
              sinceSuper: save.sinceSuper,
            },
            { dailyDay: save.dailyDay, dailyTickets: save.dailyTickets, stamps: save.stamps, shinyBoost: save.shinyBoost, commemorativeTicket: save.commemorativeTicket },
            gachaPool(save),
            Math.random,
            wildRarityOf,
            stageOf(save.currentDan).wildIds,
          );
          const equipment = gachaEquipment({ ...save, ...gacha, ...daily }, 1);
          set({ save: equipment.save });
          return { ...result, free, boosted, rateUp, equipmentReward: equipment.rewards[0], shardsEarned: equipment.shardsEarned };
        } catch {
          return null;
        }
      },

      drawGacha: (opts) => {
        const mode = opts?.mode ?? 'auto';
        if (mode === 'daily') return get().drawDailyGacha();
        const { save } = get();
        try {
          if (mode === 'medal') {
            const { state: gacha, result } = drawGachaEngine(
              {
                medals: save.medals,
                collection: save.collection,
                dupStreak: save.dupStreak,
                sinceRare: save.sinceRare,
                sinceSuper: save.sinceSuper,
              },
              gachaPool(save),
              Math.random,
              wildRarityOf,
              { cost: GACHA_COST, pickupIds: stageOf(save.currentDan).wildIds },
            );
            const equipment = gachaEquipment({ ...save, ...gacha }, 1);
            set({ save: equipment.save });
            return { ...result, free: false, boosted: false, rateUp: false, equipmentReward: equipment.rewards[0], shardsEarned: equipment.shardsEarned };
          }
          const { gacha, daily, result, free, boosted, rateUp } = drawWithTicket(
            {
              medals: save.medals,
              collection: save.collection,
              dupStreak: save.dupStreak,
              sinceRare: save.sinceRare,
              sinceSuper: save.sinceSuper,
            },
            { dailyDay: save.dailyDay, dailyTickets: save.dailyTickets, stamps: save.stamps, shinyBoost: save.shinyBoost, commemorativeTicket: save.commemorativeTicket },
            gachaPool(save),
            Math.random,
            wildRarityOf,
            stageOf(save.currentDan).wildIds,
          );
          const equipment = gachaEquipment({ ...save, ...gacha, ...daily }, 1);
          set({ save: equipment.save });
          return { ...result, free, boosted, rateUp, equipmentReward: equipment.rewards[0], shardsEarned: equipment.shardsEarned };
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
          pendingSwapBase: null,
          save: {
            ...s.save,
            party: normalizeParty(swapIn(s.save.party, slot, id), partyMine(s.save), PARTY_POOL),
          },
        })),

      leaveParty: (id) => set((s) => ({ save: { ...s.save, party: leaveParty(s.save.party, id) } })),

      autoParty: () =>
        set((s) => ({
          pendingJoin: null,
          pendingSwapBase: null,
          save: { ...s.save, party: recommendFor(s.save) },
        })),

      setPendingJoin: (id, swapBase) => set({ pendingJoin: id, pendingSwapBase: id ? (swapBase ?? null) : null }),

      setReducedFx: (on) => set((s) => ({ save: { ...s.save, reducedFx: on } })),
      setBgmEnabled: (bgmOn) => set(({ save }) => ({ save: { ...save, bgmOn, bgmAsked: true } })),
      setBgmMusicEnabled: (bgmMusicOn) => set(({ save }) => ({ save: { ...save, bgmMusicOn } })),
      setSfxEnabled: (sfxOn) => set(({ save }) => ({ save: { ...save, sfxOn } })),
      setBgmVolume: (volume) => set(({ save }) => ({
        save: { ...save, bgmVolume: Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : save.bgmVolume },
      })),

      setDifficulty: (difficulty) => set((s) => ({ save: { ...s.save, difficulty, wallThrill: defaultWallThrill(difficulty) } })),

      setMathMix: (mathMix) => set((s) => ({ save: { ...s.save, mathMix, sansuMode: 'normal' } })),
      setOpLevel:(op,level,dan)=>set(({save})=>({save:{...save,zpd:setZpdFixed(save.zpd,op,level,dan ?? save.currentDan)}})),
      setFixedSansuLevel: (fixedSansuLevel) => set((s) => ({ save: { ...s.save, fixedSansuLevel, zpd:setZpdFixed(setZpdFixed(s.save.zpd,'add',fixedSansuLevel),'sub',fixedSansuLevel) } })),
      setUpwardInvites: (upwardInvites) => set((s) => ({ save: { ...s.save, upwardInvites } })),
      setAdvancedMode: (topic, mode) => set((s) => ({ save: { ...s.save, advanced: { ...s.save.advanced, [topic === 'd3' ? 'd3Mode' : 'm3Mode']: mode } } })),
      celebrateAdvanced: (topic) => set((s) => {
        if (!(topic === 'd3' ? remainderUnlocked(s.save) : templeUnlocked(s.save))) return s;
        const field = topic === 'd3' ? 'd3Celebrated' : 'templeCelebrated';
        return { save: { ...s.save, advanced: { ...s.save.advanced, [field]: true } } };
      }),
      setSansuMode: (mode) => set((s) => ({ save: { ...s.save, sansuMode: mode } })),
      setQuickPace: (pace) => set((s) => ({ save: { ...s.save, quickPace: pace } })),
      setWallThrill: (on) => set((s) => ({ save: { ...s.save, wallThrill: on } })),

      setFusionBase: (id, altar = false) => set({ fusionBase: id, fusionAltar: altar }),

      fuseMons: (baseId, materials) => {
        const { save } = get();
        try {
          const { collection, evoPoints, plus, directEvoPoints, record } = fuse(save, baseId, materials, partyMine(save));
          set({ save: { ...save, collection, evoPoints, plus, directEvoPoints, lastFusion: record } });
          return record;
        } catch {
          return null;
        }
      },

      evolveKiwamiMon: (target) => {
        const { save } = get();
        const recipe = kiwamiRecipe(target);
        if (!recipe) return false;
        const collection = evolveKiwami(save, recipe);
        if (!collection) return false;
        const stage = stageProgress(save, recipe.dan);
        const stages = { ...save.stages, [recipe.dan]: { ...stage, bossMarks: (stage.bossMarks ?? 0) - KIWAMI_COST } };
        const lastFusion: FusionRecord = {
          baseId: recipe.base, targetId: target, materials: [], pointsBefore: 0, pointsAfter: 0,
          evolutions: 1, targetWasNew: true, shinyGained: collection[target].shiny, kiwami: true,
        };
        set({ save: { ...save, collection, stages, lastFusion } });
        return true;
      },

      fuseMythMons: (base, target) => {
        const { save } = get();
        const collection = fuseMyth(save.collection, save.mythShards, base, target);
        if (!collection) return false;
        const lastFusion: FusionRecord = {
          baseId: base,
          targetId: target,
          materials: [],
          pointsBefore: 0,
          pointsAfter: 0,
          evolutions: 1,
          targetWasNew: (save.collection[target]?.count ?? 0) === 0,
          ...(collection[target].shiny && !save.collection[target]?.shiny ? { shinyGained: true } : {}),
          myth: true,
        };
        set({ save: { ...save, collection, mythShards: save.mythShards - MYTH_COST, lastFusion } });
        return true;
      },

      claimZukanComplete: () => {
        const { save } = get();
        if (save.zukanComplete || zukanFound(save.collection, defeatedBossIds(save).length) !== ZUKAN_TOTAL) return false;
        set({ save: {
          ...save,
          zukanComplete: true,
          medals: save.medals + ZUKAN_COMPLETE_MEDALS,
          totalMedals: save.totalMedals + ZUKAN_COMPLETE_MEDALS,
        } });
        return true;
      },
      claimZukanAnniversary: () => {
        const { save } = get();
        if (save.zukanAnniversary || zukanFound(save.collection, defeatedBossIds(save).length) < ANNIVERSARY_COUNT) return false;
        set({ save: { ...save, zukanAnniversary: true, mythShards: save.mythShards + 2, commemorativeTicket: true } });
        return true;
      },

      undoLastFusion: () => {
        const { save } = get();
        const record = save.lastFusion;
        if (!record) return false;
        const { collection, evoPoints, plus, directEvoPoints } = undoFusion(save, record);
        const recipe = record.kiwami ? kiwamiRecipe(record.targetId) : undefined;
        const stage = recipe ? stageProgress(save, recipe.dan) : null;
        const stages = recipe && stage
          ? { ...save.stages, [recipe.dan]: { ...stage, bossMarks: (stage.bossMarks ?? 0) + KIWAMI_COST } }
          : save.stages;
        const next = { ...save, collection, evoPoints, plus, directEvoPoints, stages, lastFusion: null, mythShards: save.mythShards + (record.myth ? MYTH_COST : 0) };
        // しんか後の子が いなくなった時は、パーティからも 外れる（ほかの子は そのまま）
        set({ save: { ...next, party: normalizeParty(next.party, partyMine(next), PARTY_POOL) } });
        return true;
      },

      importSave: (save) => set({ replay:null, save: { ...mergeSave(save), islandCommandReceipts:[], familyResetEpoch:get().save.familyResetEpoch+1 }, screen: 'title', summary: null, pendingJoin: null, pendingSwapBase: null, fusionBase: null, fusionAltar: false, introReturnTo: 'home', battlePowerUp: false }),

      resetAll: () => set({ replay:null, save: {...freshSave(), familyResetEpoch:get().save.familyResetEpoch+1}, screen: 'title', summary: null, pendingJoin: null, pendingSwapBase: null, fusionBase: null, fusionAltar: false, introReturnTo: 'home', battlePowerUp: false }),
    }),
    {
      name: SAVE_KEY, storage,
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
