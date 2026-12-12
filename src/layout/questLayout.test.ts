import { describe, expect, it } from 'vitest';
import { SUGOROKU_BOARD, SUGOROKU_EDGES, SUGOROKU_GOAL, SUGOROKU_START } from '../engine/quest';
import {
  BOARD_TOP_PAD,
  focusScrollOffset,
  pieceBox,
  QUEST_HEAD_H,
  QUEST_HEAD_H_PORTRAIT,
  questLayout,
  roadPath,
  tileBox,
  type QuestBox,
} from './questLayout';
import { PORTRAIT_MAX_H, PORTRAIT_MIN_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage';

const overlap = (a: QuestBox, b: QuestBox, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const inside = (b: QuestBox, w: number, h: number, top = 0) => b.x >= 0 && b.x + b.w <= w && b.y >= top && b.y + b.h <= h;

/** しらべる ステージ: iPad よこむき と、たてむきの 高さ 900〜1200（スマホ 390×844 は 1169）。 */
const STAGES: { name: string; w: number; h: number; portrait: boolean; head: number }[] = [
  { name: 'iPad よこむき 1024×768', w: STAGE_W, h: STAGE_H, portrait: false, head: QUEST_HEAD_H },
  ...[PORTRAIT_MIN_H, 960, 1030, 1100, 1169, PORTRAIT_MAX_H].map((h) => ({ name: `たてむき 540×${h}`, w: PORTRAIT_W, h, portrait: true, head: QUEST_HEAD_H_PORTRAIT })),
];

describe('本格すごろくマップの 配置（18マス・スクロール・重なりなし）', () => {
  for (const s of STAGES) {
    const layout = questLayout(s);
    const ids = SUGOROKU_BOARD.map((n) => n.id);
    const boxes = ids.map((id) => ({ id, box: tileBox(layout, id) }));

    it(`${s.name}: 全18マスが 盤面の 中（上の 余白の 下）に 入る`, () => {
      expect(Object.keys(layout.nodes)).toHaveLength(18);
      for (const { id, box } of boxes) {
        expect(inside(box, layout.boardW, layout.boardH, BOARD_TOP_PAD), id).toBe(true);
      }
    });

    it(`${s.name}: マスどうしは 重ならない（まちがえて となりを タップしない）`, () => {
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(overlap(boxes[i].box, boxes[j].box, 4), `${boxes[i].id} と ${boxes[j].id}`).toBe(false);
        }
      }
    });

    it(`${s.name}: コマが どの マスに 立っても 盤面の 中・ほかの マスと 重ならない`, () => {
      for (const id of ids) {
        const p = pieceBox(layout, id);
        expect(inside(p, layout.boardW, layout.boardH, 0), `コマ ${id}`).toBe(true);
        const tall = tileBox(layout, id, true);
        for (const other of boxes) {
          if (other.id !== id) expect(overlap(tall, other.box, 2), `コマ ${id} と ${other.id}`).toBe(false);
        }
      }
    });

    it(`${s.name}: わかれみち標識と 盤面ビューポート・下ドックは 重ならない`, () => {
      expect(inside(layout.viewport, s.w, s.h, s.head)).toBe(true);
      expect(inside(layout.dock, s.w, s.h, s.head)).toBe(true);
      expect(overlap(layout.viewport, layout.dock)).toBe(false);

      const safeSign = layout.routeSigns.safe;
      const boldSign = layout.routeSigns.bold;
      expect(inside(safeSign, layout.boardW, layout.boardH, BOARD_TOP_PAD)).toBe(true);
      expect(inside(boldSign, layout.boardW, layout.boardH, BOARD_TOP_PAD)).toBe(true);
      expect(overlap(safeSign, boldSign, 4)).toBe(false);
      for (const id of ids) {
        const tall = tileBox(layout, id, true);
        expect(overlap(safeSign, tall, 2), `safe標識 と ${id}`).toBe(false);
        expect(overlap(boldSign, tall, 2), `bold標識 と ${id}`).toBe(false);
        expect(overlap(safeSign, pieceBox(layout, id), 2), `safe標識 と コマ${id}`).toBe(false);
        expect(overlap(boldSign, pieceBox(layout, id), 2), `bold標識 と コマ${id}`).toBe(false);
      }
    });

    it(`${s.name}: ゴールは いちばん 奥・7歳の ゆびで おせる 大きさ・スクロール範囲内`, () => {
      if (layout.scrollAxis === 'x') {
        const goalX = layout.nodes[SUGOROKU_GOAL].x;
        for (const id of ids) if (id !== SUGOROKU_GOAL) expect(layout.nodes[id].x).toBeLessThan(goalX);
      } else {
        const goalY = layout.nodes[SUGOROKU_GOAL].y;
        for (const id of ids) if (id !== SUGOROKU_GOAL) expect(layout.nodes[id].y).toBeGreaterThan(goalY);
      }
      for (const { id, box } of boxes) {
        expect(box.w, id).toBeGreaterThanOrEqual(100);
        expect(box.h, id).toBeGreaterThanOrEqual(88);
      }
      const maxX = Math.max(0, layout.boardW - layout.viewport.w);
      const maxY = Math.max(0, layout.boardH - layout.viewport.h);
      for (const id of ids) {
        const sc = focusScrollOffset(layout, id);
        expect(sc.left).toBeGreaterThanOrEqual(0);
        expect(sc.left).toBeLessThanOrEqual(maxX);
        expect(sc.top).toBeGreaterThanOrEqual(0);
        expect(sc.top).toBeLessThanOrEqual(maxY);
      }
      expect(focusScrollOffset(layout, SUGOROKU_GOAL)).not.toEqual(focusScrollOffset(layout, SUGOROKU_START));
    });
  }

  it('道は すべての エッジで マスから マスへ つながる（SVG の path）', () => {
    const layout = questLayout({ h: 768, portrait: false });
    for (const edge of SUGOROKU_EDGES) {
      const a = layout.nodes[edge.from];
      const b = layout.nodes[edge.to];
      const d = roadPath(a, b);
      expect(d.startsWith(`M${a.x} ${a.y} Q`)).toBe(true);
      expect(d.endsWith(` ${b.x} ${b.y}`)).toBe(true);
    }
  });
});
