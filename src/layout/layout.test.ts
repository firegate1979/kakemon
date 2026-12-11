import { describe, expect, it } from 'vitest';
import { battleLayout, blockGap, fitHintBlock } from './battleLayout';
import { computeStage, isPortrait, PORTRAIT_MAX_H, PORTRAIT_MIN_H, PORTRAIT_W, STAGE_H, STAGE_W, tallness } from './stage';

describe('ステージの大きさ', () => {
  it('iPad よこむき（1024×768）は これまでどおり 等倍の固定ステージ', () => {
    expect(computeStage(1024, 768)).toEqual({ w: STAGE_W, h: STAGE_H, portrait: false, scale: 1, offsetX: 0, offsetY: 0 });
  });

  it('よこむきは safe-area を見ない（見た目を変えない）', () => {
    const fit = computeStage(1180, 820, { top: 24, right: 0, bottom: 20, left: 0 });
    expect(fit.portrait).toBe(false);
    expect(fit.scale).toBeCloseTo(Math.min(1180 / 1024, 820 / 768));
    expect(fit.offsetY).toBe(0);
  });

  it('スマホ たてむき（390×844）は 幅いっぱいの たてステージ', () => {
    const fit = computeStage(390, 844);
    expect(fit.portrait).toBe(true);
    expect(fit.w).toBe(PORTRAIT_W);
    expect(fit.h).toBe(1169);
    expect(fit.scale).toBeCloseTo(390 / 540);
    // はみ出さない（スクロールなし）
    expect(fit.w * fit.scale).toBeLessThanOrEqual(390 + 0.01);
    expect(fit.h * fit.scale).toBeLessThanOrEqual(844 + 0.01);
  });

  it('どんな たて画面でも ステージは画面からはみ出さず、高さは 900〜1200', () => {
    for (const [w, h] of [[320, 568], [375, 548], [375, 667], [390, 664], [360, 800], [412, 915], [430, 932], [768, 1024], [600, 1400]]) {
      const fit = computeStage(w, h);
      expect(fit.portrait).toBe(true);
      expect(fit.h).toBeGreaterThanOrEqual(PORTRAIT_MIN_H);
      expect(fit.h).toBeLessThanOrEqual(PORTRAIT_MAX_H);
      expect(fit.w * fit.scale).toBeLessThanOrEqual(w + 0.01);
      expect(fit.h * fit.scale).toBeLessThanOrEqual(h + 0.01);
    }
  });

  it('たてむきは ノッチ・ホームバー（safe-area）をよける', () => {
    const insets = { top: 47, right: 0, bottom: 34, left: 0 };
    const fit = computeStage(390, 844, insets);
    expect(fit.h * fit.scale).toBeLessThanOrEqual(844 - 47 - 34 + 0.01);
    expect(fit.offsetY).toBeCloseTo((47 - 34) / 2);
  });

  it('ほぼ正方形や よこ長は よこむきレイアウト', () => {
    expect(isPortrait(800, 800)).toBe(false);
    expect(isPortrait(844, 390)).toBe(false);
    expect(isPortrait(768, 1024)).toBe(true);
  });

  it('のっぽ度は 0〜1', () => {
    expect(tallness(900)).toBe(0);
    expect(tallness(1200)).toBe(1);
    expect(tallness(1030)).toBeCloseTo(0.5);
  });
});

