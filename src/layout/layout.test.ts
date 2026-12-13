import { describe, expect, it } from 'vitest';
import { battleLayout, blockGap, damagePopCenter, fitHintBlock, orbsWidth, PORTRAIT_COMBO_H, type Rect } from './battleLayout';
import { computeStage, isPortrait, PORTRAIT_MAX_H, PORTRAIT_MIN_H, PORTRAIT_W, STAGE_H, STAGE_W, tallness } from './stage';

describe('ステージの大きさ', () => {
  it('大きく はずむ 3けたの ダメージを 左右の はしで きらない', () => {
    expect(damagePopCenter(920, 1024)).toBe(844);
    expect(damagePopCenter(35, 540)).toBe(180);
    expect(damagePopCenter(496, 1024)).toBe(496);
  });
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
  it('よこむきは あいぼうのわざを モンスターの上に おく', () => {
    const wild = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    expect(wild.partnerSize).toBe(180);
    expect(wild.partnerBox).toEqual({ left: 100, top: 286 });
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
        expect(block).toBeGreaterThanOrEqual(12);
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

  it('よこむき: なかまを足しても てきと なかまは 固定の場所にいる', () => {
    const wild = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    expect(wild.partnerBox).toEqual({ left: 100, top: 286 });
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
          // 足もと: ゲージとその下の余白を確保する
          expect(a.bottom + L.allySkillGaugeDrop + 4).toBe(partner.bottom);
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

  it('たてむき: なかまを足しても、わざの下に 式とブロック図を ならべる', () => {
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 50) {
      const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, false, 3);
      const p = L.portrait!;
      // 式は あいぼうのわざの すぐ下
      expect(p.questionTop).toBe(L.partnerSkills.top + L.partnerSkills.height + 8);
      expect(p.hintTop).toBe(p.questionTop + p.questionHeight + 21);
    }
  });
});

describe('九九RPGの部品（げんきゲージ・モヤモヤだま・ひっさつボタン）は どれとも 重ならない', () => {
  interface R {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }
  const sq = (box: { left: number; top: number }, w: number, h = w): R => ({ left: box.left, top: box.top, right: box.left + w, bottom: box.top + h });
  const of = (r: { left: number; top: number; width: number; height: number }): R => ({ left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height });
  const overlaps = (a: R, b: R) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  /** ひっさつボタン: まわりの光（6px）と、下に はみ出す「おして！」の ふだ（10px）も ふくめる。 */
  const specialRect = (L: ReturnType<typeof battleLayout>): R => {
    const r = of(L.special);
    return { left: r.left - 6, top: r.top - 6, right: r.right + 6, bottom: r.bottom + 10 };
  };
  /** コンボの ふだ（「12コンボ！」まで）。すこし かたむくので 上に 10px ひろく見る。 */
  const comboRect = (L: ReturnType<typeof battleLayout>, w: number, h: number): R => ({ left: L.combo.left, top: L.combo.top - 10, right: L.combo.left + w, bottom: L.combo.top + h });
  const parts = (L: ReturnType<typeof battleLayout>, comboW: number, comboH: number) => ({
    teamHp: of(L.teamHp),
    enemyRow: of(L.enemyRow),
    combo: comboRect(L, comboW, comboH),
    special: specialRect(L),
    specialGauge: of(L.specialGauge),
    partnerSkills: of(L.partnerSkills),
  });

  // よこむき（1024×768）の 固定パーツ（styles.css と同じ数字・かげも ふくむ）
  const L_HUD: R = { left: 0, top: 0, right: 1024, bottom: 68 };
  const L_NAME_LEFT: R = { left: 36, top: 84, right: 300, bottom: 128 };
  const L_NAME_RIGHT: R = { left: 720, top: 84, right: 988, bottom: 135 };
  const L_QUESTION: R = { left: 322, top: 76, right: 702, bottom: 193 };
  /** ブロック図カード: まん中 512。「おしい！」の あとは 数字と ひとことで 広くなる（〜300） */
  const L_HINT: R = { left: 512 - 150, top: 198, right: 512 + 150, bottom: 198 + 9 * 20 + 8 * blockGap(20) + 86 };
  const L_HINT_BUTTON: R = { left: 417, top: 504, right: 607, bottom: 576 };
  const L_ANSWER: R = { left: 0, top: 596, right: 1024, bottom: 736 };

  it('iPad よこむき（1024×768）: やせい・ぬし どちらも、式・ヒント・ヒントボタン・選択肢・かけモン・なまえ・HUD と 重ならない', () => {
    for (const [isBoss, count, attackEvery] of [[false, 3, 3], [true, 4, 2]] as const) {
      const L = battleLayout({ w: 1024, h: 768, portrait: false }, isBoss, count);
      const partner = sq(L.partnerBox, L.partnerSize);
      const enemy = sq(L.enemyBox, L.enemySize);
      const allies = L.allyBoxes.map((b) => sq(b, L.allySize));
      const fixed = [L_HUD, L_NAME_LEFT, L_NAME_RIGHT, L_QUESTION, L_HINT, L_HINT_BUTTON, L_ANSWER, partner, enemy, ...allies];
      const P = parts(L, 190, 50);
      const names = Object.keys(P) as (keyof typeof P)[];
      for (const n of names) {
        const r = P[n];
        expect(r.left, n).toBeGreaterThanOrEqual(0);
        expect(r.right, n).toBeLessThanOrEqual(1024);
        for (const other of fixed) expect(overlaps(r, other), `${n} boss=${isBoss} x ${JSON.stringify(other)}`).toBe(false);
        for (const m of names) if (m !== n) expect(overlaps(r, P[m]), `${n} x ${m}`).toBe(false);
      }
      // げんきゲージは あいぼうの なまえの下、てきの ぎょうは てきの なまえの下・てきより 上
      expect(P.teamHp.top).toBeGreaterThanOrEqual(L_NAME_LEFT.bottom);
      expect(P.teamHp.bottom).toBeLessThanOrEqual(partner.top);
      expect(P.enemyRow.top).toBeGreaterThanOrEqual(L_NAME_RIGHT.bottom);
      expect(P.enemyRow.bottom).toBeLessThanOrEqual(enemy.top);
      // モヤモヤだま（よこく）を ならべても、モヤゲージに 数字が 入る はばが のこる
      expect(L.enemyRow.width - orbsWidth(attackEvery, L.orbSize, L.orbGap)).toBeGreaterThanOrEqual(150);
      expect(L.orbSize).toBeGreaterThanOrEqual(24);
      // ひっさつボタンは 子どもの指で おせる大きさ（80px 以上）・選択肢の すぐ上
      expect(L.special.width).toBeGreaterThanOrEqual(80);
      expect(L.special.height).toBe(L.special.width);
      expect(P.special.bottom).toBeLessThanOrEqual(L_ANSWER.top);
      expect(P.special.top).toBeGreaterThanOrEqual(enemy.bottom);
    }
  });

  it('よこむき: 部品と かけモンを 決めた場所に おく', () => {
    const wild = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    expect(wild.partnerBox).toEqual({ left: 100, top: 286 });
    expect(wild.enemyBox).toEqual({ left: 714, top: 236 });
    expect(wild.allyBoxes[0]).toEqual({ left: 83, top: 480 });
    expect(wild.teamHp).toEqual({ left: 36, top: 134, width: 250, height: 30 });
    expect(wild.enemyRow).toEqual({ left: 720, top: 136, width: 268, height: 30 });
    expect(wild.special).toEqual({ left: 838, top: 488, width: 96, height: 96 });
  });

  it('スマホ たてむき（390×844 ＝ 高さ1169）と 高さ 900〜1200 の ぜんぶで、式・ヒント・ヒントボタン・選択肢・かけモン・なまえ・HUD と 重ならない', () => {
    const heights = [1169];
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 5) heights.push(h);
    for (const h of heights) {
      for (const [isBoss, count, attackEvery] of [[false, 3, 3], [true, 4, 2]] as const) {
        const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, isBoss, count);
        const p = L.portrait!;
        const tag = `h=${h} boss=${isBoss}`;
        const partner = sq(L.partnerBox, L.partnerSize);
        const enemy = sq(L.enemyBox, L.enemySize);
        const allies = L.allyBoxes.map((b) => sq(b, L.allySize));
        const answerTop = h - 26 - p.answerHeight;
        const hud: R = { left: 0, top: 0, right: PORTRAIT_W, bottom: 64 };
        // なまえの ふだ: 66〜100（かげ 4px）。左は あいぼう、右は てき
        const nameLeft: R = { left: 14, top: 66, right: 230, bottom: 104 };
        const nameRight: R = { left: 276, top: 66, right: 526, bottom: 104 };
        const question: R = { left: 40, top: p.questionTop, right: 500, bottom: p.questionTop + p.questionHeight + 9 };
        // ブロック図カード: まん中 270。「おしい！」の あとの 広い時で はば 300 まで・高さは 選択肢の 12px 上まで
        const hint: R = { left: 270 - 150, top: p.hintTop, right: 270 + 150, bottom: answerTop - 12 };
        // ヒントボタン: 選択肢の 86px 上・はば 190
        const hintButton: R = { left: 175, top: answerTop - 86, right: 365, bottom: answerTop - 14 };
        const answer: R = { left: 0, top: answerTop, right: PORTRAIT_W, bottom: h - 26 };
        const fixed = [hud, nameLeft, nameRight, question, hint, hintButton, answer, partner, enemy, ...allies];
        const P = parts(L, 150, PORTRAIT_COMBO_H);
        const names = Object.keys(P) as (keyof typeof P)[];
        for (const n of names) {
          const r = P[n];
          expect(r.left, `${n} ${tag}`).toBeGreaterThanOrEqual(0);
          expect(r.right, `${n} ${tag}`).toBeLessThanOrEqual(PORTRAIT_W);
          expect(r.bottom, `${n} ${tag}`).toBeLessThanOrEqual(h);
          for (const other of fixed) expect(overlaps(r, other), `${n} ${tag} x ${JSON.stringify(other)}`).toBe(false);
          for (const m of names) if (m !== n) expect(overlaps(r, P[m]), `${n} x ${m} ${tag}`).toBe(false);
        }
        // ゲージは なまえの すぐ下・かけモンより 上（ぬしの モヤゲージが ぬしに かぶらない）
        expect(P.teamHp.top).toBeGreaterThanOrEqual(nameLeft.bottom);
        expect(P.enemyRow.top).toBeGreaterThanOrEqual(nameRight.bottom);
        expect(P.enemyRow.bottom, tag).toBeLessThanOrEqual(enemy.top);
        expect(P.teamHp.bottom, tag).toBeLessThanOrEqual(partner.top);
        expect(L.enemyRow.width - orbsWidth(attackEvery, L.orbSize, L.orbGap)).toBeGreaterThanOrEqual(150);
        expect(L.orbSize).toBeGreaterThanOrEqual(20);
        // ひっさつボタン: おせる大きさ・式より下・選択肢の すぐ上（親指が とどく 右下）
        expect(L.special.width).toBeGreaterThanOrEqual(80);
        expect(P.specialGauge.top, tag).toBeGreaterThanOrEqual(question.bottom);
        expect(P.special.bottom, tag).toBeLessThanOrEqual(answerTop);
        expect(P.special.left, tag).toBeGreaterThanOrEqual(hint.right);
        expect(P.specialGauge.bottom).toBeLessThanOrEqual(L.special.top);
      }
    }
  });

  it('たてむき: かけモン・あいぼうのわざ・式を じゅんに おく', () => {
    const L = battleLayout({ w: PORTRAIT_W, h: 1169, portrait: true }, false, 3);
    expect(L.enemyBox.top).toBe(150);
    expect(L.portrait!.questionTop).toBe(L.partnerSkills.top + L.partnerSkills.height + 8);
    const boss = battleLayout({ w: PORTRAIT_W, h: 1169, portrait: true }, true, 4);
    expect(boss.enemyBox.top).toBe(132);
    expect(boss.choiceGrid).toBe(true);
  });
});

