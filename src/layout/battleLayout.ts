/**
 * バトル画面の配置を決める純粋なロジック（Vitest でテスト）。
 * たてむきは ステータス・モンスター・あいぼうのわざ・式とブロック図・選択肢 のじゅん。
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

export interface EnemySlotLayout {
  box: Box;
  size: number;
  bar: Rect;
  target: Box;
  bounds: Rect;
}

export interface BattleLayout {
  partnerSize: number;
  partnerBox: Box;
  enemySize: number;
  enemyBox: Box;
  /** 敵 1〜3体の 配置（単体時は [leader]、複数時は [leader, minion1, minion2]）。 */
  enemySlots: EnemySlotLayout[];
  /**
   * なかま2体の場所（あいぼうの足もとの あき領域）。
   * あいぼう・てき・式・ヒント・選択肢の 位置と大きさは 変えずに、あいている所へ置く。
   */
  allySize: number;
  allyBoxes: [Box, Box];
  allySkillGaugeDrop: number;
  allySkillBadgeTop: number;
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
  partnerSkills: Rect;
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

/** ダメージの 3けたが 大きく はずんでも、画面の 外に でない 位置。 */
export const damagePopCenter = (x: number, stageWidth: number): number => clamp(x, 180, stageWidth - 180);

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

function makeSlot(box: Box, size: number, bar: Rect): EnemySlotLayout {
  const left = Math.min(box.left, bar.left);
  const top = box.top;
  const right = Math.max(box.left + size, bar.left + bar.width);
  const bottom = Math.max(box.top + size, bar.top + bar.height);
  return {
    box,
    size,
    bar,
    target: { left: Math.round(box.left + size / 2), top: box.top + 2 },
    bounds: { left, top, width: right - left, height: bottom - top },
  };
}