describe('バトルの配置', () => {
  it('よこむきは これまでの固定値そのまま', () => {
    const wild = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    expect(wild.partnerSize).toBe(230);
    expect(wild.partnerBox).toEqual({ left: 80, top: 236 });
    expect(wild.enemySize).toBe(230);
    expect(wild.enemyBox).toEqual({ left: 714, top: 236 });
    expect([wild.rushX, wild.rushY, wild.missRushX, wild.dodgeX, wild.dodgeY, wild.knockX, wild.enterX, wild.leaveX]).toEqual([380, 0, 300, 64, -22, 46, 380, 420]);
    expect(wild.medalTarget).toEqual([938, 36]);
    expect(wild.hintBlock(7)).toBe(22);
    expect(wild.hintBlock(8)).toBe(20);
    expect(wild.choiceGrid).toBe(false);
    expect(wild.portrait).toBeNull();

    const boss = battleLayout({ w: 1024, h: 768, portrait: false }, true, 4);
    expect(boss.enemySize).toBe(310);
    expect(boss.enemyBox).toEqual({ left: 676, top: 168 });
    expect(boss.rushX).toBe(340);
  });

  it('たてむきは どの高さでも、上から モンスター → 式 → ブロック図 → 選択肢 が重ならずに入る', () => {
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 10) {
      for (const [isBoss, count] of [[false, 3], [true, 4]] as const) {
        const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, isBoss, count);
        const p = L.portrait!;
        // モンスターは 画面の中・HUD と なまえ（〜150）の下
        expect(L.partnerBox.left).toBeGreaterThanOrEqual(0);
        expect(L.enemyBox.left + L.enemySize).toBeLessThanOrEqual(PORTRAIT_W);
        expect(L.enemyBox.top).toBeGreaterThanOrEqual(130);
        // あいぼうと てきは 重ならない（突進のきょりが ある）
        expect(L.enemyBox.left).toBeGreaterThan(L.partnerBox.left + L.partnerSize);
        expect(L.rushX).toBeGreaterThanOrEqual(40);
        // 式は モンスターの下
        expect(p.questionTop).toBeGreaterThanOrEqual(Math.max(L.partnerBox.top + L.partnerSize, L.enemyBox.top + L.enemySize));
        // ブロック図（9れつ）は 式と選択肢の間に入る
        const answerTop = h - 26 - p.answerHeight;
        const block = L.hintBlock(9);
        const cardHeight = 9 * block + 8 * blockGap(block) + 86;
        expect(p.hintTop).toBeGreaterThan(p.questionTop + p.questionHeight);
        expect(p.hintTop + cardHeight).toBeLessThanOrEqual(answerTop - 12);
        // 見やすい大きさ・押しやすい大きさ
        expect(block).toBeGreaterThanOrEqual(16);
        expect(p.choiceHeight).toBeGreaterThanOrEqual(100);
        expect(p.questionHeight).toBeGreaterThanOrEqual(100);
      }
    }
  });

  it('たてむきの4択は、高さに余裕があれば 2×2、なければ 1れつ', () => {
    expect(battleLayout({ w: PORTRAIT_W, h: 920, portrait: true }, true, 4).choiceGrid).toBe(false);
    expect(battleLayout({ w: PORTRAIT_W, h: 1040, portrait: true }, true, 4).choiceGrid).toBe(false);
    expect(battleLayout({ w: PORTRAIT_W, h: 1169, portrait: true }, true, 4).choiceGrid).toBe(true);
    expect(battleLayout({ w: PORTRAIT_W, h: 1169, portrait: true }, false, 3).choiceGrid).toBe(false);
  });

  it('fitHintBlock は 高さに入る いちばん大きいブロックを返す', () => {
    expect(fitHintBlock(1000)).toBe(30);
    expect(fitHintBlock(50)).toBe(10);
    const s = fitHintBlock(300);
    expect(9 * s + 8 * blockGap(s) + 86).toBeLessThanOrEqual(300);
    expect(9 * (s + 1) + 8 * blockGap(s + 1) + 86).toBeGreaterThan(300);
  });
});

