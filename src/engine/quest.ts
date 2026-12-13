/**
 * ぼうけんマップ（すごろく）の 純粋なロジック（Vitest でテスト）。
 *
 * しま 1つに マスが 8こ ならぶ:
 *
 *   とびいし → ① → ② → ③モヤ → ④ → ⑤ → ⑥モヤ → ぬし
 *
 * - コマ（あいぼう）は「おぼえ度」で すすむ。出題・おぼえ度の 判定には いっさい さわらない（見せかただけ）。
 *   ③・⑥の おおモヤと ぬしは「かべバトル」（wall.ts）: 9問で モヤを 0 に できたら こえられる。
 *   おぼえ度の 合計（9問 × 0〜2 ＝ 0〜18）が 3 ふえるごとに 1マス。18（ほうせき 9こ）で ぬしの 前。
 * - どの マスを タップしても、はじまるのは いつもの ぼうけん（12問）。マスで 問題は かわらない。
 *   かわるのは てきの つよさ だけ: おくの マスほど モヤ（HP）と モヤモヤだまが つよく、はらした時の メダルも 多い（TILE_TIERS）。
 * - いちど すすんだ マスからは もどらない（まちがえて ほうせきが うすく なっても、コマは そのまま）。
 */
import { rarityOf } from '../data/monsters';
import type { BattleMode } from './battle';
import type { Collection } from './gacha';
import { weightedPick, type Rng } from './rng';
import type { EnemyTier } from './session';
import { MAX_MASTERY, MULTIPLIERS, type MasteryMap } from './types';
import type { WallTile } from './wall';

/** ぼうけんマス の かず（とびいし と ぬし は べつ）。 */
export const QUEST_STEPS = 6;
/** 1マス すすむのに いる おぼえ度（合計）。 */
export const POINTS_PER_STEP = 3;
/** おぼえ度の 合計の さいだい（9問 × 2）。 */
export const MAX_POINTS = MULTIPLIERS.length * MAX_MASTERY;

/** マスの しゅるい。moya = おおモヤの マス（中ボスの ような 見た目。バトルは 同じ）。 */
export type QuestTileKind = 'stones' | 'adventure' | 'moya' | 'boss';
/** done = クリアした / now = いま ちょうせんする（コマが 立つ）/ ahead = まだ 先 */
export type QuestTileState = 'done' | 'now' | 'ahead';

export interface QuestTile {
  /** 0 = とびいし / 1〜6 = ぼうけんマス / 7 = ぬし */
  index: number;
  kind: QuestTileKind;
  state: QuestTileState;
}

/** ぬしの マスの index。 */
export const BOSS_TILE = QUEST_STEPS + 1;

/** ぼうけんマス（1〜6）の しゅるい。3つめ と 6つめ が おおモヤ。 */
export function tileKind(index: number): QuestTileKind {
  if (index <= 0) return 'stones';
  if (index >= BOSS_TILE) return 'boss';
  return index % 3 === 0 ? 'moya' : 'adventure';
}

/**
 * マスごとの てきの つよさ（マス 1 → 6。おくへ すすむほど だんだん つよく なる）。
 *
 *   マス      モヤ(HP)  モヤモヤだま  はらした メダル   ★1 の 数字（5のしま）
 *   1         ×1.0      ×1.0         +1               モヤ  80・こうげき 10（いままでと 同じ）
 *   2         ×1.25     ×1.25        +1               モヤ 100・こうげき 15
 *   3 おおモヤ ×1.75     ×1.5         +2               モヤ 140・こうげき 15
 *   4         ×2.0      ×1.5         +2               モヤ 160・こうげき 15
 *   5         ×2.25     ×1.75        +2               モヤ 180・こうげき 20
 *   6 おおモヤ ×3.0      ×2.0         +3               モヤ 240・こうげき 20
 *
 *   モヤモヤだま（こうげき）は 5きざみ: ★2 は 20/25/30/30/35/40、★3 は 30/40/45/45/55/60。
 *   シミュレーション（★1 2ひきの パーティ・ぜんぶ いっぱつ せいかい）: マス 3 で げんきが 半分ほど のこり、
 *   マス 6 は 3回に 1回ほど ダウン（はんぶん ふっかつ）。★3 いじょうの パーティなら ほぼ ダウンしない。
 *   こうげきを 3ばいまで 上げると ★1 パーティが マス 6 で ほぼ 毎回 ダウンして しまうので、2ばいまでに している。
 *
 * - おおモヤの マス（3・6）は 大きく つよく なる 中ボス。レアな子も 出やすい（party.ts の RARE_ENEMY_WEIGHT）。
 * - モヤモヤだまが つよい マスでは、とくいな ぞくせいの「ガード！」（はんぶん）・🛡ぼうぎょ・❤たいりょくの なかまが いきる。
 * - 問題数（12問）・出題・おぼえ度の 判定は どの マスでも 同じ。げんきが 0 に なっても 負けない（はんぶん ふっかつ）。
 * - 保護者メニューの「やさしい」は この 数字に さらに かかる（モヤ 7わり・モヤモヤだま はんぶん）。
 */
