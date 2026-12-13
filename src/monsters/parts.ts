/**
 * モンビルダーの 設計図（純粋なデータと 幾何。JSX なし・Vitest でテスト）。
 *
 * かけモン 1ぴき ＝ 体の土台（8しゅるい）＋ つなぎ目座標（アンカー）＋「段の数字モチーフ部品」。
 *   - 体の土台は それぞれ「あたま・目・くち・おなか・しっぽ・みみ・うで」の つなぎ目を もつ。
 *   - 数字モチーフ（Motif）は「その しまの だんの 数」だけ ならぶ部品（つの 1ぽん・あわ 2こ・はっぱ 3まい・ほのお 10こ…）。
 *   - 色は CSS 変数 5色（--a --b --c --d --o）だけなので、色違いは 変数の 差しかえで できる。
 *
 * 部品は「スロット」を 1つずつ つかう。同じ スロットを 2つの 部品が つかう（＝パーツが かぶる）設計図は テストで はじく。
 */

export type BodyKind = 'maru' | 'futa' | 'shizuku' | 'tamago' | 'yoko' | 'obake' | 'kinoko' | 'tori' | 'kagaridai' | 'tokeiban' | 'mikazuki' | 'yoake' | 'hako' | 'kumogata';
export const BODY_KINDS: readonly BodyKind[] = ['maru', 'futa', 'shizuku', 'tamago', 'yoko', 'obake', 'kinoko', 'tori', 'kagaridai', 'tokeiban', 'mikazuki', 'yoake', 'hako', 'kumogata'];

export type CrestKind = 'tsuno' | 'happa' | 'honoo' | 'toge' | 'hane' | 'tama' | 'hoshi' | 'sugi' | 'shikaku' | 'rokkaku' | 'hana' | 'shizuku';
export type TailKind = 'maru' | 'happa' | 'honoo' | 'hire' | 'naga' | 'fusa' | 'ribbon' | 'ashi' | 'kitsune';
export type BundleKind = 'ten' | 'hoshi' | 'shikaku' | 'takenoko' | 'shinju' | 'kasagata' | 'uroko' | 'kessho' | 'ryuseki';
export type MarkKind = BundleKind | 'rokkaku' | 'hana' | 'awa';
export type OrbitKind = 'awa' | 'hoshi' | 'hinoko' | 'shikaku' | 'rokkaku' | 'hanabira' | 'magatama';
export type ManeKind = 'hanabira' | 'honoo' | 'clover' | 'hachinosu';
export type PatternKind = 'suji' | 'uroko' | 'shizuku' | 'wa';
export type EarKind = 'hibana' | 'kagi' | 'tsuki' | 'neko' | 'maru' | 'usagi' | 'hire' | 'happa';
export type ArmKind = 'maru' | 'hasami' | 'hane' | 'none';
export type FaceKind = 'wink' | 'hoho' | 'muku' | 'niko' | 'neko' | 'pakkun' | 'kiri' | 'utouto' | 'kuchibashi';
export type ExtraKind = 'tsubasa' | 'wa' | 'kirakira' | 'hige' | 'kanmuri';

/** 段の数字モチーフ: count は かならず その しまの だん。 */
export type Motif =
  | { on: 'crest'; kind: CrestKind; count: number }
  | { on: 'tail'; kind: TailKind; count: number }
  | { on: 'belly'; kind: MarkKind; count: number }
  | { on: 'orbit'; kind: OrbitKind; count: number }
  | { on: 'mane'; kind: ManeKind; count: number }
  | { on: 'bundle'; kind: BundleKind; count: number }
  | { on: 'eye'; kind: 'hitotsume'; count: 1 }
  | { on: 'arms'; kind: 'hasami'; count: 2 }
  | { on: 'twin'; kind: 'futago'; count: 2 };

export interface MonSpec {
  body: BodyKind;
  /** 段の数字モチーフ（その しまの だんの 数だけ ならぶ） */
  motif: Motif;
  ears?: EarKind;
  pattern?: PatternKind;
  /** かざりの しっぽ（1ぽん） */
  tail?: TailKind;
  arms?: ArmKind;
  face?: FaceKind;
  /** ★3 の 目玉パーツ など */
  extras?: readonly ExtraKind[];
}

