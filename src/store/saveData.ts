import { cleanZpd, freshZpd, type Zpd } from '../engine/zpd';
import {readFestivalReceipt,type FestivalReceipt} from '../festival/schedule';
import { CHALLENGER_GOAL, isGraduated } from '../engine/challenge';
import { cleanShop, freshShop, legacyShopAccess, type ShopState } from '../engine/shop';
import { cleanReviewCare, freshReviewCare, type ReviewCare } from '../engine/reviewCare';
import type { MathMix } from '../engine/curriculum';
import { QUESTION_LEVELS, type QuestionLevel } from '../engine/types';
import { ADVANCED_MODES, freshAdvanced, OMIYAGE_KEYS, REMAINDER_KEYS, type AdvancedMode, type AdvancedProgress } from '../engine/advanced';
import { DIVISION_DANS, divisionUnlocked, type DivisionMastery } from '../engine/division';
import { cleanSansu, DEFAULT_SANSU, type SansuMode, type SansuProgress } from '../engine/sansu';
import { cleanMissedFacts, cleanTimes, type MissedFact, type PersonalTimes, type QuickPace } from '../engine/battleBonuses';
/**
 * セーブデータの形と、読みこみ時の後方互換（Vitest でテスト）。
 * zustand や localStorage には さわらない純粋なロジック。
 */
import { evolvesTo, rarityOf, typeOf, type PartnerKey, type PartnerStage } from '../data/monsters';
import { CONTINENT_ORDER, isStageDan, LEGACY_DAN, nextPlayableDan, STAGE_ORDER, START_DAN, stageOf } from '../data/stages';
import type { BattleMode } from '../engine/battle';
import { freshDaily, MAX_DAILY_TICKETS, type DailyState } from '../engine/daily';
import { freshDungeon, type DungeonState } from '../engine/dungeon';
import { canBeBase, migrateFusionPoints, legacyPlusOf, pointsOf, type EvoPoints, type FusionRecord, type PlusLevels } from '../engine/fusion';
import type { Collection, CollectionEntry } from '../engine/gacha';
import { initialFact, initialMastery } from '../engine/mastery';
import {
  isSugorokuBranch,
  isSugorokuNodeId,
  MAX_DICE,
  migrateSugorokuNode,
  QUEST_STEPS,
  questCleared,
  SUGOROKU_GOAL,
  SUGOROKU_MAP,
  SUGOROKU_START,
  SUGOROKU_WALL1_NODE,
  SUGOROKU_WALL2_NODE,
  type SugorokuBranch,
  type SugorokuNodeId,
} from '../engine/quest';
import { normalizeParty, PARTY_POOL, partyCollection, recommendParty, type Party } from '../engine/party';
import { KIWAMI_RECIPES, kiwamiRecipe } from '../engine/kiwami';
import { awardKuku, bossShardGift, freshShinwa, MYTH_RECIPES, type ShinwaState } from '../engine/shinwa';
import { SESSION_LENGTH, type Difficulty } from '../engine/session';
import { MULTIPLIERS, type FactState, type Mastery, type MasteryMap } from '../engine/types';
import { WALL_TILES, type WallTile } from '../engine/wall';

/** 保護者用のプレイ記録（1セッション1行）。 */
export interface PlayRecord {
  at: number;
  mode: BattleMode;
  temple?: boolean;
  total: number;
  firstTry: number;
  medals: number;
  maxCombo: number;
  seconds: number;
  /** どの しま（だん）か。むかしの記録には ない → 5のしま */
  dan?: number;
  /** かべバトル: どの かべ（3・6 = おおモヤ / 7 = ぬし）で、かったか。ふつうの ぼうけんには ない */
  wall?: WallTile;
  won?: boolean;
}

