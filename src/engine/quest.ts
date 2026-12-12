/**
 * ぼうけんマップ（すごろく）の 純粋なロジック（Vitest でテスト）。
 *
 * しま 1つに マスが 8こ ならぶ:
 *
 *   とびいし → ① → ② → ③モヤ → ④ → ⑤ → ⑥モヤ → ぬし
 *
 * - コマ（あいぼう）は「おぼえ度」で すすむ。出題・おぼえ度の 判定には いっさい さわらない（見せかただけ）。
 *   おぼえ度の 合計（9問 × 0〜2 ＝ 0〜18）が 3 ふえるごとに 1マス。18（ほうせき 9こ）で ぬしの 前。
 * - どの マスを タップしても、はじまるのは いつもの ぼうけん（12問）。マスで 問題は かわらない。
 * - いちど すすんだ マスからは もどらない（まちがえて ほうせきが うすく なっても、コマは そのまま）。
 */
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

/** おぼえ度の 合計（0〜18）。 */
export function masteryPoints(mastery: MasteryMap): number {
  return MULTIPLIERS.reduce((n, b) => n + Math.min(MAX_MASTERY, mastery[b]?.level ?? 0), 0);
}

/**
 * クリアした ぼうけんマスの かず（0〜6）。
 * ぬしバトルが ひらいていれば 6。best は これまでに すすんだ いちばん 先（もどらない ように）。
 */
export function questCleared(mastery: MasteryMap, bossUnlocked: boolean, best = 0): number {
  if (bossUnlocked) return QUEST_STEPS;
  const points = masteryPoints(mastery);
  // 6マスめ（ぬしの 前）は ほうせきが 9こ そろった時 だけ
  const fromPoints = points >= MAX_POINTS ? QUEST_STEPS : Math.min(QUEST_STEPS - 1, Math.floor(points / POINTS_PER_STEP));
  const kept = Math.max(0, Math.min(QUEST_STEPS - 1, Math.floor(best)));
  return Math.max(fromPoints, kept);
}

/** コマが 立つ マス（いま ちょうせんする マス）。ぜんぶ クリアしたら ぬし。 */
export function questPosition(cleared: number): number {
  return Math.min(BOSS_TILE, Math.max(0, cleared) + 1);
}

/** マップの マス 8こ（とびいし・ぼうけん 6・ぬし）と、それぞれの ようす。 */
export function questTiles(cleared: number, bossDefeated: boolean): QuestTile[] {
  const at = questPosition(cleared);
  const tiles: QuestTile[] = [{ index: 0, kind: 'stones', state: 'done' }];
  for (let i = 1; i <= QUEST_STEPS; i++) {
    tiles.push({ index: i, kind: tileKind(i), state: i <= cleared ? 'done' : i === at ? 'now' : 'ahead' });
  }
  tiles.push({ index: BOSS_TILE, kind: 'boss', state: bossDefeated ? 'done' : at === BOSS_TILE ? 'now' : 'ahead' });
  return tiles;
}