/** ぬしの 設計図（からだは 共通の 大きな土台。かんむり・つの・しっぽ が しまごとに ちがう）。 */
export interface BossSpec {
  /** かんむりの かざり（その しまの だんの 数だけ ならぶ） */
  crown: { kind: BundleKind | 'sugi' | 'shizuku' | 'honoo' | 'happa' | 'yotsuba' | 'rokkaku' | 'hana' | 'awa' | 'kitsune'; count: number };
  horns: 'none' | 'tsuno' | 'hire' | 'iwa' | 'eda' | 'crystal' | 'hanabira' | 'sango' | 'kitsune';
  tail: 'happa' | 'hire' | 'honoo' | 'mitsuba' | 'yotsuba' | 'rokkaku' | 'hana' | 'ashi' | 'kyubi' | 'take' | 'kai' | 'kinoko';
}

export interface Ellipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

type Pt = readonly [number, number];

/** 体の土台 1つぶんの つなぎ目座標（200×200 の 絵の中）。 */
export interface BodyAnchors {
  /** あたまの りんかく（crest・mane の ねもとが のる だ円） */
  head: Ellipse;
  /** crest の まん中の 向き（真上から 右まわりの 度）。少ない時 / 多い時 */
  crestCenter: number;
  crestCenterMany: number;
  /** crest が ひろがれる はば（度） */
  crestSpread: number;
  /** crest に ならべられる 数の 上限（とがった あたまは 1つだけ） */
  crestMax: number;
  eyes: { x1: number; x2: number; y: number; r: number };
  mouth: Pt;
  cheeks: { x1: number; x2: number; y: number };
  /** おなか（もようが のる ところ。きのこは かさ） */
  belly: Ellipse;
  tail: Pt;
  ears: readonly [Pt, Pt];
  arms: readonly [Pt, Pt];
  shine: Pt;
  /** まわりに うかぶ部品（orbit）を おけるか（よこに 広い体は ぶつかるので おけない） */
  orbitOk: boolean;
  /** mane（あたまの まわりの はなびら）を つけられるか */
  maneOk: boolean;
  defaultArms: ArmKind;
}

const continentalAnchors: BodyAnchors = {
  head: { cx: 100, cy: 117, rx: 56, ry: 57 },
  crestCenter: 0, crestCenterMany: 0, crestSpread: 120, crestMax: 8,
  eyes: { x1: 80, x2: 120, y: 105, r: 10 },
  mouth: [100, 121], cheeks: { x1: 62, x2: 138, y: 120 },
  belly: { cx: 100, cy: 151, rx: 43, ry: 22 },
  tail: [150, 155], ears: [[62, 83], [138, 83]], arms: [[48, 141], [152, 141]],
  shine: [72, 88], orbitOk: true, maneOk: true, defaultArms: 'maru',
};