export const TILE_TIERS: readonly EnemyTier[] = [
  { level: 1, hpMul: 0.85, attackMul: 0.8, defeatBonus: 1, big: false },
  { level: 2, hpMul: 1, attackMul: 1, defeatBonus: 1, big: false },
  { level: 3, hpMul: 1.25, attackMul: 1.25, defeatBonus: 2, big: true },
  { level: 4, hpMul: 1.55, attackMul: 1.55, defeatBonus: 2, big: false },
  { level: 5, hpMul: 1.9, attackMul: 1.9, defeatBonus: 2, big: false },
  { level: 6, hpMul: 2.3, attackMul: 2.3, defeatBonus: 3, big: true },
];

/** ぼうけんマス（1〜6）の てきの つよさ。はんいの 外は ちかい マスに まるめる。 */
export function tileTier(index: number): EnemyTier {
  const i = Math.max(1, Math.min(QUEST_STEPS, Math.floor(Number.isFinite(index) ? index : 1)));
  return TILE_TIERS[i - 1];
}

/** おぼえ度の 合計（0〜18）。 */
export function masteryPoints(mastery: MasteryMap): number {
  return MULTIPLIERS.reduce((n, b) => n + Math.min(MAX_MASTERY, mastery[b]?.level ?? 0), 0);
}

/** かべ（おおモヤ③・⑥）に かったか。わたすと コマは かべを こえるまで その マスで とまる。 */
export interface QuestWalls {
  wall3: boolean;
  wall6: boolean;
}

/**
 * クリアした ぼうけんマスの かず（0〜6）。
 * ぬしバトルが ひらいていれば 6。best は これまでに すすんだ いちばん 先（もどらない ように）。
 *
 * walls を わたすと「かべ」が はたらく:
 * - おおモヤ③に かつまで コマは ③で とまる（かつと ④へ）。おおモヤ⑥に かつまで ⑥で とまる（かつと ぬしの 前へ）。
 * - かった かべより 手前には もどらない。
 */
export function questCleared(mastery: MasteryMap, bossUnlocked: boolean, best = 0, walls?: QuestWalls): number {
  const points = masteryPoints(mastery);
  // 6マスめ（ぬしの 前）は ほうせきが 9こ そろった時 だけ
  const fromPoints = points >= MAX_POINTS ? QUEST_STEPS : Math.min(QUEST_STEPS - 1, Math.floor(points / POINTS_PER_STEP));
  const kept = Math.max(0, Math.min(QUEST_STEPS - 1, Math.floor(best)));
  const base = bossUnlocked ? QUEST_STEPS : Math.max(fromPoints, kept);
  if (!walls) return base;
  if (!walls.wall3 && !walls.wall6) return Math.min(base, 2);
  if (!walls.wall6) return Math.min(Math.max(base, 3), QUEST_STEPS - 1);
  return QUEST_STEPS;
}

/** コマが 立つ マス（いま ちょうせんする マス）。ぜんぶ クリアしたら ぬし。 */
export function questPosition(cleared: number): number {
  return Math.min(BOSS_TILE, Math.max(0, cleared) + 1);
}