/** しま 1つぶんの すすみぐあい。 */
export interface StageProgress {
  /** この しまで 通常の ぼうけんを おえたことが ある */
  adventureStarted?: boolean;
  landfallClaimed?: boolean;
  graduationCelebrated?: boolean;
  /** しまが ひらいている */
  unlocked: boolean;
  /** ぬしバトルが ひらいた（9問 ぜんぶ おぼえ度2） */
  bossUnlocked: boolean;
  /** ぬしを たおした */
  bossDefeated: boolean;
  /** きわみに つかう この しまの ぬしの しるし。 */
  bossMarks?: number;
  /** ぼうけんマップで これまでに クリアした マスの かず（0〜5）。コマが もどらない ための 記録。むかしのセーブには ない → 0 */
  questBest?: number;
  /** かべバトル: おおモヤ③・⑥に かった。むかしのセーブ（かべが できる まえ）は、もう とおりすぎた マスを「かった」ことに する */
  wall3?: boolean;
  wall6?: boolean;
  /** かべで 負けた 回数（リベンジ用。かつと 0 に もどる）。キーは マス（3・6・7 = ぬし） */
  wallLosses?: Partial<Record<WallTile, number>>;
  /** Latest cause of defeat on an uncleared boss. */
  nushiLoss?: 'hp' | 'limit';
  wallEquipDays?: Partial<Record<WallTile, string>>;
  /** すごろくの いまの マス（むかしのセーブは おぼえ度・かべから うつす）。 */
  sugorokuNode?: SugorokuNodeId;
  /** わかれみちで えらんだ ルート（'safe' | 'bold'）。 */
  sugorokuBranch?: SugorokuBranch;
  /** この しまで すでにもらった ごほうびマス（重複もらえない ため）。 */
  sugorokuClaimed?: SugorokuNodeId[];
}

/**
 * いまの セーブの かたち。2 = しまごと（だんごと）に 保存。
 * 3 = しまが ふえた（1のしまから はじまる。それより まえの セーブは 5のしまで あそんでいた）。
 * 4 =「かべバトル」が できた（それより まえの セーブは、とおりすぎた おおモヤ・たおした ぬしを「かった」ことに する）。
 * 5 =「すごろくマップ」が できた（サイコロ・パワーアップ・18マスの いち）。
 */
export const validCommandId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_:.\-]{1,128}$/.test(id);
export const SAVE_VERSION = 13;

/** localStorage に保存するデータ。個人情報は入れない・端末の外に出さない。 */
export interface SaveData extends DailyState, DungeonState, ShinwaState {
  zpd: Zpd;
  islandCommandReceipts: string[];
  familyResetEpoch: number;
  festivalReceipt?: FestivalReceipt;
  shop: ShopState;
  challengerStars: number;
  saveVersion: number;
  partner: PartnerKey | null;
  partnerStage: PartnerStage;
  zukanComplete: boolean;
  introDone: boolean;
  /** とびいし（しまの はじめの れんしゅう）を おえた しま（だん）。むかしのセーブの introDone は 5のしま */
  introDans: number[];
  /** いま いる しま（だん） */
  currentDan: number;
  /** だんごとの おぼえ度（だん → かける数 → 状態）。むかしのセーブの mastery は 5のだんに うつす */
  masteryByDan: Record<number, MasteryMap>;
  divMasteryByDan: DivisionMastery;
  advanced: AdvancedProgress;
  divisionCelebrated: boolean;
  /** しまごとの すすみぐあい（だん → ひらいたか・ぬし）。むかしのセーブは 5のしまが ひらいている */
  stages: Record<number, StageProgress>;
  sessionCount: number;
  medals: number;
  totalMedals: number;
  collection: Collection;
  dupStreak: number;
  gachaCount: number;
  reducedFx: boolean;
  /** Global sound switch, including effects. */
  bgmOn: boolean;
  bgmMusicOn: boolean;
  sfxOn: boolean;
  bgmVolume: number;
  bgmAsked: boolean;
  log: PlayRecord[];
  /** いっしょに ぼうけんする なかま（やせいモン か、たおした あとの ぬし・2体まで）。あいぼうは べつ */
  party: Party;
  /** てきの つよさ（保護者メニュー）: やさしい / ふつう / やりごたえ。むかしのセーブには ない → ふつう */
  difficulty: Difficulty;
  /**
   * かべの スリル（じかん＆まちがい・保護者メニュー）: かべバトルで、まちがえると モヤモヤだまが 1つ すすみ、
   * かんがえこむと てきが ちからを ためる。むかしのセーブに せっていが なければ「やりごたえ」だけ ON
   */
  wallThrill: boolean;
  /** ガチャ: ★2以上が 出ていない回数（レア天井） */
  sinceRare: number;
  /** ガチャ: ★3が 出ていない回数（スーパーレア天井） */
  sinceSuper: number;
  /** がったい: ベースごとに たまっている ポイント */
  evoPoints: EvoPoints;
  /** A present entry, including zero, supersedes the legacy evolution balance. */
  directEvoPoints?: EvoPoints;
  plus: PlusLevels;
  /** がったい: さいごの 1回（保護者メニューの「さいごの がったいを もどす」用） */
  lastFusion: FusionRecord | null;
  /** すごろくの サイコロの こり回数（1ぼうけん クリアで +1 / ノーミスで +2）。 */
  dice: number;
  /** つぎの バトルを ひっさつゲージ まんたんで はじめる（パワーアップマス）。 */
  powerUp: boolean;
  adventureRevenge: boolean;
  sansuMode: SansuMode;
  mathMix: MathMix;
  fixedSansuLevel: QuestionLevel | null;
  upwardInvites: boolean;
  reviewCare: ReviewCare;
  sansu: SansuProgress;
  quickPace: QuickPace;
  personalTimes: PersonalTimes;
  missedFacts: MissedFact[];
  // きょうの ガチャ（DailyState）: dailyDay・dailyTickets・stamps・shinyBoost。
  // きょうの ダンジョン（DungeonState）: dungeonDay・dungeonBest。むかしのセーブには ない → まだ クリアしていない。
  // 日付は「YYYY-MM-DD」だけ（時刻や 場所は 入れない）。
}