describe('なかま2体の配置（式・ヒント・選択肢の位置は 変えない）', () => {
  interface Rect {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }
  const rect = (box: { left: number; top: number }, w: number, h = w): Rect => ({ left: box.left, top: box.top, right: box.left + w, bottom: box.top + h });
  const overlaps = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const cheerRect = (c: { left: number; bottom: number; maxWidth: number; maxHeight: number }): Rect => ({
    left: c.left,
    top: c.bottom - c.maxHeight,
    right: c.left + c.maxWidth,
    bottom: c.bottom,
  });

  // よこむき（1024×768）の 固定パーツ（styles.css と同じ数字）
  const L_QUESTION: Rect = { left: 322, top: 76, right: 702, bottom: 184 };
  /** ブロック図カード: まん中 512・はば 190、いちばん高い時（9れつ）で 198〜488 */
  const L_HINT: Rect = { left: 417, top: 198, right: 607, bottom: 198 + 9 * 20 + 8 * blockGap(20) + 86 };
  const L_ANSWER: Rect = { left: 0, top: 596, right: 1024, bottom: 736 };

  it('よこむき: あいぼうの足もとに 2体。あいぼう・てき・式・ヒント・選択肢の どれとも 重ならない', () => {
    for (const [isBoss, count] of [[false, 3], [true, 4]] as const) {
      const L = battleLayout({ w: 1024, h: 768, portrait: false }, isBoss, count);
      const partner = rect(L.partnerBox, L.partnerSize);
      const enemy = rect(L.enemyBox, L.enemySize);
      const allies = L.allyBoxes.map((b) => rect(b, L.allySize));
      expect(allies).toHaveLength(2);
      expect(L.allySize).toBeGreaterThanOrEqual(80);
      expect(overlaps(allies[0], allies[1])).toBe(false);
      for (const a of allies) {
        for (const other of [partner, enemy, L_QUESTION, L_HINT, L_ANSWER]) expect(overlaps(a, other)).toBe(false);
        // あいぼうの すぐ下（足もと）・画面の中
        expect(a.top).toBeGreaterThanOrEqual(partner.bottom);
        expect(a.left).toBeGreaterThanOrEqual(0);
        expect(a.right).toBeLessThanOrEqual(1024);
        expect(a.bottom).toBeLessThanOrEqual(L_ANSWER.top);
        // あいぼうの よこ幅の あたりに ならぶ（てきの がわへ 出ない）
        expect(a.right).toBeLessThanOrEqual(L_HINT.left);
      }
      // ふきだしも 式・ヒント・選択肢・てきに かからない
      const cheer = cheerRect(L.cheer);
      for (const other of [enemy, L_QUESTION, L_HINT, L_ANSWER]) expect(overlaps(cheer, other)).toBe(false);
      expect(cheer.left).toBeGreaterThanOrEqual(0);
      expect(cheer.bottom).toBeLessThanOrEqual(allies[0].top);
    }
  });

  it('よこむき: なかまを足しても これまでの配置は 1px も 変わらない', () => {
    const wild = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    expect(wild.partnerBox).toEqual({ left: 80, top: 236 });
    expect(wild.enemyBox).toEqual({ left: 714, top: 236 });
    expect(wild.allySize).toBe(100);
    expect(wild.allyBoxes).toEqual([
      { left: 83, top: 480 },
      { left: 207, top: 480 },
    ]);
  });

  it('たてむき: どの高さでも、なかま2体は あいぼうの右の足もと。あいぼう・てき・式と 重ならない', () => {
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 5) {
      for (const [isBoss, count] of [[false, 3], [true, 4]] as const) {
        const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, isBoss, count);
        const p = L.portrait!;
        const partner = rect(L.partnerBox, L.partnerSize);
        const enemy = rect(L.enemyBox, L.enemySize);
        const question: Rect = { left: 0, top: p.questionTop, right: PORTRAIT_W, bottom: p.questionTop + p.questionHeight };
        const allies = L.allyBoxes.map((b) => rect(b, L.allySize));
        // 見える大きさ
        expect(L.allySize).toBeGreaterThanOrEqual(40);
        expect(L.allySize).toBeLessThan(L.partnerSize);
        expect(overlaps(allies[0], allies[1])).toBe(false);
        for (const a of allies) {
          for (const other of [partner, enemy, question]) expect(overlaps(a, other), `h=${h} boss=${isBoss}`).toBe(false);
          // 足もと: あいぼうと 同じ地面に 立つ
          expect(a.bottom).toBe(partner.bottom);
          expect(a.left).toBeGreaterThanOrEqual(partner.right);
          expect(a.right).toBeLessThanOrEqual(PORTRAIT_W);
          // HUD・なまえ（〜130）の下
          expect(a.top).toBeGreaterThanOrEqual(130);
        }
        // 式から下（ブロック図・選択肢）には いっさい 入らない
        expect(Math.max(...allies.map((a) => a.bottom))).toBeLessThanOrEqual(p.questionTop);

        // ふきだし: なかまの上。てき・式に かからず、画面の中
        const cheer = cheerRect(L.cheer);
        expect(overlaps(cheer, enemy), `cheer h=${h} boss=${isBoss}`).toBe(false);
        expect(overlaps(cheer, question)).toBe(false);
        expect(cheer.bottom).toBeLessThanOrEqual(allies[0].top);
        expect(cheer.right).toBeLessThanOrEqual(PORTRAIT_W);
        expect(cheer.left).toBeGreaterThanOrEqual(0);
        expect(L.cheer.maxWidth).toBeGreaterThanOrEqual(120);
      }
    }
  });

  it('たてむき: なかまを足しても、式・ブロック図・選択肢の位置は なかまなしの時と同じ式で決まる', () => {
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 50) {
      const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, false, 3);
      const p = L.portrait!;
      // 式は あいぼうの足もとの すぐ下（なかまの大きさに よらない）
      expect(p.questionTop).toBe(L.partnerBox.top + L.partnerSize + 18);
      expect(p.hintTop).toBe(p.questionTop + p.questionHeight + 21);
    }
  });
});