/**
 * マップの マス 8こ（とびいし・ぼうけん 6・ぬし）と、それぞれの ようす。
 * bossOpen = false（ほうせきが まだ 9こ そろっていない）の時、ぬしは コマが 前に いても まだ モヤの 中。
 */
export function questTiles(cleared: number, bossDefeated: boolean, bossOpen = true): QuestTile[] {
  const at = questPosition(cleared);
  const tiles: QuestTile[] = [{ index: 0, kind: 'stones', state: 'done' }];
  for (let i = 1; i <= QUEST_STEPS; i++) {
    tiles.push({ index: i, kind: tileKind(i), state: i <= cleared ? 'done' : i === at ? 'now' : 'ahead' });
  }
  tiles.push({ index: BOSS_TILE, kind: 'boss', state: bossDefeated ? 'done' : at === BOSS_TILE && bossOpen ? 'now' : 'ahead' });
  return tiles;
}

/* ═══════════════════════════════════════════════════════════════════════
 * 本格すごろくマップ（1島 18ノード / ルート長 15マス step 0〜14 ＋ わかれみち）
 * ═══════════════════════════════════════════════════════════════════════ */

export type SugorokuBranch = 'safe' | 'bold';

export type SugorokuNodeId =
  | 'n0'
  | 'n1'
  | 'n2'
  | 'n3'
  | 'n4'
  | 'n5'
  | 'n6a'
  | 'n7a'
  | 'n8a'
  | 'n6b'
  | 'n7b'
  | 'n8b'
  | 'n9'
  | 'n10'
  | 'n11'
  | 'n12'
  | 'n13'
  | 'n14';

export type SugorokuTileKind =
  | 'stones'
  | 'adventure'
  | 'treasure'
  | 'ally'
  | 'powerup'
  | 'extraDice'
  | 'strongMoya'
  | 'back'
  | 'moya'
  | 'boss';

export type CalculationTile = 'plus' | 'minus' | 'division' | 'calculationChest';

const CALCULATION_TILES: Partial<Record<SugorokuNodeId, CalculationTile>> = {
  n4: 'plus',
  n6a: 'calculationChest',
  n7a: 'minus',
  n9: 'plus',
  n13: 'minus',
};

export const CALCULATION_TILE_LABELS: Record<CalculationTile, string> = {
  plus: 'プラスマス',
  minus: 'マイナスマス',
  division: 'わるマス（÷）',
  calculationChest: 'たしひき たからばこ',
};

export function calculationTile(id: SugorokuNodeId, enabled: boolean, division = false): CalculationTile | undefined {
  if (!enabled) return undefined;
  return division && (id === 'n7a' || id === 'n9') ? 'division' : CALCULATION_TILES[id];
}

export const SUGOROKU_START: SugorokuNodeId = 'n0';
export const SUGOROKU_FORK_NODE: SugorokuNodeId = 'n5';
export const SUGOROKU_WALL1_NODE: SugorokuNodeId = 'n5';
export const SUGOROKU_WALL2_NODE: SugorokuNodeId = 'n10';
export const SUGOROKU_GOAL: SugorokuNodeId = 'n14';
export const SUGOROKU_GOAL_STEP = 14;
/** サイコロの 出目（1〜3）。3マスの わかれみちを とびこさず、中ボスの あいだで たのしいマスに とまりやすい。 */
export const SUGOROKU_DICE_MIN = 1;
export const SUGOROKU_DICE_MAX = 3;
export const MAX_DICE = 99;
/** つよいモヤマスを クリアした時の ごほうびメダル。 */
export const STRONG_MOYA_BONUS = 2;
export const CALCULATION_MEDALS = 2;

export interface SugorokuNode {
  id: SugorokuNodeId;
  step: number;
  kind: SugorokuTileKind;
  label: string;
  next: SugorokuNodeId | null;
  nextByBranch?: Readonly<Record<SugorokuBranch, SugorokuNodeId>>;
  prev: SugorokuNodeId | null;
  branch?: SugorokuBranch;
  wall?: WallTile;
  tier?: number;
  medals?: number;
  rare?: boolean;
  strongBonus?: number;
}