export const BODIES: Record<BodyKind, BodyAnchors> = {
  kagaridai: continentalAnchors,
  tokeiban: { ...continentalAnchors, ears: [[58, 74], [142, 74]] },
  mikazuki: { ...continentalAnchors, eyes: { x1: 70, x2: 96, y: 107, r: 8 }, mouth: [82, 122], cheeks: { x1: 59, x2: 99, y: 120 }, belly: { cx: 96, cy: 156, rx: 37, ry: 19 }, defaultArms: 'none' },
  yoake: { ...continentalAnchors, ears: [[70, 86], [130, 86]], defaultArms: 'hane' },
  hako: { ...continentalAnchors, ears: [[52, 81], [146, 73]] },
  kumogata: { ...continentalAnchors, ears: [[62, 101], [138, 91]] },
  maru: {
    head: { cx: 100, cy: 122, rx: 60, ry: 56 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 150, crestMax: 10,
    eyes: { x1: 80, x2: 120, y: 112, r: 11 },
    mouth: [100, 127],
    cheeks: { x1: 62, x2: 138, y: 128 },
    belly: { cx: 100, cy: 150, rx: 34, ry: 20 },
    tail: [154, 148],
    ears: [[62, 80], [138, 80]],
    arms: [[44, 134], [156, 134]],
    shine: [64, 92],
    orbitOk: true, maneOk: true, defaultArms: 'maru',
  },
  futa: {
    head: { cx: 100, cy: 92, rx: 54, ry: 46 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 150, crestMax: 10,
    eyes: { x1: 78, x2: 122, y: 94, r: 11 },
    mouth: [100, 110],
    cheeks: { x1: 61, x2: 139, y: 109 },
    belly: { cx: 100, cy: 160, rx: 24, ry: 22 },
    tail: [134, 164],
    ears: [[60, 60], [140, 60]],
    arms: [[63, 150], [137, 150]],
    shine: [66, 72],
    orbitOk: true, maneOk: true, defaultArms: 'maru',
  },
  shizuku: {
    head: { cx: 100, cy: 112, rx: 56, ry: 78 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 0, crestMax: 1,
    eyes: { x1: 80, x2: 120, y: 124, r: 11 },
    mouth: [100, 140],
    cheeks: { x1: 63, x2: 137, y: 140 },
    belly: { cx: 100, cy: 156, rx: 34, ry: 18 },
    tail: [150, 156],
    ears: [[54, 104], [146, 104]],
    arms: [[48, 144], [152, 144]],
    shine: [76, 98],
    orbitOk: true, maneOk: false, defaultArms: 'none',
  },
  tamago: {
    head: { cx: 100, cy: 116, rx: 50, ry: 64 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 120, crestMax: 10,
    eyes: { x1: 82, x2: 118, y: 100, r: 10 },
    mouth: [100, 115],
    cheeks: { x1: 66, x2: 134, y: 114 },
    belly: { cx: 100, cy: 146, rx: 34, ry: 24 },
    tail: [146, 150],
    ears: [[66, 70], [134, 70]],
    arms: [[52, 130], [148, 130]],
    shine: [70, 84],
    orbitOk: true, maneOk: true, defaultArms: 'maru',
  },
  yoko: {
    head: { cx: 104, cy: 128, rx: 70, ry: 46 },
    crestCenter: -20, crestCenterMany: 14, crestSpread: 128, crestMax: 10,
    eyes: { x1: 62, x2: 100, y: 120, r: 10 },
    mouth: [81, 135],
    cheeks: { x1: 46, x2: 116, y: 134 },
    belly: { cx: 100, cy: 156, rx: 40, ry: 13 },
    tail: [170, 122],
    ears: [[52, 96], [108, 86]],
    arms: [[40, 140], [168, 140]],
    shine: [52, 106],
    orbitOk: false, maneOk: false, defaultArms: 'none',
  },
  obake: {
    head: { cx: 100, cy: 104, rx: 54, ry: 64 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 140, crestMax: 10,
    eyes: { x1: 80, x2: 120, y: 100, r: 11 },
    mouth: [100, 117],
    cheeks: { x1: 62, x2: 138, y: 117 },
    belly: { cx: 100, cy: 142, rx: 30, ry: 18 },
    tail: [150, 152],
    ears: [[62, 62], [138, 62]],
    arms: [[46, 124], [154, 124]],
    shine: [68, 72],
    orbitOk: true, maneOk: false, defaultArms: 'maru',
  },
  kinoko: {
    head: { cx: 100, cy: 108, rx: 78, ry: 72 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 130, crestMax: 10,
    eyes: { x1: 85, x2: 115, y: 148, r: 9 },
    mouth: [100, 162],
    cheeks: { x1: 72, x2: 128, y: 160 },
    belly: { cx: 100, cy: 82, rx: 58, ry: 30 },
    tail: [130, 168],
    ears: [[40, 70], [160, 70]],
    arms: [[66, 152], [134, 152]],
    shine: [50, 78],
    orbitOk: false, maneOk: false, defaultArms: 'maru',
  },
  tori: {
    head: { cx: 100, cy: 118, rx: 56, ry: 56 },
    crestCenter: 0, crestCenterMany: 0, crestSpread: 130, crestMax: 10,
    eyes: { x1: 80, x2: 120, y: 104, r: 10 },
    mouth: [100, 120],
    cheeks: { x1: 62, x2: 138, y: 122 },
    belly: { cx: 100, cy: 144, rx: 34, ry: 24 },
    tail: [150, 150],
    ears: [[64, 76], [136, 76]],
    arms: [[46, 126], [154, 126]],
    shine: [68, 88],
    orbitOk: true, maneOk: true, defaultArms: 'hane',
  },
};

/* ───── スロット（パーツ被りチェック）───── */

export type Slot = 'top' | 'around' | 'ears' | 'tail' | 'belly' | 'air' | 'eyes' | 'arms' | 'whole' | 'back' | 'halo' | 'sparkle' | 'whisker';

const EXTRA_SLOT: Record<ExtraKind, Slot> = { tsubasa: 'back', wa: 'halo', kirakira: 'sparkle', hige: 'whisker', kanmuri: 'top' };

export function motifSlots(m: Motif): Slot[] {
  switch (m.on) {
    case 'crest':
      return ['top'];
    case 'tail':
      // リボンは 体の りょうわきから さがる
      return m.kind === 'ribbon' ? ['tail', 'arms'] : ['tail'];
    case 'bundle':
    case 'belly':
      return ['belly'];
    case 'orbit':
      return ['air'];
    case 'mane':
      // はなびらは あたまの まわりを ぐるっと かこむ（みみの 場所も つかう）
      return ['around', 'ears'];
    case 'eye':
      return ['eyes'];
    case 'arms':
      return ['arms'];
    case 'twin':
      return ['whole'];
  }
}

/** この 設計図が つかう スロット（かぶりが あれば 同じ 名前が 2回 出る）。 */
export function slotsOf(spec: MonSpec): Slot[] {
  const out: Slot[] = [...motifSlots(spec.motif)];
  if (spec.ears) out.push('ears');
  if (spec.tail) out.push('tail');
  if (spec.arms && spec.arms !== 'none') out.push('arms');
  for (const e of spec.extras ?? []) out.push(EXTRA_SLOT[e]);
  return out;
}

/** かぶっている スロット（なければ 空）。 */
export function slotClashes(spec: MonSpec): Slot[] {
  const seen = new Set<Slot>();
  const clash = new Set<Slot>();
  for (const s of slotsOf(spec)) {
    if (seen.has(s)) clash.add(s);
    seen.add(s);
  }
  return [...clash];
}

/** 見た目の 骨組み（体の土台 ＋ モチーフの 場所と しゅるい）。これが 同じ 2ひきは「かぶり」。 */
export function silhouetteKey(spec: MonSpec): string {
  return `${spec.body}|${spec.motif.on}|${spec.motif.kind}`;
}

/** 設計図が 土台に 合っているか（合わない 理由。なければ 空）。 */
export function specProblems(spec: MonSpec): string[] {
  const a = BODIES[spec.body];
  const m = spec.motif;
  const out: string[] = [];
  const [min, max] = m.on === 'bundle' ? [11, 19] : [1, 10];
  if (!Number.isInteger(m.count) || m.count < min || m.count > max) out.push('count');
  if (m.on === 'crest' && m.count > a.crestMax) out.push('crest-too-many');
  if (m.on === 'orbit' && !a.orbitOk) out.push('orbit-on-wide-body');
  if (m.on === 'mane' && !a.maneOk) out.push('mane-on-this-body');
  if (m.on === 'mane' && m.count < 3) out.push('mane-needs-3');
  if (m.on === 'eye' && m.count !== 1) out.push('eye-count');
  if ((m.on === 'arms' || m.on === 'twin') && m.count !== 2) out.push('pair-count');
  if (spec.extras?.includes('tsubasa') && !a.maneOk && spec.body !== 'obake') out.push('wings-on-wide-body');
  for (const s of slotClashes(spec)) out.push(`slot-clash:${s}`);
  return out;
}

/* ───── ならべかた（幾何）───── */

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export interface Placed {
  x: number;
  y: number;
  /** 部品の 向き（度。0 = 真上） */
  rot: number;
}

/** だ円の ふちの 点（真上から 右まわりに t 度）と、そこでの 外向きの 角度。sink だけ 内がわに しずめる。 */
export function onEllipse(e: Ellipse, t: number, sink = 0): Placed {
  const s = Math.sin(rad(t));
  const c = Math.cos(rad(t));
  const nx = s / e.rx;
  const ny = -c / e.ry;
  const n = Math.hypot(nx, ny) || 1;
  const ux = nx / n;
  const uy = ny / n;
  return { x: e.cx + e.rx * s - ux * sink, y: e.cy - e.ry * c - uy * sink, rot: deg(Math.atan2(ux, -uy)) };
}

export interface CrestItem extends Placed {
  /** 部品の 長さと はば */
  len: number;
  wid: number;
}

const CREST_LEN: Record<CrestKind, number> = {
  tsuno: 1, happa: 1, honoo: 1, toge: 0.8, hane: 1.05, tama: 0.95, hoshi: 1.05, sugi: 1.15,
  shikaku: 0.9, rokkaku: 0.95, hana: 1, shizuku: 0.95,
};

/** あたまの 上に count こ、おうぎ形に ならべる。 */
export function crestLayout(body: BodyKind, kind: CrestKind, count: number): CrestItem[] {
  const a = BODIES[body];
  const many = count > 3;
  const center = many ? a.crestCenterMany : a.crestCenter;
  const step = count <= 1 ? 0 : Math.min(count <= 3 ? 34 : 30, a.crestSpread / (count - 1));
  const base = count <= 2 ? 38 : count <= 3 ? 34 : count <= 5 ? 28 : 21;
  const wid = count <= 3 ? 22 : count <= 5 ? 18 : 13;
  return Array.from({ length: count }, (_, i) => {
    const t = center + (i - (count - 1) / 2) * step;
    return { ...onEllipse(a.head, t, 7), len: base * CREST_LEN[kind], wid: kind === 'sugi' ? wid * 1.3 : wid };
  });
}

export interface Dot {
  x: number;
  y: number;
  r: number;
}

/** おなかの もようの ならび（-1〜1）。10 は 5×2 の「10の わく」。 */
export const MARK_PATTERNS: Record<number, readonly Pt[]> = {
  1: [[0, 0]],
  2: [[-0.5, 0], [0.5, 0]],
  3: [[0, -0.55], [-0.55, 0.45], [0.55, 0.45]],
  4: [[-0.45, -0.5], [0.45, -0.5], [-0.45, 0.5], [0.45, 0.5]],
  5: [[-0.62, -0.58], [0.62, -0.58], [0, 0], [-0.62, 0.58], [0.62, 0.58]],
  6: [[-0.65, -0.5], [0, -0.5], [0.65, -0.5], [-0.65, 0.5], [0, 0.5], [0.65, 0.5]],
  7: [[-0.38, -0.78], [0.38, -0.78], [-0.76, 0], [0, 0], [0.76, 0], [-0.38, 0.78], [0.38, 0.78]],
  8: [[-0.7, -0.74], [0, -0.74], [0.7, -0.74], [-0.38, 0], [0.38, 0], [-0.7, 0.74], [0, 0.74], [0.7, 0.74]],
  9: [[-0.7, -0.74], [0, -0.74], [0.7, -0.74], [-0.7, 0], [0, 0], [0.7, 0], [-0.7, 0.74], [0, 0.74], [0.7, 0.74]],
  10: [[-0.84, -0.5], [-0.42, -0.5], [0, -0.5], [0.42, -0.5], [0.84, -0.5], [-0.84, 0.5], [-0.42, 0.5], [0, 0.5], [0.42, 0.5], [0.84, 0.5]],
};

const MARK_R: Record<number, number> = { 1: 0.3, 2: 0.25, 3: 0.2, 4: 0.19, 5: 0.17, 6: 0.16, 7: 0.14, 8: 0.14, 9: 0.14, 10: 0.135 };

/** おなか（きのこは かさ）に count この もよう。 */
export function bellyLayout(body: BodyKind, count: number): Dot[] {
  const b = BODIES[body].belly;
  const r = b.rx * MARK_R[count];
  return (MARK_PATTERNS[count] ?? []).map(([u, v]) => ({ x: b.cx + u * b.rx * 0.84, y: b.cy + v * b.ry * 0.68, r }));
}

/** まわりに うかぶ部品 count こ（あたまの 上を 中心に、ぐるっと）。 */
export function orbitLayout(body: BodyKind, count: number): Dot[] {
  const a = BODIES[body];
  const cx = a.head.cx;
  const cy = Math.min(112, a.head.cy + 6);
  const R = 90;
  const step = count <= 1 ? 0 : Math.min(44, 216 / (count - 1));
  const r = count === 1 ? 14 : count === 2 ? 12 : count <= 3 ? 10 : count <= 6 ? 8 : 6.5;
  return Array.from({ length: count }, (_, i) => {
    const t = (i - (count - 1) / 2) * step;
    return { x: cx + R * Math.sin(rad(t)), y: cy - R * Math.cos(rad(t)), r };
  });
}

export interface TailItem extends Placed {
  scale: number;
  /** 左右を うらがえす（リボンの 左がわ） */
  flip: boolean;
}

/** しっぽ count ほん（おうぎ形）。リボンは 体の りょうわきから さがる。 */
export function tailLayout(body: BodyKind, kind: TailKind, count: number): TailItem[] {
  const a = BODIES[body];
  if (kind === 'ribbon') {
    return Array.from({ length: count }, (_, i) => {
      const right = i % 2 === 0;
      const row = Math.floor(i / 2);
      const [x, y] = right ? a.arms[1] : a.arms[0];
      return { x: x + (right ? -6 : 6), y: y + 22 + row * 12, rot: 0, scale: count <= 2 ? 1 : 0.8, flip: !right };
    });
  }
  if (kind === 'ashi') {
    const half = Math.ceil(count / 2);
    const scale = count <= 4 ? 0.95 : 0.78;
    return Array.from({ length: count }, (_, i) => {
      const right = i >= half;
      const k = right ? i - half : half - 1 - i;
      const spread = half <= 1 ? 0 : k / (half - 1);
      const x = a.head.cx + (right ? 1 : -1) * (12 + spread * 34);
      const y = 168 + (1 - spread) * 8;
      const rot = (right ? -1 : 1) * (10 + spread * 45);
      return { x, y, rot, scale, flip: !right };
    });
  }
  if (kind === 'kitsune' && count > 1) {
    const span = Math.min(200, 26 * (count - 1));
    const cx = a.head.cx;
    const cy = Math.min(126, a.head.cy + 10);
    const scale = count <= 3 ? 0.95 : count <= 6 ? 0.82 : 0.74;
    return Array.from({ length: count }, (_, i) => {
      const rot = -span / 2 + (span * i) / (count - 1);
      return { x: cx, y: cy, rot, scale, flip: rot < 0 };
    });
  }
  const step = count <= 1 ? 0 : Math.min(38, 112 / (count - 1));
  // よこに 長い体は しっぽが 絵の わくから はみ出さないよう 小さめに する
  const fit = body === 'yoko' ? 0.62 : 1;
  const scale = (count <= 2 ? 1 : count === 3 ? 0.9 : count <= 5 ? 0.74 : 0.6) * fit;
  return Array.from({ length: count }, (_, i) => ({ x: a.tail[0], y: a.tail[1], rot: -26 + (i - (count - 1) / 2) * step, scale, flip: false }));
}

export interface Petal extends Placed {
  rx: number;
  ry: number;
}

/** あたまの まわりに count まい（うしろに はえる はなびら・たてがみ）。 */
export function maneLayout(body: BodyKind, count: number): Petal[] {
  const h = BODIES[body].head;
  // 少ない時（みつば）は あたまの 上がわに、多い時は ぐるっと 1しゅう
  const few = count <= 4;
  const step = few ? 62 : 360 / count;
  const start = few ? -((count - 1) / 2) * step : step / 2;
  const rx = few ? 25 : Math.max(10, Math.min(16, (Math.PI * (h.rx + h.ry)) / count / 2.1));
  const ry = few ? 30 : body === 'tamago' ? 16 : 23;
  return Array.from({ length: count }, (_, i) => {
    const p = onEllipse({ ...h, rx: h.rx + 2, ry: h.ry + 2 }, start + i * step, few ? 8 : 5);
    return { ...p, rx, ry };
  });
}

/** 部品の 点が 絵の わく（-12〜212）に おさまっているか を しらべる時の 外わく。 */
export const VIEW_MIN = -12;
export const VIEW_MAX = 212;
