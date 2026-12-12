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
import type { EnemyTier } from './session';
import { MAX_MASTERY, MULTIPLIERS, type MasteryMap } from './types';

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
  { level: 1, hpMul: 1, attackMul: 1, defeatBonus: 1, big: false },
  { level: 2, hpMul: 1.25, attackMul: 1.25, defeatBonus: 1, big: false },
  { level: 3, hpMul: 1.75, attackMul: 1.5, defeatBonus: 2, big: true },
  { level: 4, hpMul: 2, attackMul: 1.5, defeatBonus: 2, big: false },
  { level: 5, hpMul: 2.25, attackMul: 1.75, defeatBonus: 2, big: false },
  { level: 6, hpMul: 3, attackMul: 2, defeatBonus: 3, big: true },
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