export const SUGOROKU_BOARD: readonly SugorokuNode[] = [
  { id: 'n0', step: 0, kind: 'stones', label: 'とびいし', next: 'n1', prev: null },
  { id: 'n1', step: 1, kind: 'treasure', label: 'たから+3', next: 'n2', prev: 'n0', medals: 3 },
  { id: 'n2', step: 2, kind: 'ally', label: 'なかま', next: 'n3', prev: 'n1', rare: false },
  { id: 'n3', step: 3, kind: 'back', label: '1もどる', next: 'n4', prev: 'n2' },
  { id: 'n4', step: 4, kind: 'extraDice', label: 'もう1かい', next: 'n5', prev: 'n3' },
  { id: 'n5', step: 5, kind: 'moya', label: 'おおモヤ①', next: null, nextByBranch: { safe: 'n6a', bold: 'n6b' }, prev: 'n4', wall: 3, tier: 3 },
  { id: 'n6a', step: 6, kind: 'treasure', label: 'たから+5', next: 'n7a', prev: 'n5', branch: 'safe', medals: 5 },
  { id: 'n7a', step: 7, kind: 'powerup', label: 'パワーUP', next: 'n8a', prev: 'n6a', branch: 'safe' },
  { id: 'n8a', step: 8, kind: 'ally', label: 'なかま', next: 'n9', prev: 'n7a', branch: 'safe', rare: false },
  { id: 'n6b', step: 6, kind: 'strongMoya', label: 'つよいモヤ', next: 'n7b', prev: 'n5', branch: 'bold', tier: 4, strongBonus: STRONG_MOYA_BONUS },
  { id: 'n7b', step: 7, kind: 'ally', label: 'レアなかま', next: 'n8b', prev: 'n6b', branch: 'bold', rare: true },
  { id: 'n8b', step: 8, kind: 'treasure', label: 'おおたから+8', next: 'n9', prev: 'n7b', branch: 'bold', medals: 8 },
  { id: 'n9', step: 9, kind: 'adventure', label: 'ぼうけん', next: 'n10', prev: 'n8a', tier: 4 },
  { id: 'n10', step: 10, kind: 'moya', label: 'おおモヤ②', next: 'n11', prev: 'n9', wall: 6, tier: 6 },
  { id: 'n11', step: 11, kind: 'strongMoya', label: 'つよいモヤ', next: 'n12', prev: 'n10', tier: 5, strongBonus: STRONG_MOYA_BONUS },
  { id: 'n12', step: 12, kind: 'back', label: '1もどる', next: 'n13', prev: 'n11' },
  { id: 'n13', step: 13, kind: 'powerup', label: 'パワーUP', next: 'n14', prev: 'n12' },
  { id: 'n14', step: 14, kind: 'boss', label: 'ぬし', next: null, prev: 'n13', wall: 7 },
];

export const SUGOROKU_MAP: Readonly<Record<SugorokuNodeId, SugorokuNode>> = Object.fromEntries(
  SUGOROKU_BOARD.map((n) => [n.id, n]),
) as Readonly<Record<SugorokuNodeId, SugorokuNode>>;

export interface SugorokuEdge {
  from: SugorokuNodeId;
  to: SugorokuNodeId;
  branch?: SugorokuBranch;
}

export const SUGOROKU_EDGES: readonly SugorokuEdge[] = SUGOROKU_BOARD.flatMap((n) => {
  if (n.nextByBranch) {
    return [
      { from: n.id, to: n.nextByBranch.safe, branch: 'safe' as const },
      { from: n.id, to: n.nextByBranch.bold, branch: 'bold' as const },
    ];
  }
  if (n.next) return [{ from: n.id, to: n.next, ...(n.branch ? { branch: n.branch } : {}) }];
  return [];
});

export const SUGOROKU_BRANCH_INFO: Readonly<Record<SugorokuBranch, { title: string; short: string; desc: string }>> = {
  safe: {
    title: 'あんしん・たからルート',
    short: 'あんしん・たから',
    desc: 'たから+5 → パワーUP → なかま の やさしい みち！',
  },
  bold: {
    title: 'つよい敵・レアなかまルート',
    short: 'つよい敵・レア',
    desc: 'つよいモヤ → レアなかま → おおたから+20 の みち！',
  },
};