/** むかしの セーブ（v1）に あった項目。読みこむ時に 新しい かたちへ うつす。 */
interface LegacyFields {
  fusionPts?: EvoPoints;
  mastery?: MasteryMap;
  bossUnlocked?: boolean;
  bossDefeated?: boolean;
}

export type SavedData = Partial<SaveData> & LegacyFields;

/** かべの スリルの 初期値: 「やりごたえ」だけ ON。 */
export function defaultWallThrill(difficulty: Difficulty): boolean {
  return difficulty === 'hard';
}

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
    zpd: freshZpd(), islandCommandReceipts: [], familyResetEpoch: 0,
    shop: freshShop(),
    challengerStars: 0,
    partner: null,
    partnerStage: 1,
    zukanComplete: false,
    introDone: false,
    introDans: [],
    currentDan: START_DAN,
    masteryByDan: freshMasteryByDan(),
    divMasteryByDan: {},
    advanced: freshAdvanced(),
    divisionCelebrated: false,
    stages: freshStages(),
    sessionCount: 0,
    medals: 0,
    totalMedals: 0,
    collection: {},
    dupStreak: 0,
    gachaCount: 0,
    reducedFx: false,
    bgmOn: false,
    bgmMusicOn: true,
    sfxOn: true,
    bgmVolume: .6,
    bgmAsked: false,
    log: [],
    party: [],
    difficulty: 'normal',
    wallThrill: defaultWallThrill('normal'),
    sinceRare: 0,
    sinceSuper: 0,
    evoPoints: {},
    plus: {},
    lastFusion: null,
    dice: 0,
    powerUp: false,
    adventureRevenge: false,
    sansuMode: 'normal',
    mathMix: 'standard',
    fixedSansuLevel: null,
    upwardInvites: true,
    reviewCare: freshReviewCare(),
    sansu: DEFAULT_SANSU,
    quickPace: 'normal',
    personalTimes: {},
    missedFacts: [],
    ...freshDaily(),
    commemorativeTicket: false,
    ...freshShinwa(),
    ...freshDungeon(),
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

/** その しまの かべ（おおモヤ③・⑥）に かったか（コマの すすみに つかう）。 */
export function questWalls(p: StageProgress): { wall3: boolean; wall6: boolean } {
  const wall6 = p.wall6 === true || p.bossDefeated;
  return { wall3: wall6 || p.wall3 === true, wall6 };
}

/** ぬしに ちょうせん できるか（ほうせき 9こ ＋ おおモヤ⑥に かった）。 */
export function bossOpen(p: StageProgress): boolean {
  return p.bossDefeated || (p.bossUnlocked && questWalls(p).wall6);
}

/** その かべで 負けた 回数（リベンジ）。 */
export function wallLosses(p: StageProgress, tile: WallTile): number {
  return p.wallLosses?.[tile] ?? 0;
}

/** その しまの すごろくの いまの マス（ぬし撃破済みは いつも ゴール）。 */
export function sugorokuNodeOf(p: StageProgress): SugorokuNodeId {
  if (p.bossDefeated) return SUGOROKU_GOAL;
  return p.sugorokuNode && isSugorokuNodeId(p.sugorokuNode) ? p.sugorokuNode : SUGOROKU_START;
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
  return partyCollection(save.collection, defeatedBossIds(save));
}

