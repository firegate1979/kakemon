import { describe, expect, it } from 'vitest';
import { BOSS_TILE } from '../engine/quest';
import { pieceBox, QUEST_HEAD_H, QUEST_HEAD_H_PORTRAIT, questLayout, roadPath, tileBox, type QuestBox } from './questLayout';
import { PORTRAIT_MAX_H, PORTRAIT_MIN_H, PORTRAIT_W, STAGE_H, STAGE_W } from './stage';

const overlap = (a: QuestBox, b: QuestBox, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const inside = (b: QuestBox, w: number, h: number, top: number) => b.x >= 0 && b.x + b.w <= w && b.y >= top && b.y + b.h <= h;

/** しらべる ステージ: iPad よこむき と、たてむきの 高さ 900〜1200（スマホ 390×844 は 1169）。 */
const STAGES: { name: string; w: number; h: number; portrait: boolean; head: number }[] = [
  { name: 'iPad よこむき 1024×768', w: STAGE_W, h: STAGE_H, portrait: false, head: QUEST_HEAD_H },
  ...[PORTRAIT_MIN_H, 960, 1030, 1100, 1169, PORTRAIT_MAX_H].map((h) => ({ name: `たてむき 540×${h}`, w: PORTRAIT_W, h, portrait: true, head: QUEST_HEAD_H_PORTRAIT })),
];

describe('ぼうけんマップの 配置（スクロールなし・重なりなし）', () => {
  for (const s of STAGES) {
    const layout = questLayout(s);
    const boxes = layout.tiles.map((_, i) => tileBox(layout, i));

    it(`${s.name}: マスは 8こ。ぜんぶ 画面の 中（上の バーの 下）に 入る`, () => {
      expect(layout.tiles).toHaveLength(BOSS_TILE + 1);
      for (const b of boxes) expect(inside(b, s.w, s.h, s.head)).toBe(true);
    });

    it(`${s.name}: マスどうしは 重ならない（まちがえて となりを タップしない）`, () => {
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          expect(overlap(boxes[i], boxes[j], 4), `マス ${i} と ${j}`).toBe(false);
        }
      }
    });

    it(`${s.name}: コマが どの マスに 立っても 画面の 中。「タップ！」の ふきだしも 上の バーに かからない`, () => {
      for (let i = 1; i <= BOSS_TILE; i++) {
        const p = pieceBox(layout, i);
        expect(inside(p, s.w, s.h, s.head + 36), `マス ${i}`).toBe(true);
        // コマが 立つ マスの タップはんい（コマの 高さまで）も、ほかの マスと 重ならない
        const tall = tileBox(layout, i, true);
        for (let j = 0; j < boxes.length; j++) {
          if (j !== i) expect(overlap(tall, boxes[j], 2), `コマの マス ${i} と ${j}`).toBe(false);
        }
      }
    });

    it(`${s.name}: ほうせきの カード・下の ひとこと は、マス・コマ と 重ならない`, () => {
      expect(inside(layout.info, s.w, s.h, s.head)).toBe(true);
      expect(inside(layout.hint, s.w, s.h, s.head)).toBe(true);
      expect(overlap(layout.info, layout.hint)).toBe(false);
      for (let i = 0; i < boxes.length; i++) {
        expect(overlap(layout.info, boxes[i]), `カード と マス ${i}`).toBe(false);
        expect(overlap(layout.hint, boxes[i]), `ひとこと と マス ${i}`).toBe(false);
      }
      for (let i = 1; i <= BOSS_TILE; i++) {
        expect(overlap(layout.info, pieceBox(layout, i)), `カード と コマ ${i}`).toBe(false);
        expect(overlap(layout.hint, pieceBox(layout, i)), `ひとこと と コマ ${i}`).toBe(false);
      }
    });

    it(`${s.name}: ぬしは いちばん おく（上）。7歳の ゆびで おせる 大きさ`, () => {
      const bossY = layout.tiles[BOSS_TILE].y;
      for (let i = 0; i < BOSS_TILE; i++) expect(layout.tiles[i].y).toBeGreaterThan(bossY);
      for (const b of boxes) {
        expect(b.w).toBeGreaterThanOrEqual(100);
        expect(b.h).toBeGreaterThanOrEqual(88);
      }
    });
  }

  it('よこむきは 固定の 配置（高さを かえても 同じ）', () => {
    expect(questLayout({ h: 768, portrait: false })).toBe(questLayout({ h: 700, portrait: false }));
  });

  it('たてむきは 高さに 合わせて だんの 間が ひろがる（ぬしの 位置は そのまま 上）', () => {
    const short = questLayout({ h: PORTRAIT_MIN_H, portrait: true });
    const tall = questLayout({ h: PORTRAIT_MAX_H, portrait: true });
    expect(tall.tiles[0].y - tall.tiles[BOSS_TILE].y).toBeGreaterThan(short.tiles[0].y - short.tiles[BOSS_TILE].y);
    expect(tall.hint.y).toBeGreaterThan(short.hint.y);
  });

  it('道は マスから マスへ つながる（SVG の path）', () => {
    const layout = questLayout({ h: 768, portrait: false });
    const d = roadPath(layout.tiles[0], layout.tiles[1]);
    expect(d.startsWith(`M${layout.tiles[0].x} ${layout.tiles[0].y} Q`)).toBe(true);
    expect(d.endsWith(` ${layout.tiles[1].x} ${layout.tiles[1].y}`)).toBe(true);
  });
});