const NODE_IDS = new Set<string>(SUGOROKU_BOARD.map((n) => n.id));

export function isSugorokuNodeId(v: unknown): v is SugorokuNodeId {
  return typeof v === 'string' && NODE_IDS.has(v);
}

export function isSugorokuBranch(v: unknown): v is SugorokuBranch {
  return v === 'safe' || v === 'bold';
}

/** 1ぼうけん（12問）クリアで 1回、ノーミス（全問一発正解）なら 2回 獲得。かべ・ぬし戦では 0。 */
export function diceForBattle(mode: BattleMode, total: number, firstTry: number): number {
  if (mode !== 'adventure' || total <= 0) return 0;
  return firstTry >= total ? 2 : 1;
}

/** サイコロを 1回 ふる（1〜3 の 整数）。 */
export function rollDice(rng: Rng): 1 | 2 | 3 {
  return (SUGOROKU_DICE_MIN + Math.min(SUGOROKU_DICE_MAX - SUGOROKU_DICE_MIN, Math.floor(rng() * (SUGOROKU_DICE_MAX - SUGOROKU_DICE_MIN + 1)))) as 1 | 2 | 3;
}

/** むかしの セーブ（v1〜v4）の すすみぐあいから、新しい すごろく上の 位置を きめる（もどらない）。 */
export function migrateSugorokuNode(
  stage: { bossUnlocked: boolean; bossDefeated: boolean; questBest?: number; wall3?: boolean; wall6?: boolean },
  mastery?: MasteryMap,
): SugorokuNodeId {
  if (stage.bossDefeated) return SUGOROKU_GOAL;
  const wall6 = stage.wall6 === true;
  if (wall6) return SUGOROKU_GOAL;
  const wall3 = stage.wall3 === true;
  const walls: QuestWalls = { wall3, wall6 };
  const best = Math.max(stage.questBest ?? 0, mastery ? questCleared(mastery, stage.bossUnlocked, stage.questBest ?? 0, walls) : 0);
  if (wall3) {
    if (best >= 5) return 'n10';
    if (best >= 4) return 'n9';
    return 'n5';
  }
  if (best >= 2) return 'n5';
  if (best >= 1) return 'n2';
  return SUGOROKU_START;
}

/** いま いる マスが、まだ こえていない かべ・ぬしなら その WallTile を 返す。 */
export function isBlockedAtWall(nodeId: SugorokuNodeId, walls: QuestWalls, bossDefeated: boolean): WallTile | null {
  if (bossDefeated) return null;
  if (nodeId === SUGOROKU_WALL1_NODE && !walls.wall3) return 3;
  if (nodeId === SUGOROKU_WALL2_NODE && !walls.wall6) return 6;
  if (nodeId === SUGOROKU_GOAL) return 7;
  return null;
}

/** わかれみち（n5 の かべを こえた あと）を えらぶ 必要が あるか。 */
export function needsBranchChoice(nodeId: SugorokuNodeId, branch: SugorokuBranch | undefined, walls: QuestWalls, bossDefeated: boolean): boolean {
  return nodeId === SUGOROKU_FORK_NODE && !branch && (walls.wall3 || bossDefeated);
}

export interface SugorokuMoveResult {
  from: SugorokuNodeId;
  stepsRolled: number;
  /** from の つぎに とおった マスから 着地した マスまで。 */
  path: SugorokuNodeId[];
  /** サイコロの 歩数で 止まった マス（もどる マスなら もどる まえ）。 */
  landed: SugorokuNodeId;
  /** さいごに コマが 立つ マス（もどる マスなら 1マス まえ）。 */
  final: SugorokuNodeId;
  stoppedByWall: WallTile | null;
  stepsUnused: number;
  bouncedBack: boolean;
}

/**
 * サイコロの出目ぶん 1マスずつ すすむ。
 * - おおモヤ①(n5)・おおモヤ②(n10)・ぬし(n14) は 強制ストップ（出目が 余っても そこで 止まる）。
 * - 🌀 1マスもどる に 着地した ときは 1マス まえに もどる（戻り先マスの イベントは 再発動しない）。
 */
