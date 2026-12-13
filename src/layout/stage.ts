/**
 * ステージの大きさを決める純粋なロジック（Vitest でテスト）。
 * - よこむき（iPad など）: 1024×768 の固定ステージ
 * - たてむき（スマホ など）: 幅540 × 高さ900〜1200 のステージ（画面の縦横比に合わせて高さだけ変わる）
 * どちらも画面に合わせて拡大縮小するだけなので、スクロールは起きない。
 */
export const STAGE_W = 1024;
export const STAGE_H = 768;
export const PORTRAIT_W = 540;
export const PORTRAIT_MIN_H = 900;
export const PORTRAIT_MAX_H = 1200;
/** 高さ ÷ 幅 がこれより大きいとき、たてむきレイアウトにする。 */
export const PORTRAIT_RATIO = 1.15;

/** ノッチやホームバーをよけるための余白（CSS の safe-area-inset）。 */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface StageFit {
  /** ステージの設計サイズ */
  w: number;
  h: number;
  portrait: boolean;
  /** 画面に合わせる倍率 */
  scale: number;
  /** 画面中央からのずれ（safe-area ぶん） */
  offsetX: number;
  offsetY: number;
}

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function isPortrait(viewW: number, viewH: number): boolean {
  return viewH > viewW * PORTRAIT_RATIO;
}

export function computeStage(viewW: number, viewH: number, insets: Insets = NO_INSETS, topBar = 0): StageFit {
  if (!isPortrait(viewW, viewH)) {
    // よこむきは これまでどおり（safe-area は見ない）
    const reserved = topBar ? topBar + insets.top : 0;
    return { w: STAGE_W, h: STAGE_H, portrait: false, scale: Math.min(viewW / STAGE_W, Math.max(1, viewH - reserved) / STAGE_H), offsetX: 0, offsetY: reserved / 2 };
  }
  const availW = Math.max(1, viewW - insets.left - insets.right);
  const availH = Math.max(1, viewH - insets.top - insets.bottom - topBar);
  const h = clamp(Math.round((PORTRAIT_W * availH) / availW), PORTRAIT_MIN_H, PORTRAIT_MAX_H);
  return {
    w: PORTRAIT_W,
    h,
    portrait: true,
    scale: Math.min(availW / PORTRAIT_W, availH / h),
    offsetX: (insets.left - insets.right) / 2,
    offsetY: (insets.top + topBar - insets.bottom) / 2,
  };
}

/** たてむきステージの「のっぽ度」0〜1（高さ900で0、1160以上で1）。余った高さの配分に使う。 */
export function tallness(stageH: number): number {
  return clamp((stageH - PORTRAIT_MIN_H) / 260, 0, 1);
}