/** ひらいていて あそべる しま（順番どおり）。 */
export function openDans(save: Pick<SaveData, 'stages'>): number[] {
  return STAGE_ORDER.filter((dan) => stageOf(dan).playable && save.stages[dan]?.unlocked === true);
}

/** その しまの とびいしを おえたか。 */
export function introSeen(save: Pick<SaveData, 'introDans'>, dan: number): boolean {
  return save.introDans.includes(dan);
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

function cleanAdvanced(value: unknown): AdvancedProgress {
  if (!isObject(value)) return freshAdvanced();
  const mastery = (map: unknown, keys: readonly number[]): MasteryMap => isObject(map)
    ? Object.fromEntries(keys.filter((key) => key in map).map((key) => [key, cleanFact(map[key])])) : {};
  const mode = (raw: unknown): AdvancedMode => ADVANCED_MODES.find((mode) => mode === raw) ?? 'auto';
  return {
    d3: mastery(value.d3, REMAINDER_KEYS), m3: mastery(value.m3, OMIYAGE_KEYS),
    d3Mode: mode(value.d3Mode), m3Mode: mode(value.m3Mode),
    m3Full: value.m3Full === true,
    d3Celebrated: value.d3Celebrated === true,
    templeCelebrated: value.templeCelebrated === true,
    templeCleared: value.templeCleared === true,
  };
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

function cleanFusionProgress(rawPoints: unknown, rawPlus: unknown, legacy: boolean) {
  const evoPoints: EvoPoints = {};
  const plus: PlusLevels = {};
  if (isObject(rawPlus)) {
    for (const id of Object.keys(rawPlus)) {
      if (!canBeBase(id)) continue;
      const level = legacyPlusOf(rawPlus as PlusLevels, id);
      if (level > 0) plus[id] = level;
    }
  }
  if (isObject(rawPoints)) {
    for (const id of Object.keys(rawPoints)) {
      if (!canBeBase(id)) continue;
      const points = pointsOf(rawPoints as EvoPoints, id);
      const progress = legacy ? migrateFusionPoints(id, points) : { plus: plus[id] ?? 0, points };
      if (progress.plus > 0) plus[id] = progress.plus;
      if (progress.points > 0) evoPoints[id] = progress.points;
    }
  }
  return { evoPoints, plus };
}
function cleanFusionRecord(v: unknown): FusionRecord | null {
  if (!isObject(v)) return null;
  const { baseId, targetId, materials } = v;
  if (typeof baseId !== 'string' || typeof targetId !== 'string' || !Array.isArray(materials)) return null;
  if (!materials.every((m): m is string => typeof m === 'string')) return null;
  const myth = v.myth === true;
  const kiwami = v.kiwami === true;
  if (kiwami) {
    if (myth || kiwamiRecipe(targetId)?.base !== baseId || materials.length !== 0 || v.evolutions !== 1) return null;
  } else if (myth) {
    const recipe = MYTH_RECIPES.find((r) => r.target === targetId && r.bases.some((id) => id === baseId));
    if (!recipe || v.evolutions !== 1) return null;
    if (materials.length > 0 && (
      'partner' in recipe || materials.length !== 1 || rarityOf(materials[0]) !== 3 || typeOf(materials[0]) !== typeOf(baseId)
    )) return null;
  } else if (!canBeBase(baseId) || (materials.length === 0 && !(v.direct === true && evolvesTo(baseId) === targetId && v.evolutions === 1))) return null;
  const readProgress = (rawPoints: unknown, rawPlus: unknown) => {
    const points = count(rawPoints);
    return rawPlus === undefined ? migrateFusionPoints(baseId, points) : { points, plus: legacyPlusOf({ [baseId]: count(rawPlus) }, baseId) };
  };
  const before = readProgress(v.pointsBefore, v.plusBefore);
  const after = readProgress(v.pointsAfter, v.plusAfter);
  return {
    baseId,
    targetId,
    materials: materials.slice(),
    pointsBefore: myth || kiwami ? 0 : before.points,
    pointsAfter: myth || kiwami ? 0 : after.points,
    ...(myth || kiwami ? {} : { plusBefore: before.plus, plusAfter: after.plus }),
    evolutions: count(v.evolutions),
    targetWasNew: v.targetWasNew === true,
    ...(v.direct === true && !myth && !kiwami && evolvesTo(baseId) ? { direct: true } : {}),
    ...(v.shinyGained === true ? { shinyGained: true } : {}),
    ...(myth ? { myth: true } : {}),
    ...(kiwami ? { kiwami: true } : {}),
  };
}

/**
 * 保存されていたデータを いまの形に合わせる（なにも へらさない）。
 * - なかった項目は はじめの値で うめる（むかしのセーブも そのまま つづきから あそべる）。
 * - むかしのセーブ（mastery・bossUnlocked・bossDefeated が ひとつずつ）: 5のしまの ものとして うつす。
 *   5のしまは ひらいている ことに なる。おぼえ度・ぬしの 記録・かぶりの数（count）は そのまま。
 * - しまが ふえる まえの セーブ（saveVersion 3 より まえ・あいぼうが いる）: 5のしまで あそんでいたので、
 *   1のしまと 5のしまの 両方が ひらいていて、いまいる しまは 5のしまの まま。とびいしも 5のしまは おえている。
 * - パーティが まだない むかしのセーブ: もっている子から おすすめの2体を ならべておく。
 * - パーティの中の、もっていない子・知らない id は 外す（ぬしは たおした あとだけ なかまに できる）。
 * - てきの つよさが まだない むかしのセーブ: ふつう。
 * - きょうの ガチャが まだない むかしのセーブ: チケット0・スタンプ0 から はじまる。
 * - きょうの ダンジョンが まだない むかしのセーブ: まだ クリアしていない（きょうから あそべる）。
 * - 「かべバトル」が できる まえの セーブ（saveVersion 4 より まえ）: コマが もう とおりすぎた おおモヤ（③・⑥）と
 *   たおした ぬしは「かった」ことに する（コマは もどらない）。コマが いま 立っている おおモヤは これから ちょうせん。
 */
export function mergeSave(saved: SavedData | null | undefined): SaveData {
  const base = freshSave();
  if (!saved || typeof saved !== 'object') return base;
  const { mastery: legacyMastery, bossUnlocked: legacyUnlocked, bossDefeated: legacyDefeated, fusionPts: legacyFusionPoints, ...rest } = saved;
  const beforeSansuStages = count(rest.saveVersion) < 7;
  // しまが ふえる まえから あそんでいた セーブ（5のしまが さいしょの しまだった）
  const fromBefore = count(rest.saveVersion) < 3 && typeof rest.partner === 'string';

  // だんごとの おぼえ度: 新しい かたちが あれば それを、なければ むかしの mastery を 5のだんへ
  const masteryByDan = freshMasteryByDan();
  if (isObject(rest.masteryByDan)) {
    for (const dan of STAGE_ORDER) if (dan in rest.masteryByDan) masteryByDan[dan] = cleanMastery(rest.masteryByDan[dan]);
  } else if (legacyMastery !== undefined) {
    masteryByDan[LEGACY_DAN] = cleanMastery(legacyMastery);
  }

  const stages = freshStages();
  const log = Array.isArray(rest.log) ? rest.log : [];
  const beforeChallenge = count(rest.saveVersion) < 10;
  if (isObject(rest.stages)) {
    for (const dan of STAGE_ORDER) {
      const s = (rest.stages as Record<number, Partial<StageProgress> | undefined>)[dan];
      if (!isObject(s)) continue;
      const bossDefeated = s.bossDefeated === true;
      const bossUnlocked = s.bossUnlocked === true || bossDefeated;
      // あそんだ あとが ある しまは ひらいている
      stages[dan] = { unlocked: s.unlocked === true || bossUnlocked || dan === START_DAN, bossUnlocked, bossDefeated };
      // ぼうけんマップの すすみ（ある時だけ。むかしのセーブは おぼえ度から きまる）
      const questBest = Math.min(QUEST_STEPS, count(s.questBest));
      if (questBest > 0) stages[dan].questBest = questBest;
      if (s.adventureStarted === true) stages[dan].adventureStarted = true;
    }
    // むかしの しるしが まざっていても へらさない（たおした ぬしは たおした まま）
    if (legacyDefeated === true || legacyUnlocked === true) {
      const s = stages[LEGACY_DAN];
      stages[LEGACY_DAN] = { unlocked: true, bossUnlocked: true, bossDefeated: s.bossDefeated || legacyDefeated === true };
    }
  } else if (legacyMastery !== undefined || legacyUnlocked !== undefined || legacyDefeated !== undefined) {
    const bossDefeated = legacyDefeated === true;
    const bossUnlocked = legacyUnlocked === true || bossDefeated;
    // あいぼうを えらぶ まえの（あそんでいない）セーブは まっさら: 1のしまから はじまる
    stages[LEGACY_DAN] = { unlocked: fromBefore || bossUnlocked, bossUnlocked, bossDefeated };
  }
  if (fromBefore) stages[LEGACY_DAN] = { ...stages[LEGACY_DAN], unlocked: true };
  const divMasteryByDan: DivisionMastery = {};
  for (const dan of DIVISION_DANS) {
    if (isObject(rest.divMasteryByDan) && dan in rest.divMasteryByDan) {
      const facts = rest.divMasteryByDan[dan];
      if (isObject(facts)) {
        divMasteryByDan[dan] = Object.fromEntries(MULTIPLIERS.filter((b) => b in facts).map((b) => [b, cleanFact(facts[b])]));
      }
    }
  }
  if (count(rest.saveVersion) < 8) {
    for (const dan of STAGE_ORDER) {
      if (MULTIPLIERS.some((b) => masteryByDan[dan][b].seen > 0) || stages[dan].bossDefeated) {
        stages[dan].adventureStarted = true;
      }
    }
  }
  // かべバトル: むかしのセーブは コマの 位置から、いまの セーブは きろくから（ぬしを たおしていれば ぜんぶ かった）
  const beforeWalls = count(rest.saveVersion) < 4;
  const beforeSugoroku = count(rest.saveVersion) < 5;
  for (const dan of STAGE_ORDER) {
    const s = stages[dan];
    const raw = isObject(rest.stages) ? (rest.stages as Record<number, unknown>)[dan] : undefined;
    const saved = isObject(raw) ? raw : {};
    const marks = count(saved.bossMarks);
    if (s.bossDefeated && marks > 0 && KIWAMI_RECIPES.some((recipe) => recipe.dan === dan)) s.bossMarks = marks;
    const passed = beforeWalls ? questCleared(masteryByDan[dan], s.bossUnlocked, s.questBest ?? 0) : 0;
    const wall6 = s.bossDefeated || (beforeWalls ? s.bossUnlocked : saved.wall6 === true);
    const wall3 = wall6 || (beforeWalls ? passed >= 3 : saved.wall3 === true);
    // ぬしを たおした しまは ぜんぶ かっている（しるしは いらない）
    if (wall3 && !s.bossDefeated) s.wall3 = true;
    if (wall6 && !s.bossDefeated) s.wall6 = true;
    if (!s.bossDefeated && (saved.nushiLoss === "hp" || saved.nushiLoss === "limit")) s.nushiLoss = saved.nushiLoss;
    if (isObject(saved.wallLosses)) {
      const losses: Partial<Record<WallTile, number>> = {};
      for (const tile of WALL_TILES) {
        const n = Math.min(99, count(saved.wallLosses[tile]));
        if (n > 0) losses[tile] = n;
      }
      if (Object.keys(losses).length > 0) s.wallLosses = losses;
    }
    if (isObject(saved.wallEquipDays)) {
      const days: Partial<Record<WallTile, string>> = {};
      for (const tile of WALL_TILES) {
        const day = saved.wallEquipDays[tile];
        if (typeof day === 'string' && DAY_KEY.test(day)) days[tile] = day;
      }
      if (Object.keys(days).length > 0) s.wallEquipDays = days;
    }
    if (!s.bossDefeated) {
      const minWallNode: SugorokuNodeId = wall6 ? SUGOROKU_WALL2_NODE : wall3 ? SUGOROKU_WALL1_NODE : SUGOROKU_START;
      let node: SugorokuNodeId = beforeSugoroku
        ? migrateSugorokuNode({ bossUnlocked: s.bossUnlocked, bossDefeated: s.bossDefeated, questBest: s.questBest, wall3, wall6 }, masteryByDan[dan])
        : isSugorokuNodeId(saved.sugorokuNode)
          ? saved.sugorokuNode
          : SUGOROKU_START;
      if (SUGOROKU_MAP[node].step < SUGOROKU_MAP[minWallNode].step) node = minWallNode;
      if (node !== SUGOROKU_START) s.sugorokuNode = node;
      const inferredBranch = isSugorokuBranch(saved.sugorokuBranch) ? saved.sugorokuBranch : SUGOROKU_MAP[node].branch;
      if (inferredBranch) s.sugorokuBranch = inferredBranch;
    } else if (isSugorokuBranch(saved.sugorokuBranch)) {
      s.sugorokuBranch = saved.sugorokuBranch;
    }
    if (Array.isArray(saved.sugorokuClaimed)) {
      const claimed = [...new Set(saved.sugorokuClaimed.filter(isSugorokuNodeId))];
      if (claimed.length > 0) s.sugorokuClaimed = claimed;
    }
  }
  // ぬしを たおした しまの 次の「あそべる」しまは ひらいている（とちゅうで しまが ふえても 先へ すすめる）
  for (const dan of STAGE_ORDER) {
    const next = nextPlayableDan(dan);
    if (next !== null && stages[dan].bossDefeated) stages[next] = { ...stages[next], unlocked: true };
  }

  for (const dan of STAGE_ORDER) {
    const stage = stages[dan];
    const previous = rest.stages?.[dan];
    const completed = log.some((record) => record?.mode === 'adventure' && !record.temple &&
      (record.dan ?? LEGACY_DAN) === dan && record.total >= 12 && record.won !== false);
    if (previous?.landfallClaimed === true || (beforeChallenge && (stage.bossDefeated || (stage.adventureStarted && completed)))) {
      stage.landfallClaimed = true;
    }
    if (previous?.graduationCelebrated === true || isGraduated({ stages, masteryByDan }, dan)) {
      stage.graduationCelebrated = true;
    }
  }

  // とびいしを おえた しま。むかしの introDone は 5のしまの こと
  const introDans = Array.isArray(rest.introDans) ? STAGE_ORDER.filter((dan) => (rest.introDans as unknown[]).includes(dan)) : [];
  if (fromBefore && rest.introDone === true && !introDans.includes(LEGACY_DAN)) introDans.push(LEGACY_DAN);

  const reviewCare = cleanReviewCare(rest.reviewCare);
  if (!rest.reviewCare) {
    // Old saves have mastery timestamps but no count of finished adventures.
    // Begin the seven-session clock here and retain known post-graduation drops.
    for (const dan of STAGE_ORDER) {
      if (!stages[dan].graduationCelebrated) continue;
      const setbacks = MULTIPLIERS.filter((b) => masteryByDan[dan][b].level === 1);
      if (setbacks.length) reviewCare.setbacks[dan] = setbacks;
    }
  }
  const collection = awardKuku(cleanCollection(rest.collection), stages, masteryByDan);
  const legacyProgress = cleanFusionProgress(legacyFusionPoints, undefined, true);
  const progress = cleanFusionProgress(rest.evoPoints, rest.plus, count(rest.saveVersion) < 9);
  // Prefer the current field for IDs present in both formats.
  for (const id of new Set([...Object.keys(legacyProgress.evoPoints), ...Object.keys(legacyProgress.plus)])) {
    if ((isObject(rest.evoPoints) && id in rest.evoPoints) || (isObject(rest.plus) && id in rest.plus)) continue;
    if (legacyProgress.evoPoints[id]) progress.evoPoints[id] = legacyProgress.evoPoints[id];
    if (legacyProgress.plus[id]) progress.plus[id] = legacyProgress.plus[id];
  }
  const mine = partyMine({ collection, stages });
  const party = rest.party === undefined ? recommendParty(mine, PARTY_POOL) : normalizeParty(rest.party, mine, PARTY_POOL);
  const difficulty: Difficulty = rest.difficulty === 'easy' ? 'easy' : rest.difficulty === 'hard' ? 'hard' : 'normal';
  const canStay = (dan: unknown): dan is number => isStageDan(dan) && stages[dan].unlocked && stageOf(dan).playable;
  // しまが ふえる まえの セーブは、いままで あそんでいた 5のしまから つづき
  const currentDan = fromBefore ? LEGACY_DAN : canStay(rest.currentDan) ? rest.currentDan : START_DAN;

  const bossGift = bossShardGift(stages, rest.mythBossGift === true);
  const shop = cleanShop(rest.shop);
  if (count(rest.saveVersion) < 6 && legacyShopAccess(stages)) shop.legacyAccess = true;
  return {
    ...base,
    ...rest,
    saveVersion: SAVE_VERSION,
    zpd: cleanZpd(rest.zpd, cleanSansu(rest.sansu, beforeSansuStages).level,
      QUESTION_LEVELS.includes(rest.fixedSansuLevel as QuestionLevel) ? rest.fixedSansuLevel! : null),
    familyResetEpoch: Number.isSafeInteger(rest.familyResetEpoch) ? count(rest.familyResetEpoch) : 0,
    festivalReceipt:readFestivalReceipt(rest.festivalReceipt),
    islandCommandReceipts: Array.isArray(rest.islandCommandReceipts) ? [...new Set(rest.islandCommandReceipts.filter(validCommandId))] : [],
    bgmAsked: rest.bgmAsked === true,
    bgmMusicOn: rest.bgmMusicOn !== false,
    sfxOn: rest.sfxOn !== false,
    bgmOn: rest.bgmAsked === true && rest.bgmOn === true,
    bgmVolume: typeof rest.bgmVolume === 'number' && Number.isFinite(rest.bgmVolume)
      ? Math.min(1, Math.max(0, rest.bgmVolume)) : base.bgmVolume,
    partnerStage: rest.partnerStage === 3 || (rest.partner && CONTINENT_ORDER.some((dan) => stages[dan].bossDefeated))
      ? 3 : rest.partnerStage === 2 ? 2 : 1,
    zukanComplete: rest.zukanComplete === true,
    shop,
    introDone: rest.introDone === true || introDans.length > 0,
    introDans,
    currentDan,
    masteryByDan,
    divMasteryByDan,
    advanced: cleanAdvanced(rest.advanced),
    divisionCelebrated: rest.divisionCelebrated === true && divisionUnlocked(stages),
    stages,
    collection,
    party,
    log,
    challengerStars: Math.min(CHALLENGER_GOAL - 1, count(rest.challengerStars)),
    difficulty,
    wallThrill: typeof rest.wallThrill === 'boolean' ? rest.wallThrill : defaultWallThrill(difficulty),
    sinceRare: count(rest.sinceRare),
    sinceSuper: count(rest.sinceSuper),
    ...progress,
    directEvoPoints: isObject(rest.directEvoPoints)
      ? Object.fromEntries(Object.keys(rest.directEvoPoints).filter((id) => canBeBase(id) && evolvesTo(id)).map((id) => [id, pointsOf(rest.directEvoPoints!, id)]))
      : undefined,
    lastFusion: cleanFusionRecord(rest.lastFusion),
    dice: Math.min(MAX_DICE, count(rest.dice)),
    powerUp: rest.powerUp === true,
    adventureRevenge: rest.adventureRevenge === true,
    sansuMode: rest.sansuMode === 'off' || rest.sansuMode === 'easy' || rest.sansuMode === 'more' ? rest.sansuMode : 'normal',
    mathMix: rest.mathMix === 'focus' || rest.mathMix === 'generous' || rest.mathMix === 'standard'
      ? rest.mathMix : rest.sansuMode === 'more' ? 'generous' : rest.sansuMode === 'easy' ? 'focus' : 'standard',
    fixedSansuLevel: rest.fixedSansuLevel != null && QUESTION_LEVELS.includes(rest.fixedSansuLevel) ? rest.fixedSansuLevel : null,
    upwardInvites: rest.upwardInvites !== false,
    reviewCare,
    sansu: cleanSansu(rest.sansu, beforeSansuStages),
    quickPace: rest.quickPace === 'relaxed' ? 'relaxed' : 'normal',
    personalTimes: cleanTimes(rest.personalTimes, beforeSansuStages),
    missedFacts: cleanMissedFacts(rest.missedFacts, beforeSansuStages),
    dailyDay: typeof rest.dailyDay === 'string' && DAY_KEY.test(rest.dailyDay) ? rest.dailyDay : '',
    dailyTickets: Math.min(MAX_DAILY_TICKETS, count(rest.dailyTickets)),
    stamps: count(rest.stamps),
    shinyBoost: rest.shinyBoost === true,
    commemorativeTicket: rest.commemorativeTicket === true,
    gachaCount: count(rest.gachaCount),
    mythShards: count(rest.mythShards) + bossGift,
    mythBossGift: rest.mythBossGift === true || bossGift > 0,
    mythDungeonDay: typeof rest.mythDungeonDay === 'string' && DAY_KEY.test(rest.mythDungeonDay) ? rest.mythDungeonDay : '',
    mythRematchDay: typeof rest.mythRematchDay === 'string' && DAY_KEY.test(rest.mythRematchDay) ? rest.mythRematchDay : '',
    mythStarDay: typeof rest.mythStarDay === 'string' && DAY_KEY.test(rest.mythStarDay) ? rest.mythStarDay : '',
    zukanAnniversary: rest.zukanAnniversary === true,
    dungeonDay: typeof rest.dungeonDay === 'string' && DAY_KEY.test(rest.dungeonDay) ? rest.dungeonDay : '',
    dungeonBest: Math.min(SESSION_LENGTH, count(rest.dungeonBest)),
  };
}