export function advanceSugoroku(
  fromId: SugorokuNodeId,
  steps: number,
  branch: SugorokuBranch | undefined,
  walls: QuestWalls,
  bossDefeated: boolean,
): SugorokuMoveResult {
  const roll = Math.max(0, Math.floor(Number.isFinite(steps) ? steps : 0));
  const blockedHere = isBlockedAtWall(fromId, walls, bossDefeated);
  if (blockedHere !== null || roll === 0) {
    return { from: fromId, stepsRolled: roll, path: [], landed: fromId, final: fromId, stoppedByWall: blockedHere, stepsUnused: roll, bouncedBack: false };
  }
  let cur = fromId;
  const path: SugorokuNodeId[] = [];
  let stoppedByWall: WallTile | null = null;
  for (let i = 0; i < roll; i++) {
    const node = SUGOROKU_MAP[cur];
    const nextId = node.nextByBranch ? (branch ? node.nextByBranch[branch] : null) : node.next;
    if (!nextId) break;
    cur = nextId;
    path.push(cur);
    const wall = isBlockedAtWall(cur, walls, bossDefeated);
    if (wall !== null) {
      stoppedByWall = wall;
      break;
    }
  }
  const landed = cur;
  const landedNode = SUGOROKU_MAP[landed];
  if (path.length > 0 && landedNode.kind === 'back' && landedNode.prev) {
    return {
      from: fromId,
      stepsRolled: roll,
      path,
      landed,
      final: landedNode.prev,
      stoppedByWall,
      stepsUnused: roll - path.length,
      bouncedBack: true,
    };
  }
  return {
    from: fromId,
    stepsRolled: roll,
    path,
    landed,
    final: landed,
    stoppedByWall,
    stepsUnused: roll - path.length,
    bouncedBack: false,
  };
}

/** なかまマス / レアなかまマス で この島から 1体 えらぶ（未所持を 2ばい 出やすく）。 */
export function pickSugorokuAlly(wildIds: readonly string[], rare: boolean, collection: Collection, rng: Rng): string {
  if (wildIds.length === 0) throw new Error('pickSugorokuAlly: empty wildIds');
  const rarePool = rare ? wildIds.filter((id) => rarityOf(id) >= 2) : [];
  const pool = rarePool.length > 0 ? rarePool : wildIds;
  const weights = pool.map((id) => {
    const r = rarityOf(id);
    const base = rare ? (r >= 3 ? 1 : 3) : r >= 3 ? 1 : r === 2 ? 3 : 6;
    const unowned = (collection[id]?.count ?? 0) === 0 ? 2 : 1;
    return base * unowned;
  });
  return weightedPick(rng, pool, weights);
}

export type SugorokuNodeState = 'done' | 'now' | 'ahead' | 'offBranch';

export function sugorokuNodeState(
  node: SugorokuNode,
  currentId: SugorokuNodeId,
  branch: SugorokuBranch | undefined,
  _walls: QuestWalls,
  bossDefeated: boolean,
  bossIsOpen: boolean,
): SugorokuNodeState {
  if (node.branch && branch && node.branch !== branch) return 'offBranch';
  if (node.id === SUGOROKU_GOAL) {
    if (bossDefeated) return 'done';
    return currentId === SUGOROKU_GOAL && bossIsOpen ? 'now' : 'ahead';
  }
  const curStep = SUGOROKU_MAP[currentId].step;
  if (node.id === currentId) return 'now';
  if (node.step < curStep) return 'done';
  return 'ahead';
}

export function stepsToGoal(nodeId: SugorokuNodeId): number {
  return Math.max(0, SUGOROKU_GOAL_STEP - SUGOROKU_MAP[nodeId].step);
}

/** いまの すごろくの位置に おうじた ぼうけんバトル（12問）の てきの つよさ（1〜5）。 */
export function adventureTierForNode(nodeId: SugorokuNodeId): number {
  const step = SUGOROKU_MAP[nodeId].step;
  if (step <= 2) return 1;
  if (step <= 4) return 2;
  if (step <= 7) return 3;
  if (step <= 9) return 4;
  return 5;
}