describe('バッグ（ぼうけんで なかまに なった子が とびこむ）は どれとも 重ならない', () => {
  interface R {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }
  const of = (r: { left: number; top: number; width: number; height: number }): R => ({ left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height });
  const sq = (b: { left: number; top: number }, size: number): R => ({ left: b.left, top: b.top, right: b.left + size, bottom: b.top + size });
  const overlaps = (a: R, b: R) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  /** かずの ふだ（右上に はみ出す）も ふくめた バッグ。 */
  const withBadge = (r: R): R => ({ left: r.left, top: r.top - 8, right: r.right + 10, bottom: r.bottom });

  it('iPad よこむき（1024×768）: HUD の中の あき（もんだいの まる と メダルの あいだ）に 入る', () => {
    const L = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    const bag = withBadge(of(L.bag));
    // HUD（高さ 68）の中: ひとやすみ 20〜72 / もんだいの まる 12こ 258〜686 / メダル 872〜1004（styles.css と同じ数字）
    const pause: R = { left: 20, top: 8, right: 72, bottom: 60 };
    const pips: R = { left: 258, top: 8, right: 686, bottom: 60 };
    const medal: R = { left: 872, top: 8, right: 1004, bottom: 65 };
    expect(bag.top).toBeGreaterThanOrEqual(0);
    expect(bag.bottom).toBeLessThanOrEqual(68);
    for (const other of [pause, pips, medal]) expect(overlaps(bag, other)).toBe(false);
    // なまえ・ゲージ・かけモン・式とは 高さが ちがう
    const below = [of(L.teamHp), of(L.enemyRow), sq(L.partnerBox, L.partnerSize), sq(L.enemyBox, L.enemySize), ...L.allyBoxes.map((b) => sq(b, L.allySize))];
    for (const other of below) expect(overlaps(bag, other)).toBe(false);
    expect(overlaps(bag, { left: 322, top: 76, right: 702, bottom: 193 })).toBe(false);
    expect(overlaps(bag, { left: 720, top: 84, right: 988, bottom: 135 })).toBe(false);
    // 子どもが 見て わかる 大きさ
    expect(L.bag.width).toBeGreaterThanOrEqual(44);
  });

  it('スマホ たてむき（高さ 900〜1200）: げんきゲージと てきの ぎょうの あいだ。なまえ・コンボ・かけモン・式と 重ならない', () => {
    const heights = [1169];
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 5) heights.push(h);
    for (const h of heights) {
      const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, false, 3);
      const p = L.portrait!;
      const tag = `h=${h}`;
      const bag = withBadge(of(L.bag));
      const fixed: R[] = [
        { left: 0, top: 0, right: PORTRAIT_W, bottom: 64 },
        // なまえの ふだ（66〜104）: あいぼうは 5もじまで（〜216）。てきは 右よせ（276〜）
        { left: 14, top: 66, right: 216, bottom: 104 },
        { left: 276, top: 66, right: 526, bottom: 104 },
        of(L.teamHp),
        of(L.enemyRow),
        { left: L.combo.left, top: L.combo.top, right: L.combo.left + 150, bottom: L.combo.top + PORTRAIT_COMBO_H },
        sq(L.partnerBox, L.partnerSize),
        sq(L.enemyBox, L.enemySize),
        ...L.allyBoxes.map((b) => sq(b, L.allySize)),
        { left: 40, top: p.questionTop, right: 500, bottom: p.questionTop + p.questionHeight + 9 },
        of(L.special),
        of(L.specialGauge),
      ];
      expect(bag.left, tag).toBeGreaterThanOrEqual(0);
      expect(bag.right, tag).toBeLessThanOrEqual(PORTRAIT_W);
      for (const other of fixed) expect(overlaps(bag, other), `${tag} x ${JSON.stringify(other)}`).toBe(false);
      expect(L.bag.width).toBeGreaterThanOrEqual(40);
      // げんきゲージ（右はし 214）と てきの ぎょう（左はし 276）の あいだ
      expect(bag.left, tag).toBeGreaterThanOrEqual(L.teamHp.left + L.teamHp.width);
      expect(bag.right, tag).toBeLessThanOrEqual(L.enemyRow.left);
    }
  });

  it('バッグと かけモン・ゲージ・ひっさつを 決めた場所に おく', () => {
    const wild = battleLayout({ w: 1024, h: 768, portrait: false }, false, 3);
    expect(wild.partnerBox).toEqual({ left: 100, top: 286 });
    expect(wild.enemyBox).toEqual({ left: 714, top: 236 });
    expect(wild.allyBoxes).toEqual([{ left: 83, top: 480 }, { left: 207, top: 480 }]);
    expect(wild.teamHp).toEqual({ left: 36, top: 134, width: 250, height: 30 });
    expect(wild.enemyRow).toEqual({ left: 720, top: 136, width: 268, height: 30 });
    expect(wild.special).toEqual({ left: 838, top: 488, width: 96, height: 96 });
    const tall = battleLayout({ w: PORTRAIT_W, h: 1169, portrait: true }, false, 3);
    expect(tall.teamHp).toEqual({ left: 14, top: 106, width: 200, height: 24 });
    expect(tall.enemyRow).toEqual({ left: 276, top: 106, width: 250, height: 24 });
  });
});

