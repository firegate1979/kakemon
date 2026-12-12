/**
 * バトル画面の配置を決める純粋なロジック（Vitest でテスト）。
 * よこむきは これまでの固定値そのまま。たてむきは
 * 「上: ステータス・モンスター・モヤHP → 中: 式とブロック図 → 下: 大きな選択肢」に ならべる。
 */
import { clamp, PORTRAIT_W, tallness } from './stage';

export interface Box {
  left: number;
  top: number;
}

export interface Rect extends Box {
  width: number;
  height: number;
}

export interface BattleLayout {
  partnerSize: number;
  partnerBox: Box;
  enemySize: number;
  enemyBox: Box;
  /**
   * なかま2体の場所（あいぼうの足もとの あき領域）。
   * あいぼう・てき・式・ヒント・選択肢の 位置と大きさは 変えずに、あいている所へ置く。
   */
  allySize: number;
  allyBoxes: [Box, Box];
  /** なかまの ふきだし（おうえん・とくいわざ）。ここを下はしにして 上へ のびる */
  cheer: { left: number; bottom: number; maxWidth: number; maxHeight: number };
  /** みんなの げんき（HP）ゲージ。あいぼうの なまえの すぐ下 */
  teamHp: Rect;
  /** てきの 1ぎょう: モヤモヤだま（よこく）→ モヤ（HP）ゲージ。てきの なまえの すぐ下・かけモンより 上 */
  enemyRow: Rect;
  /** モヤモヤだま 1この 大きさと すきま */
  orbSize: number;
  orbGap: number;
  /** コンボの ふだ（げんきゲージの 下。せまい時は あいぼうの 右上） */
  combo: Box;
  /** ひっさつボタン（まるい）と ★5つの ゲージ。式・ヒント・選択肢・かけモンの どれとも 重ならない あき領域 */
  special: Rect;
  specialGauge: Rect;
  /** バッグ（ぼうけんで なかまに なった子が とびこむ）。HUD・なまえ・ゲージ・かけモンの どれとも 重ならない あき領域 */
  bag: Rect;
  /** 正解のとき あいぼうが突進する きょり */
  rushX: number;
  rushY: number;
  /** まちがいのとき（手前で止まる） */
  missRushX: number;
  missRushY: number;
  /** てきが「ひらり」と よける うごき */
  dodgeX: number;
  dodgeY: number;
  /** のけぞり・登場・退場の よこ移動 */
  knockX: number;
  enterX: number;
  leaveX: number;
  /** メダルが すいこまれる先（メダルカウンター） */
  medalTarget: [number, number];
  /** ヒントのブロック1この大きさ */
  hintBlock: (rows: number) => number;
  /** 擬音が大きくなりすぎて はみ出さないための上限 */
  wordScaleMax: number;
  /** たてむき: 4択を 2×2 に ならべる */
  choiceGrid: boolean;
  /** たてむき用の寸法（CSS変数として わたす）。よこむきは null */
  portrait: {
    questionTop: number;
    questionHeight: number;
    hintTop: number;
    answerHeight: number;
    choiceHeight: number;
  } | null;
}

const HUD_MEDAL_LANDSCAPE: [number, number] = [938, 36];
const HUD_MEDAL_PORTRAIT: [number, number] = [468, 34];

/** ブロック図カードの、ブロック以外の高さ（余白・ふち・ひとこと）。 */
const HINT_CHROME = 86;
const HINT_MAX_ROWS = 9;
/** 2×2 の選択肢にしてよい、ブロックの最小サイズ。 */
const GRID_MIN_BLOCK = 17;

/** たてむき: ゲージの ぎょう（なまえの下）。 */
const PORTRAIT_BAR_TOP = 106;
const PORTRAIT_BAR_H = 24;
/** たてむき: コンボの ふだの 高さ。 */
export const PORTRAIT_COMBO_H = 46;

/** モヤモヤだま n この はば。 */
export const orbsWidth = (n: number, size: number, gap: number) => (n <= 0 ? 0 : n * size + (n - 1) * gap);

/** ブロック図の すきま（BlockDiagram と同じ式）。 */
export const blockGap = (size: number) => Math.max(3, Math.round(size / 7));

