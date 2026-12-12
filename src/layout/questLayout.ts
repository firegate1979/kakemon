/**
 * ぼうけんマップ（本格すごろく 18マス・わかれみち分岐）の 配置ロジック（純粋なロジック。Vitest でテスト）。
 *
 * - よこむき（iPad 1024×768）: 左から 右へ S字に 蛇行する 横スクロール盤面（2490×570）。
 * - たてむき（スマホ 540×900〜1200）: 下から 上へ 登っていく 縦スクロール盤面（540×2220）。
 *
 * 座標は 盤面（boardW × boardH）の中の「足もと（まるい 台の まんなか）」。
 * 下の アクションドック と 上の バーは viewport の 外に 置くので、マスと 重ならない。
 */
import { SUGOROKU_GOAL, type SugorokuBranch, type SugorokuNodeId } from '../engine/quest';
import { clamp, tallness } from './stage';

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
  scrollAxis: 'x' | 'y';
  boardW: number;
  boardH: number;
  /** スクロール表示する まどの 位置・大きさ（ステージ座標） */
  viewport: QuestBox;
  /** 下の サイコロ／ぼうけん ドックの 位置・大きさ（ステージ座標） */
  dock: QuestBox;
  /** 18ノードの 足もと座標（盤面内ローカル座標） */
  nodes: Readonly<Record<SugorokuNodeId, QuestPoint>>;
  /** わかれみち標識（盤面内ローカル座標） */
  routeSigns: Readonly<Record<SugorokuBranch, QuestBox>>;
  /** まるい 台の 大きさ（よこ × たて） */
  tileW: number;
  tileH: number;
  /** ぬしの 台と 絵の 大きさ */
  bossTileW: number;
  bossSize: number;
  /** コマ（あいぼう）の 大きさ */
  pieceSize: number;
  /** マスの 上に のる 絵の 大きさ */
  propSize: number;
}

/** 上の バー（しまの 名前・ホームへ・メダル）の 高さ。 */
export const QUEST_HEAD_H = 80;
export const QUEST_HEAD_H_PORTRAIT = 76;
/** 盤面の 上下に あける ふきだし用スペース（盤面内ローカル座標）。 */
export const BOARD_TOP_PAD = 40;
/** 台の あつみ と、台の 下に はみ出す ふだ（ばんごう・名前）の ぶん。 */
export const TILE_DEPTH = 12;
export const BADGE_DROP = 12;

const LANDSCAPE_NODES: Readonly<Record<SugorokuNodeId, QuestPoint>> = {
  n0: { x: 105, y: 395 },
  n1: { x: 255, y: 250 },
  n2: { x: 405, y: 410 },
  n3: { x: 555, y: 240 },
  n4: { x: 705, y: 405 },
  n5: { x: 865, y: 305 },
  n6a: { x: 1040, y: 160 },
  n7a: { x: 1215, y: 145 },
  n8a: { x: 1390, y: 170 },
  n6b: { x: 1040, y: 465 },
  n7b: { x: 1215, y: 480 },
  n8b: { x: 1390, y: 455 },
  n9: { x: 1560, y: 305 },
  n10: { x: 1720, y: 210 },
  n11: { x: 1875, y: 400 },
  n12: { x: 2025, y: 225 },
  n13: { x: 2175, y: 415 },
  n14: { x: 2365, y: 290 },
};

const LANDSCAPE: QuestLayout = {
  scrollAxis: 'x',
  boardW: 2490,
  boardH: 570,
  viewport: { x: 0, y: QUEST_HEAD_H, w: 1024, h: 570 },
  dock: { x: 16, y: 654, w: 992, h: 102 },
  nodes: LANDSCAPE_NODES,
  routeSigns: {
    safe: { x: 1090, y: 240, w: 250, h: 42 },
    bold: { x: 1090, y: 298, w: 250, h: 42 },
  },
  tileW: 114,
  tileH: 48,
  bossTileW: 200,
  bossSize: 156,
  pieceSize: 96,
  propSize: 60,
};