describe('複数敵（2〜3体）でも 式・ヒント・選択肢・なかまと 重ならない', () => {
  interface R {
    left: number;
    top: number;
    right: number;
    bottom: number;
  }
  const of = (r: { left: number; top: number; width: number; height: number }): R => ({ left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height });
  const sq = (b: { left: number; top: number }, size: number): R => ({ left: b.left, top: b.top, right: b.left + size, bottom: b.top + size });
  const overlaps = (a: R, b: R) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  it('iPad よこむき（1024×768）: 2体・3体 どのてき・ミニゲージも 式・ヒント・選択肢・ひっさつと 重ならない', () => {
    const fixedParts: R[] = [
      { left: 322, top: 76, right: 702, bottom: 184 }, // 式
      { left: 417, top: 198, right: 607, bottom: 198 + 9 * 20 + 8 * blockGap(20) + 86 }, // ヒント
      { left: 0, top: 596, right: 1024, bottom: 736 }, // 選択肢
    ];
    for (const enemyCount of [2, 3] as const) {
      for (const [isBoss, choices] of [[false, 3], [true, 4]] as const) {
        const L = battleLayout({ w: 1024, h: 768, portrait: false }, isBoss, choices, enemyCount);
        expect(L.enemySlots).toHaveLength(enemyCount);
        const partner = sq(L.partnerBox, L.partnerSize);
        const ui = [...fixedParts, partner, of(L.teamHp), of(L.enemyRow), of(L.special), of(L.specialGauge), ...L.allyBoxes.map((b) => sq(b, L.allySize))];
        for (let i = 0; i < L.enemySlots.length; i++) {
          const slot = L.enemySlots[i];
          const body = of(slot.bounds);
          const bar = of(slot.bar);
          for (const rect of [body, bar]) {
            expect(rect.left).toBeGreaterThanOrEqual(0);
            expect(rect.right).toBeLessThanOrEqual(1024);
            expect(rect.top).toBeGreaterThanOrEqual(0);
            expect(rect.bottom).toBeLessThanOrEqual(768);
            for (const other of ui) {
              expect(overlaps(rect, other), `count=${enemyCount} boss=${isBoss} i=${i}`).toBe(false);
            }
          }
          expect(overlaps(sq(slot.box, slot.size), bar), `self bar overlap i=${i}`).toBe(false);
          for (let j = i + 1; j < L.enemySlots.length; j++) {
            const otherSlot = L.enemySlots[j];
            expect(overlaps(body, of(otherSlot.bounds)), `slot overlap ${i}-${j}`).toBe(false);
            expect(overlaps(body, of(otherSlot.bar)), `slot bar overlap ${i}-${j}`).toBe(false);
            expect(overlaps(bar, of(otherSlot.bounds)), `bar slot overlap ${i}-${j}`).toBe(false);
            expect(overlaps(bar, of(otherSlot.bar)), `bar overlap ${i}-${j}`).toBe(false);
          }
        }
      }
    }
  });

  it('スマホ たてむき（390×844 H=1169 および H=900〜1200）: 2体・3体で 重なり・はみ出しゼロ', () => {
    const heights = [1169];
    for (let h = PORTRAIT_MIN_H; h <= PORTRAIT_MAX_H; h += 25) heights.push(h);
    for (const h of heights) {
      for (const enemyCount of [2, 3] as const) {
        for (const [isBoss, choices] of [[false, 3], [true, 4]] as const) {
          const L = battleLayout({ w: PORTRAIT_W, h, portrait: true }, isBoss, choices, enemyCount);
          const p = L.portrait!;
          const tag = `h=${h} count=${enemyCount} boss=${isBoss}`;
          expect(L.enemySlots).toHaveLength(enemyCount);
          const partner = sq(L.partnerBox, L.partnerSize);
          const allies = L.allyBoxes.map((b) => sq(b, L.allySize));
          const ui: R[] = [
            { left: 0, top: 0, right: PORTRAIT_W, bottom: 64 },
            of(L.teamHp),
            of(L.enemyRow),
            { left: L.combo.left, top: L.combo.top, right: L.combo.left + 150, bottom: L.combo.top + PORTRAIT_COMBO_H },
            partner,
            ...allies,
            { left: 0, top: p.questionTop, right: PORTRAIT_W, bottom: p.questionTop + p.questionHeight },
            of(L.special),
            of(L.specialGauge),
          ];
          expect(overlaps(allies[0], allies[1]), tag).toBe(false);
          for (const a of allies) {
            expect(overlaps(a, partner), tag).toBe(false);
            expect(a.bottom, tag).toBeLessThanOrEqual(p.questionTop);
          }
          for (let i = 0; i < L.enemySlots.length; i++) {
            const slot = L.enemySlots[i];
            const body = of(slot.bounds);
            const bar = of(slot.bar);
            for (const rect of [body, bar]) {
              expect(rect.left, tag).toBeGreaterThanOrEqual(0);
              expect(rect.right, tag).toBeLessThanOrEqual(PORTRAIT_W);
              expect(rect.bottom, tag).toBeLessThanOrEqual(p.questionTop);
              for (const other of ui) {
                expect(overlaps(rect, other), `${tag} i=${i} vs ${JSON.stringify(other)}`).toBe(false);
              }
            }
            expect(overlaps(sq(slot.box, slot.size), bar), `${tag} self bar ${i}`).toBe(false);
            for (let j = i + 1; j < L.enemySlots.length; j++) {
              const otherSlot = L.enemySlots[j];
              expect(overlaps(body, of(otherSlot.bounds)), `${tag} slot ${i}-${j}`).toBe(false);
              expect(overlaps(body, of(otherSlot.bar)), `${tag} body-bar ${i}-${j}`).toBe(false);
              expect(overlaps(bar, of(otherSlot.bounds)), `${tag} bar-body ${i}-${j}`).toBe(false);
              expect(overlaps(bar, of(otherSlot.bar)), `${tag} bar-bar ${i}-${j}`).toBe(false);
            }
          }
        }
      }
    }
  });
});