/** 高さ zone に 9れつ入る、いちばん大きいブロック。 */
export function fitHintBlock(zone: number, min = 10, max = 30): number {
  for (let s = max; s > min; s--) {
    if (HINT_MAX_ROWS * s + (HINT_MAX_ROWS - 1) * blockGap(s) + HINT_CHROME <= zone) return s;
  }
  return min;
}

export function battleLayout(stage: { w: number; h: number; portrait: boolean }, isBoss: boolean, choiceCount: number): BattleLayout {
  if (!stage.portrait) {
    const enemySize = isBoss ? 310 : 230;
    return {
      partnerSize: 230,
      partnerBox: { left: 80, top: 236 },
      enemySize,
      enemyBox: isBoss ? { left: 676, top: 168 } : { left: 714, top: 236 },
      // あいぼう（下はし 466）と 選択肢（上はし 596）の間、ヒントボタン（左はし 417）より左
      allySize: 100,
      allyBoxes: [
        { left: 83, top: 480 },
        { left: 207, top: 480 },
      ],
      cheer: { left: 70, bottom: 476, maxWidth: 280, maxHeight: 48 },
      // なまえ（〜128）の下。式（左はし 322）より左、あいぼう（上はし 236）より上
      teamHp: { left: 36, top: 134, width: 250, height: 30 },
      // てきの なまえ（〜135）の下。ぬし（上はし 168）より上
      enemyRow: { left: 720, top: 136, width: 268, height: 30 },
      orbSize: 28,
      orbGap: 4,
      combo: { left: 36, top: 178 },
      // てき（下はし 466 / ぬし 478）と 選択肢（上はし 596）の間、ヒント（右はし 607）より右
      special: { left: 838, top: 488, width: 96, height: 96 },
      specialGauge: { left: 684, top: 519, width: 146, height: 34 },
      // HUD の もんだいの まる（右はし 〜686）と メダル（左はし 872〜）の あいだ
      bag: { left: 752, top: 8, width: 52, height: 52 },
      rushX: isBoss ? 340 : 380,
      rushY: 0,
      missRushX: 300,
      missRushY: 0,
      dodgeX: 64,
      dodgeY: -22,
      knockX: 46,
      enterX: 380,
      leaveX: 420,
      medalTarget: HUD_MEDAL_LANDSCAPE,
      hintBlock: (rows) => (rows >= 8 ? 20 : 22),
      wordScaleMax: 2,
      choiceGrid: false,
      portrait: null,
    };
  }

  const H = stage.h;
  const k = tallness(H);
  const partnerSize = Math.round(130 + 40 * k);
  const enemySize = Math.round((isBoss ? 190 : 150) + 50 * k);
  const partnerLeft = 18;
  const enemyBox: Box = { left: PORTRAIT_W - (isBoss ? 10 : 18) - enemySize, top: isBoss ? 132 : 150 };
  // のっぽな画面では、てきを右上・あいぼうを左下に ずらして ななめに向かい合わせる
  const drop = Math.round((isBoss ? 40 : 120) * k);
  const partnerBox: Box = { left: partnerLeft, top: enemyBox.top + enemySize - partnerSize + drop };
  const fightersBottom = partnerBox.top + partnerSize;

  // なかま: あいぼうの すぐ右の足もと（あいぼうと てきの間の あき）。式より上。
  // てきと高さが重なる時は、すきまに2体入る大きさまで小さくする。
  const gapLeft = partnerLeft + partnerSize;
  const gapWidth = enemyBox.left - gapLeft;
  const wantAlly = Math.round(62 + 14 * k);
  const overlapsEnemyRow = fightersBottom - wantAlly < enemyBox.top + enemySize + 4;
  const allySize = overlapsEnemyRow ? clamp(Math.floor((gapWidth - 12) / 2), 40, wantAlly) : wantAlly;
  const allyTop = fightersBottom - allySize;
  const allyBoxes: [Box, Box] = [
    { left: gapLeft + 4, top: allyTop },
    { left: gapLeft + 4 + allySize + 4, top: allyTop },
  ];
  // ふきだしは なかまの上。てきの下はしより上に出る時は、てきに かからない幅にする
  const cheerBottom = allyTop - 4;
  const cheerUnderEnemy = cheerBottom - 60 >= enemyBox.top + enemySize;
  const cheer = {
    left: gapLeft - 20,
    bottom: cheerBottom,
    maxWidth: cheerUnderEnemy ? 220 : Math.max(120, enemyBox.left - 6 - (gapLeft - 20)),
    maxHeight: 60,
  };

  const rushX = Math.max(40, enemyBox.left - 14 - (partnerLeft + partnerSize));
  const rushY = -Math.round(drop * 0.8);

  const questionTop = fightersBottom + 18;
  const questionHeight = Math.round(104 + 22 * k);

  // 式の下 〜 選択肢の上 が ブロック図の場所。
  // 4択は、ブロック図が小さくなりすぎない高さがあれば 2×2 の大きなボタン。なければ 1れつ。
  const hintTop = questionTop + questionHeight + 9 + 12;
  const plan = (grid: boolean) => {
    const choiceHeight = grid ? Math.round(100 + 12 * k) : Math.round(118 + 30 * k);
    const answerHeight = (grid ? choiceHeight * 2 + 18 : choiceHeight) + 12;
    const answerTop = H - 26 - answerHeight;
    return { choiceHeight, answerHeight, block: fitHintBlock(answerTop - 12 - hintTop) };
  };
  const gridPlan = choiceCount >= 4 ? plan(true) : null;
  const choiceGrid = gridPlan !== null && gridPlan.block >= GRID_MIN_BLOCK;
  const { choiceHeight, answerHeight, block } = choiceGrid ? gridPlan : plan(false);

  // げんきゲージと てきの ぎょうは、なまえ（66〜104）の下・かけモン（ぬしの 上はし 132）より 上
  const teamHp: Rect = { left: 14, top: PORTRAIT_BAR_TOP, width: 200, height: PORTRAIT_BAR_H };
  const enemyRow: Rect = { left: 276, top: PORTRAIT_BAR_TOP, width: 250, height: PORTRAIT_BAR_H };
  // コンボ: あいぼうの 上が あいていれば ゲージの下。せまい時（ひくい画面）は あいぼうの 右上の あき
  const comboTop = PORTRAIT_BAR_TOP + PORTRAIT_BAR_H + 14;
  const combo: Box = partnerBox.top >= comboTop + PORTRAIT_COMBO_H ? { left: 14, top: comboTop } : { left: gapLeft + 6, top: comboTop };
  // ひっさつ: ブロック図（まん中）の 右の あき。選択肢の すぐ上に ボタン、その上に ★ゲージ
  const answerTop = H - 26 - answerHeight;
  const specialSize = 92;
  const special: Rect = { left: PORTRAIT_W - 16 - specialSize, top: answerTop - 16 - specialSize, width: specialSize, height: specialSize };
  const specialGauge: Rect = { left: special.left - 10, top: special.top - 34, width: specialSize + 20, height: 26 };

  return {
    partnerSize,
    partnerBox,
    enemySize,
    enemyBox,
    allySize,
    allyBoxes,
    cheer,
    teamHp,
    enemyRow,
    orbSize: 22,
    orbGap: 4,
    combo,
    special,
    specialGauge,
    // げんきゲージ（右はし 214）と てきの ぎょう（左はし 276）の あいだ。なまえ（〜104）の 下の ぎょう
    bag: { left: 222, top: PORTRAIT_BAR_TOP - 6, width: 40, height: 36 },
    rushX,
    rushY,
    missRushX: Math.round(rushX * 0.75),
    missRushY: Math.round(rushY * 0.75),
    dodgeX: 22,
    dodgeY: -26,
    knockX: 26,
    enterX: 300,
    leaveX: 320,
    medalTarget: HUD_MEDAL_PORTRAIT,
    hintBlock: () => block,
    wordScaleMax: 1.2,
    choiceGrid,
    portrait: { questionTop, questionHeight, hintTop, answerHeight, choiceHeight },
  };
}