const PORTRAIT_NODES: Readonly<Record<SugorokuNodeId, QuestPoint>> = {
  n0: { x: 110, y: 2110 },
  n1: { x: 275, y: 2020 },
  n2: { x: 435, y: 1930 },
  n3: { x: 270, y: 1810 },
  n4: { x: 105, y: 1700 },
  n5: { x: 270, y: 1555 },
  n6a: { x: 102, y: 1375 },
  n7a: { x: 96, y: 1210 },
  n8a: { x: 104, y: 1045 },
  n6b: { x: 438, y: 1375 },
  n7b: { x: 444, y: 1210 },
  n8b: { x: 436, y: 1045 },
  n9: { x: 270, y: 895 },
  n10: { x: 110, y: 770 },
  n11: { x: 275, y: 650 },
  n12: { x: 430, y: 535 },
  n13: { x: 220, y: 415 },
  n14: { x: 335, y: 225 },
};

export function questLayout(stage: { h: number; portrait: boolean }): QuestLayout {
  if (!stage.portrait) return LANDSCAPE;
  const k = tallness(stage.h);
  const dockH = 122;
  const dockMargin = 12;
  const viewH = Math.max(480, stage.h - QUEST_HEAD_H_PORTRAIT - dockH - dockMargin);
  return {
    scrollAxis: 'y',
    boardW: 540,
    boardH: 2220,
    viewport: { x: 0, y: QUEST_HEAD_H_PORTRAIT, w: 540, h: viewH },
    dock: { x: 14, y: stage.h - dockH - dockMargin, w: 512, h: dockH },
    nodes: PORTRAIT_NODES,
    routeSigns: {
      safe: { x: 170, y: 1155, w: 200, h: 48 },
      bold: { x: 170, y: 1219, w: 200, h: 48 },
    },
    tileW: 108,
    tileH: 44,
    bossTileW: 186,
    bossSize: Math.round(136 + 20 * k),
    pieceSize: Math.round(86 + 10 * k),
    propSize: 56,
  };
}

/** マスの タップできる はんい（台 ＋ 上に のる 絵）。tall: コマが 立っている マスは コマの 高さまで。 */
export function tileBox(layout: QuestLayout, id: SugorokuNodeId, tall = false): QuestBox {
  const p = layout.nodes[id];
  const below = layout.tileH / 2 + TILE_DEPTH + BADGE_DROP;
  if (id === SUGOROKU_GOAL) {
    const w = Math.max(layout.bossTileW, layout.bossSize);
    return { x: p.x - w / 2, y: p.y - layout.bossSize, w, h: layout.bossSize + below };
  }
  const up = tall ? Math.max(layout.propSize, layout.pieceSize) : layout.propSize;
  return { x: p.x - layout.tileW / 2, y: p.y - up, w: layout.tileW, h: up + below };
}

/** コマの 足もと。ぬしの マスでは ぬしの 左前に ならぶ。 */
export function piecePoint(layout: QuestLayout, id: SugorokuNodeId): QuestPoint {
  const p = layout.nodes[id];
  if (id !== SUGOROKU_GOAL) return { x: p.x, y: p.y + 4 };
  return { x: p.x - layout.bossSize / 2 - layout.pieceSize / 2 + 22, y: p.y + 14 };
}

/** コマが 立つ はんい（その マスの 足もとから 上）。 */
export function pieceBox(layout: QuestLayout, id: SugorokuNodeId): QuestBox {
  const p = piecePoint(layout, id);
  return { x: p.x - layout.pieceSize / 2, y: p.y - layout.pieceSize, w: layout.pieceSize, h: layout.pieceSize };
}

/** いまの マスに 画面を 合わせる スクロール位置（すすむ 先が 見やすい 位置）。 */
export function focusScrollOffset(layout: QuestLayout, id: SugorokuNodeId): { left: number; top: number } {
  const p = layout.nodes[id];
  const maxX = Math.max(0, layout.boardW - layout.viewport.w);
  const maxY = Math.max(0, layout.boardH - layout.viewport.h);
  if (layout.scrollAxis === 'x') {
    const left = Math.round(clamp(p.x - layout.viewport.w * 0.4, 0, maxX));
    return { left, top: 0 };
  }
  const top = Math.round(clamp(p.y - layout.viewport.h * 0.58, 0, maxY));
  return { left: 0, top };
}

/** マスと マスを つなぐ 道（SVG の path。まんなかを すこし ふくらませた カーブ）。 */
export function roadPath(a: QuestPoint, b: QuestPoint, bend = 0.16): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sign = dx >= 0 ? 1 : -1;
  const cx = Math.round(mx + dy * bend * sign);
  const cy = Math.round(my - Math.abs(dx) * bend);
  return `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`;
}