it('なかまのゲージ・バッジは、あいぼうのゲージ・技ボタン・式パネルと重ならない', () => {
  const stages = [
    computeStage(1024, 768),
    computeStage(390, 844),
    computeStage(375, 667),
    ...Array.from({ length: 301 }, (_, i) => ({ w: PORTRAIT_W, h: 900 + i, portrait: true })),
  ];
  const overlaps = (a: Rect, b: Rect) => a.left < b.left + b.width && b.left < a.left + a.width
    && a.top < b.top + b.height && b.top < a.top + a.height;
  for (const stage of stages) {
    for (const enemyCount of [1, 2, 3]) {
      for (const [isBoss, choices] of [[false, 3], [true, 4]] as const) {
        const L = battleLayout(stage, isBoss, choices, enemyCount);
        const question = L.portrait
          ? { left: 40, width: 460, top: L.portrait.questionTop, height: L.portrait.questionHeight + 9 }
          : { left: 322, width: 380, top: 76, height: 117 };
        for (const ally of L.allyBoxes) {
          const center = ally.left + L.allySize / 2;
          const gauge = { left: center - 35, width: 70, top: ally.top + L.allySize + L.allySkillGaugeDrop - 14, height: 14 };
          const badge = { left: center - 50, width: 100, top: ally.top + L.allySkillBadgeTop - 3, height: 29 };
          for (const control of [L.teamHp, L.partnerSkills, L.special, L.specialGauge, question]) {
            for (const mark of [gauge, badge]) {
              expect(overlaps(mark, control), `stage=${stage.h}, enemies=${enemyCount}, boss=${isBoss}`).toBe(false);
            }
          }
        }
      }
    }
  }
});
