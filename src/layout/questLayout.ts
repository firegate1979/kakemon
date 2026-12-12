/**
 * ぼうけんマップ（すごろく）の マスの ならび（純粋なロジック。Vitest でテスト）。
 *
 * - よこむき（1024×768）: 下の だんを 左から 右へ → 右で おりかえして → おくの（上の）ぬしへ。
 * - たてむき（540×高さ 900〜1200）: 下から 3だんの じぐざぐ → いちばん 上が ぬし。高さに 合わせて だんの 間が ひろがる。
 *
 * マスの 位置は「足もと（まるい 台の まんなか）」。コマや ぬしは その 上に 立つ。
 */
import { BOSS_TILE } from '../engine/quest';
import { tallness } from './stage';

export interface QuestPoint {
  x: number;
  y: number;
}

export interface QuestBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface QuestLayout {
  /** マス 8こ（0 とびいし / 1〜6 ぼうけん / 7 ぬし）の 足もと */
  tiles: QuestPoint[];
  /** まるい 台の 大きさ（よこ × たて） */
  tileW: number;
  tileH: number;
  /** ぬしの 台と 絵の 大きさ */
  bossTileW: number;
  bossSize: number;
  /** コマ（あいぼう）の 大きさ */
  pieceSize: number;
  /** マスの 上に のる 絵（とびいし・モヤ・はた）の 大きさ */
  propSize: number;
  /** 「ほうせき」の カード */
  info: QuestBox;
  /** 下の ひとこと（つぎに やること） */
  hint: QuestBox;
}

/** 上の バー（しまの 名前・ホームへ・メダル）の 高さ。 */
export const QUEST_HEAD_H = 80;
export const QUEST_HEAD_H_PORTRAIT = 76;
/** 台の あつみ と、台の 下に はみ出す ふだ（ばんごう）の ぶん。 */
export const TILE_DEPTH = 12;
export const BADGE_DROP = 12;

const LANDSCAPE: QuestLayout = {
  tiles: [
    { x: 112, y: 648 },
    { x: 272, y: 574 },
    { x: 434, y: 648 },
    { x: 598, y: 574 },
    { x: 762, y: 648 },
    { x: 916, y: 548 },
    { x: 784, y: 400 },
    { x: 596, y: 318 },
  ],
  tileW: 124,
  tileH: 52,
  bossTileW: 216,
  bossSize: 176,
  pieceSize: 104,
  propSize: 74,
  info: { x: 30, y: 98, w: 366, h: 148 },
  hint: { x: 162, y: 702, w: 700, h: 52 },
};

export function questLayout(stage: { h: number; portrait: boolean }): QuestLayout {
  if (!stage.portrait) return LANDSCAPE;
  const k = tallness(stage.h);
  const bossSize = Math.round(150 + 30 * k);
  const info: QuestBox = { x: 20, y: 84, w: 500, h: 74 };
  const hint: QuestBox = { x: 20, y: stage.h - 82, w: 500, h: 62 };
  // ぬしの 足もと（カードの 下に ぬしの 絵が 入る）から、いちばん 下の だんまでを 3つに 分ける
  const bossY = info.y + info.h + 14 + bossSize;
  const startY = hint.y - 58;
  const d = (startY - bossY) / 3;
  const row = (n: number, dy = 0) => Math.round(startY - d * n + dy);
  return {
    tiles: [
      { x: 84, y: row(0) },
      { x: 262, y: row(0, -22) },
      { x: 444, y: row(0) },
      { x: 452, y: row(1, 4) },
      { x: 276, y: row(1, -18) },
      { x: 96, y: row(1, 4) },
      { x: 108, y: row(2, 8) },
      { x: 356, y: bossY },
    ],
    tileW: 112,
    tileH: 46,
    bossTileW: 196,
    bossSize,
    pieceSize: Math.round(92 + 12 * k),
    propSize: 66,
    info,
    hint,
  };
}

/** マスの タップできる はんい（台 ＋ 上に のる 絵）。tall: コマが 立っている マスは コマの 高さまで。 */
export function tileBox(layout: QuestLayout, index: number, tall = false): QuestBox {
  const p = layout.tiles[index];
  const below = layout.tileH / 2 + TILE_DEPTH + BADGE_DROP;
  if (index === BOSS_TILE) {
    const w = Math.max(layout.bossTileW, layout.bossSize);
    return { x: p.x - w / 2, y: p.y - layout.bossSize, w, h: layout.bossSize + below };
  }
  const up = tall ? Math.max(layout.propSize, layout.pieceSize) : layout.propSize;
  return { x: p.x - layout.tileW / 2, y: p.y - up, w: layout.tileW, h: up + below };
}

/** コマが 立つ はんい（その マスの 足もとから 上）。 */
export function pieceBox(layout: QuestLayout, index: number): QuestBox {
  const p = piecePoint(layout, index);
  return { x: p.x - layout.pieceSize / 2, y: p.y - layout.pieceSize, w: layout.pieceSize, h: layout.pieceSize };
}

/** コマの 足もと。ぬしの マスでは ぬしの 左前に ならぶ。 */
export function piecePoint(layout: QuestLayout, index: number): QuestPoint {
  const p = layout.tiles[index];
  if (index !== BOSS_TILE) return { x: p.x, y: p.y + 4 };
  return { x: p.x - layout.bossSize / 2 - layout.pieceSize / 2 + 26, y: p.y + 18 };
}

/** マスと マスを つなぐ 道（SVG の path。まんなかを すこし ふくらませた カーブ）。 */
export function roadPath(a: QuestPoint, b: QuestPoint, bend = 0.16): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // 進む むきに 直角へ すこし ずらす（上に ふくらむ むき）
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sign = dx >= 0 ? 1 : -1;
  const cx = Math.round(mx + dy * bend * sign);
  const cy = Math.round(my - Math.abs(dx) * bend);
  return `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`;
}