export function battleLayout(stage: { w: number; h: number; portrait: boolean }, isBoss: boolean, choiceCount: number, enemyCount = 1): BattleLayout {
  const count = Math.max(1, Math.min(3, Math.floor(enemyCount)));
  if (!stage.portrait) {
    const enemySize = isBoss ? 310 : 230;
    const enemyBox = isBoss ? { left: 676, top: 168 } : { left: 714, top: 236 };
    const enemyRow: Rect = { left: 720, top: 136, width: 268, height: 30 };
    const enemySlots: EnemySlotLayout[] =
      count === 1
        ? [
            {
              box: enemyBox,
              size: enemySize,
              bar: enemyRow,
              target: { left: enemyBox.left + enemySize / 2, top: enemyBox.top + 2 },
              bounds: { left: enemyBox.left, top: enemyBox.top, width: enemySize, height: enemySize },
            },
          ]
        : count === 2
          ? [
              makeSlot({ left: 816, top: 196 }, 184, { left: 816, top: 382, width: 184, height: 30 }),
              makeSlot({ left: 668, top: 300 }, 136, { left: 668, top: 438, width: 136, height: 28 }),
            ]
          : [
              makeSlot({ left: 826, top: 224 }, 176, { left: 826, top: 402, width: 176, height: 30 }),
              makeSlot({ left: 681, top: 196 }, 102, { left: 668, top: 300, width: 128, height: 26 }),
              makeSlot({ left: 681, top: 344 }, 102, { left: 668, top: 448, width: 128, height: 26 }),
            ];
    return {
      partnerSize: 180,
      partnerBox: { left: 100, top: 286 },
      enemySize: count === 1 ? enemySize : enemySlots[0].size,
      enemyBox: count === 1 ? enemyBox : enemySlots[0].box,
      enemySlots,
      // あいぼう（下はし 466）と 選択肢（上はし 596）の間、ヒントボタン（左はし 417）より左
      allySize: 100,
      allyBoxes: [
        { left: 83, top: 480 },
        { left: 207, top: 480 },
      ],
      allySkillGaugeDrop: 9,
      allySkillBadgeTop: -15,
      cheer: { left: 70, bottom: 476, maxWidth: 280, maxHeight: 48 },
      // なまえ（〜128）の下。式（左はし 322）より左、あいぼう（上はし 236）より上
      teamHp: { left: 36, top: 134, width: 250, height: 30 },
      // てきの なまえ（〜135）の下。ぬし（上はし 168）より上
      enemyRow,
      orbSize: 28,
      orbGap: 4,
      combo: { left: 36, top: 234 },
      partnerSkills: { left: 36, top: 170, width: 280, height: 54 },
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
  const baseEnemySize = Math.round((isBoss ? 190 : 150) + 50 * k);
  const baseEnemyTop = isBoss ? 132 : 150;
  const drop = Math.round((isBoss ? 28 : 102) * k);
  const basePartnerSize = Math.round(130 + 40 * k);
  const partnerLeft = count === 1 ? 18 : 14;
  const baseEnemyBox: Box = { left: PORTRAIT_W - (isBoss ? 10 : 18) - baseEnemySize, top: baseEnemyTop };
  const basePartnerBox: Box = { left: partnerLeft, top: baseEnemyBox.top + baseEnemySize - basePartnerSize + drop };
  const fightersBottom = basePartnerBox.top + basePartnerSize;

  const teamHp: Rect = { left: 14, top: PORTRAIT_BAR_TOP, width: 200, height: PORTRAIT_BAR_H };
  const enemyRow: Rect = { left: 276, top: PORTRAIT_BAR_TOP, width: 250, height: PORTRAIT_BAR_H };

  let partnerSize = basePartnerSize;
  let partnerBox = basePartnerBox;
  let enemySize = baseEnemySize;
  let enemyBox = baseEnemyBox;
  let allySize: number;
  let allyBoxes: [Box, Box];
  const allySkillGaugeDrop = 7;
  const allySkillBadgeTop = -12;
  const allyBottom = fightersBottom - allySkillGaugeDrop - 4;
  let cheer: { left: number; bottom: number; maxWidth: number; maxHeight: number };
  let combo: Box;
  let enemySlots: EnemySlotLayout[];

  if (count === 1) {
    const gapLeft = partnerLeft + partnerSize;
    const gapWidth = enemyBox.left - gapLeft;
    const wantAlly = Math.round(62 + 14 * k);
    const overlapsEnemyRow = allyBottom - wantAlly < enemyBox.top + enemySize + 4;
    allySize = overlapsEnemyRow ? clamp(Math.floor((gapWidth - 12) / 2), 40, wantAlly) : wantAlly;
    const allyTop = allyBottom - allySize;
    allyBoxes = [
      { left: gapLeft + 4, top: allyTop },
      { left: gapLeft + 4 + allySize + 4, top: allyTop },
    ];
    const cheerBottom = allyTop - 4;
    const cheerUnderEnemy = cheerBottom - 60 >= enemyBox.top + enemySize;
    cheer = {
      left: gapLeft - 20,
      bottom: cheerBottom,
      maxWidth: cheerUnderEnemy ? 220 : Math.max(120, enemyBox.left - 6 - (gapLeft - 20)),
      maxHeight: 60,
    };
    const comboTop = PORTRAIT_BAR_TOP + PORTRAIT_BAR_H + 14;
    combo = partnerBox.top >= comboTop + PORTRAIT_COMBO_H ? { left: 14, top: comboTop } : { left: gapLeft + 6, top: comboTop };
    enemySlots = [
      {
        box: enemyBox,
        size: enemySize,
        bar: enemyRow,
        target: { left: Math.round(enemyBox.left + enemySize / 2), top: enemyBox.top + 2 },
        bounds: { left: enemyBox.left, top: enemyBox.top, width: enemySize, height: enemySize },
      },
    ];
  } else {
    partnerSize = Math.round(108 + 18 * k);
    partnerBox = { left: partnerLeft, top: fightersBottom - partnerSize };
    const gapLeft = partnerLeft + partnerSize;
    const enemyZoneLeft = 258;
    const enemyZoneTop = 138;
    const zoneH = fightersBottom - enemyZoneTop;
    const barH = 22;

    allySize = clamp(Math.floor((enemyZoneLeft - 6 - (gapLeft + 4) - 4) / 2), 44, 58);
    const allyTop = allyBottom - allySize;
    allyBoxes = [
      { left: gapLeft + 4, top: allyTop },
      { left: gapLeft + 4 + allySize + 4, top: allyTop },
    ];
    const comboTop = PORTRAIT_BAR_TOP + PORTRAIT_BAR_H + 14;
    combo = { left: 14, top: comboTop };
    const cheerBottom = allyTop - 4;
    const cheerLeft = Math.max(14, gapLeft - 14);
    cheer = {
      left: cheerLeft,
      bottom: cheerBottom,
      maxWidth: Math.max(110, enemyZoneLeft - 6 - cheerLeft),
      maxHeight: Math.min(60, Math.max(40, cheerBottom - (comboTop + PORTRAIT_COMBO_H))),
    };

    if (count === 2) {
      const size0 = clamp(Math.round(108 + 28 * k), 108, Math.min(136, zoneH - barH - 4));
      const top0 = fightersBottom - barH - 4 - size0;
      const bar0: Rect = { left: 394, top: top0 + size0 + 4, width: 138, height: barH };
      const size1 = clamp(Math.round(84 + 22 * k), 84, Math.min(108, zoneH - barH - 4));
      const top1 = fightersBottom - barH - 4 - size1;
      const bar1: Rect = { left: enemyZoneLeft, top: top1 + size1 + 4, width: 126, height: barH };
      enemySlots = [
        makeSlot({ left: 532 - size0, top: top0 }, size0, bar0),
        makeSlot({ left: enemyZoneLeft + Math.round((126 - size1) / 2), top: top1 }, size1, bar1),
      ];
    } else {
      const slotGap = 4;
      const barGap = 2;
      const slotH = Math.floor((zoneH - slotGap) / 2);
      const mSize = clamp(slotH - barH - barGap, 54, 100);
      const mLeft = enemyZoneLeft + Math.round((126 - mSize) / 2);
      const mTop2 = fightersBottom - barH - barGap - mSize;
      const mTop1 = mTop2 - slotGap - barH - barGap - mSize;
      const size0 = clamp(Math.round(104 + 28 * k), 104, Math.min(134, zoneH - barH - 4));
      const top0 = enemyZoneTop + Math.round((zoneH - (size0 + barH + 4)) / 2);
      enemySlots = [
        makeSlot({ left: 532 - size0, top: top0 }, size0, { left: 394, top: top0 + size0 + 4, width: 138, height: barH }),
        makeSlot({ left: mLeft, top: mTop1 }, mSize, { left: enemyZoneLeft, top: mTop1 + mSize + barGap, width: 126, height: barH }),
        makeSlot({ left: mLeft, top: mTop2 }, mSize, { left: enemyZoneLeft, top: mTop2 + mSize + barGap, width: 126, height: barH }),
      ];
    }
    enemySize = enemySlots[0].size;
    enemyBox = enemySlots[0].box;
  }

  const rushX = Math.max(40, enemyBox.left - 14 - (partnerBox.left + partnerSize));
  const rushY = count === 1 ? -Math.round(drop * 0.8) : Math.round(enemyBox.top + enemySize / 2 - (partnerBox.top + partnerSize / 2));

  const partnerSkills: Rect = { left: 14, top: fightersBottom + 4, width: PORTRAIT_W - 28, height: 54 };
  const questionTop = partnerSkills.top + partnerSkills.height + 8;
  const questionHeight = Math.round(100 + 26 * k);

  // 式の下 〜 選択肢の上 が ブロック図の場所。
  // 4択は、ブロック図が小さくなりすぎない高さがあれば 2×2 の大きなボタン。なければ 1れつ。
  const hintTop = questionTop + questionHeight + 9 + 12;
  const plan = (grid: boolean) => {
    const choiceHeight = grid ? 100 : Math.round(118 + 30 * k);
    const answerHeight = (grid ? choiceHeight * 2 + 18 : choiceHeight) + 12;
    const answerTop = H - 26 - answerHeight;
    return { choiceHeight, answerHeight, block: fitHintBlock(answerTop - 12 - hintTop) };
  };
  const gridPlan = choiceCount >= 4 ? plan(true) : null;
  const choiceGrid = gridPlan !== null && gridPlan.block >= GRID_MIN_BLOCK;
  const { choiceHeight, answerHeight, block } = choiceGrid ? gridPlan : plan(false);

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
    enemySlots,
    allySize,
    allyBoxes,
    allySkillGaugeDrop,
    allySkillBadgeTop,
    cheer,
    teamHp,
    enemyRow,
    orbSize: 22,
    orbGap: 4,
    combo,
    special,
    specialGauge,
    partnerSkills,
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
