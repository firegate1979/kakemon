export type MonType = 'ほのお' | 'みず' | 'くさ' | 'ひかり' | 'やみ';
export type MonKind = 'partner' | 'wild' | 'boss';
export type PartnerKey = 'fire' | 'water' | 'grass';

/** SVGの色変数。a: からだ / b: おなか・かお / c: さし色 / d: アクセント / o: ふちどり線 */
export interface Palette {
  a: string;
  b: string;
  c: string;
  d: string;
  o: string;
}

/** レア度。★1 ノーマル / ★2 レア / ★3 スーパーレア（でんせつ） */
export type Rarity = 1 | 2 | 3;
export const RARITY_LABEL: Record<Rarity, string> = { 1: 'ノーマル', 2: 'レア', 3: 'スーパーレア' };

/**
 * ロール（パーティでの やくわり）。★と いっしょに 強くなる。
 * - atk ⚔ こうげき: いっぱつ せいかいの「ついげき」が つよい（+10 / +15 / +20。ロールなしは +5）
 * - hp  ❤ たいりょく: みんなの げんき（HP）が ふえる（+20 / +40 / +60）
 * - def 🛡 ぼうぎょ: モヤモヤだまを ふせぐ（−5 / −10 / −15。うける ダメージは さいてい 5）
 * - sp  ✨ ひっさつ: ひっさつわざの ヒットが ふえる（+1 / +2 / +3）
 *
 * 大きく出る数字（こうげき）は いつも「答えの数」。ロールが かえるのは まわりの 小さな数字だけ。
 */
export type RoleKind = 'atk' | 'hp' | 'def' | 'sp';
export interface Role {
  kind: RoleKind;
  level: 1 | 2 | 3;
}

export const ROLE_KINDS: readonly RoleKind[] = ['atk', 'hp', 'def', 'sp'];

export const ROLE_NAME: Record<RoleKind, string> = {
  atk: 'こうげき',
  hp: 'たいりょく',
  def: 'ぼうぎょ',
  sp: 'ひっさつ',
};

/** ロールの強さ（レベル1〜3 → 数字）。 */
export const ROLE_VALUES: Record<RoleKind, readonly [number, number, number]> = {
  atk: [10, 15, 20],
  hp: [20, 40, 60],
  def: [5, 10, 15],
  sp: [1, 2, 3],
};

export function roleValue(role: Role): number {
  return ROLE_VALUES[role.kind][role.level - 1];
}

/** ロールの ひとこと説明（ずかん・なかま画面）。 */
export function roleText(role: Role): string {
  const v = roleValue(role);
  switch (role.kind) {
    case 'atk':
      return `ついげきが つよい +${v}`;
    case 'hp':
      return `みんなの げんき +${v}`;
    case 'def':
      return `モヤモヤだまを ${v} ふせぐ`;
    case 'sp':
      return `ひっさつが ${v}ヒット ふえる`;
  }
}

/** ロールの みじかい表示（+10 / +20 / −5 / +1）。 */
export function roleShort(role: Role): string {
  const v = roleValue(role);
  return role.kind === 'def' ? `−${v}` : `+${v}`;
}

export interface MonDef {
  id: string;
  name: string;
  type: MonType;
  kind: MonKind;
  /** レア度（やせいだけ。あいぼう・ぬしは なし） */
  rarity?: Rarity;
  /** ロール（やせいと ぬし）。★1・★2 は1つ、★3 は2つ（2つめは レベル1）、ぬしは 4つ ぜんぶ */
  roles?: Role[];
  /** ずかんの ひとこと */
  desc: string;
  palette: Palette;
  /** 色違い（キラ）の配色 */
  shiny: Palette;
}

export const TYPE_COLOR: Record<MonType, string> = {
  ほのお: '#ff7043',
  みず: '#29a3ff',
  くさ: '#4caf50',
  ひかり: '#f4b400',
  やみ: '#8e6bdc',
};

const fire = { a: '#ff8a3c', b: '#ffe9bf', c: '#ffd23f', d: '#e8452c', o: '#4a2338' };
const fireShiny = { a: '#6d9bff', b: '#f2f6ff', c: '#9ff3ff', d: '#3653c9', o: '#1f2452' };
const water = { a: '#4db8ff', b: '#eefaff', c: '#1f7fe0', d: '#aeeaff', o: '#23305c' };
const waterShiny = { a: '#ff9acb', b: '#fff2f8', c: '#e0559c', d: '#ffd0e6', o: '#5a2348' };
const grass = { a: '#8fd14f', b: '#fff7d9', c: '#3f9b3a', d: '#ff9ec4', o: '#2f3b2a' };
const grassShiny = { a: '#ffd166', b: '#fffbe8', c: '#f08a24', d: '#8fe3ff', o: '#4a3418' };

export const MONS: Record<string, MonDef> = {
  homuri: {
    id: 'homuri', name: 'ホムリ', type: 'ほのお', kind: 'partner',
    desc: 'しっぽの ひが げんきの しるし。うれしいと ぴょんぴょん はねる。',
    palette: fire, shiny: fireShiny,
  },
  homurao: {
    id: 'homurao', name: 'ホムラオ', type: 'ほのお', kind: 'partner',
    desc: 'ほのおの たてがみを まとった ゆうかんな すがた。なかまを まもる。',
    palette: fire, shiny: fireShiny,
  },
  shizupi: {
    id: 'shizupi', name: 'シズピ', type: 'みず', kind: 'partner',
    desc: 'あたまは しずくの かたち。あめの ひは ずっと ごきげん。',
    palette: water, shiny: waterShiny,
  },
  shizuryu: {
    id: 'shizuryu', name: 'シズリュー', type: 'みず', kind: 'partner',
    desc: 'うみを およぐ ちいさな りゅう。なみを よんで なかまを はこぶ。',
    palette: water, shiny: waterShiny,
  },
  happan: {
    id: 'happan', name: 'ハッパン', type: 'くさ', kind: 'partner',
    desc: 'あたまの ふたばで ひなたぼっこ。おひるねが だいすき。',
    palette: grass, shiny: grassShiny,
  },
  moripan: {
    id: 'moripan', name: 'モリパン', type: 'くさ', kind: 'partner',
    desc: 'あたまに 5まいの はなが さいた。もりの みんなの おにいさん。',
    palette: grass, shiny: grassShiny,
  },
  hitoden: {
    id: 'hitoden', name: 'ヒトデン', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'うでが 5ほん。5、10、15と かぞえながら おどる。',
    palette: { a: '#ff9db0', b: '#ffe6ec', c: '#ff6f91', d: '#fff3a8', o: '#5a2a45' },
    shiny: { a: '#7fe0d0', b: '#e9fffa', c: '#2bb5a0', d: '#fff3a8', o: '#1d4a48' },
  },
  tebukuron: {
    id: 'tebukuron', name: 'テブクロン', type: 'やみ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'ゆびが 5ほんの てぶくろ おばけ。ハイタッチが だいすき。',
    palette: { a: '#b79cff', b: '#f3ecff', c: '#7a5cd6', d: '#ffd23f', o: '#33245c' },
    shiny: { a: '#ff9aa2', b: '#fff1f1', c: '#d9455f', d: '#ffffff', o: '#5c2030' },
  },
  hanago: {
    id: 'hanago', name: 'ハナゴ', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'はなびらが 5まい。ほめられると もっと ひらく。',
    palette: { a: '#ff9ec4', b: '#fff3b0', c: '#58b85c', d: '#ff6fa5', o: '#4a2a4a' },
    shiny: { a: '#9ad0ff', b: '#fffbe0', c: '#3fa7a0', d: '#5aa2f0', o: '#243a5c' },
  },
  chikutan: {
    id: 'chikutan', name: 'チクタン', type: 'ひかり', kind: 'wild',
    rarity: 1, roles: [{ kind: 'sp', level: 1 }],
    desc: 'おなかは とけい。5ふん ごとに ぴょこっと はねる。',
    palette: { a: '#ffd95a', b: '#fffdf0', c: '#ff9f43', d: '#6ac6ff', o: '#4a3518' },
    shiny: { a: '#c9a7ff', b: '#fffdf0', c: '#ff7eb6', d: '#ffe66d', o: '#3a2460' },
  },
  tentogo: {
    id: 'tentogo', name: 'テントゴ', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'せなかの ほしは ぴったり 5こ。あつい ひほど よく とぶ。',
    palette: { a: '#ff5a4d', b: '#ffeedd', c: '#4a3550', d: '#ffd23f', o: '#3a2030' },
    shiny: { a: '#ffcf33', b: '#fff6e0', c: '#7a4b12', d: '#ff7b54', o: '#4a3010' },
  },
  /* ───── ★2 レア ───── */
  koinobon: {
    id: 'koinobon', name: 'コイノボン', type: 'みず', kind: 'wild',
    rarity: 2, roles: [{ kind: 'atk', level: 2 }],
    desc: 'かぜに のって そらを およぐ。5しょくの うろこが じまん。',
    palette: { a: '#3f9bff', b: '#f2fbff', c: '#ff6f91', d: '#ffd23f', o: '#1f2a5c' },
    shiny: { a: '#ff7a59', b: '#fff6ec', c: '#3fd0c9', d: '#fff3a8', o: '#5a2030' },
  },
  sakukon: {
    id: 'sakukon', name: 'サクコン', type: 'くさ', kind: 'wild',
    rarity: 2, roles: [{ kind: 'hp', level: 2 }],
    desc: 'しっぽに 5まいの はなびら。あるくと はなふぶきが まう。',
    palette: { a: '#ffb7d5', b: '#fff8f0', c: '#ff6fa5', d: '#8fd14f', o: '#5a2a4a' },
    shiny: { a: '#b9a7ff', b: '#fbf8ff', c: '#7a5cd6', d: '#ffd23f', o: '#33245c' },
  },
  gokakun: {
    id: 'gokakun', name: 'ゴカクン', type: 'やみ', kind: 'wild',
    rarity: 2, roles: [{ kind: 'def', level: 2 }],
    desc: 'ごかっけいの すいしょうの きし。たてで なかまを まもる。',
    palette: { a: '#7d8bff', b: '#e8ecff', c: '#4a4fc9', d: '#ffd23f', o: '#1f1f52' },
    shiny: { a: '#3fd0a8', b: '#eafff7', c: '#1c8f7a', d: '#ff8fb4', o: '#123f3a' },
  },
  goennya: {
    id: 'goennya', name: 'ゴエンニャ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'ごえんだまを だいじに もつ ねこ。いい ごえんを はこんでくる。',
    palette: { a: '#fffaf0', b: '#ffe9c7', c: '#ffc93c', d: '#ff6f6f', o: '#4a3518' },
    shiny: { a: '#4a4460', b: '#d9d3ee', c: '#9be7ff', d: '#ffd23f', o: '#17122b' },
  },
  /* ───── ★3 スーパーレア（でんせつ） ───── */
  ryusei: {
    id: 'ryusei', name: 'リュウセイ', type: 'ほのお', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'atk', level: 1 }],
    desc: 'ながれぼしと いっしょに あらわれる でんせつの りゅう。むねに 5つの ほし。',
    palette: { a: '#ff5a4d', b: '#fff0c9', c: '#ffd23f', d: '#7a2bd6', o: '#3a1030' },
    shiny: { a: '#2d3a8c', b: '#e6f0ff', c: '#9ff3ff', d: '#ffd23f', o: '#0d1238' },
  },
  nijipega: {
    id: 'nijipega', name: 'ニジペガ', type: 'ひかり', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'sp', level: 1 }],
    desc: 'にじの たてがみで そらを かける でんせつの てんま。とおると にじが かかる。',
    palette: { a: '#ffffff', b: '#fff1f7', c: '#ffd23f', d: '#ff8fc7', o: '#4a3a70' },
    shiny: { a: '#3a3560', b: '#d8d2f5', c: '#9ff3ff', d: '#c07bff', o: '#120e2e' },
  },
  mikazukin: {
    id: 'mikazukin', name: 'ミカヅキン', type: 'やみ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'def', level: 3 }, { kind: 'hp', level: 1 }],
    desc: 'みかづきの ずきんを かぶった でんせつの うさぎ。よるの しまを みまもる。',
    palette: { a: '#5b4bc4', b: '#fff7e0', c: '#ffd95a', d: '#9be7ff', o: '#1c1440' },
    shiny: { a: '#e8457a', b: '#fff7e0', c: '#fff3a8', d: '#ffd0e6', o: '#4a1030' },
  },
  gotchi: {
    id: 'gotchi', name: 'ゴッチ', type: 'ひかり', kind: 'boss',
    // ばんのうがた: たおした あとは なかまに できる（⚔+10・❤+20・🛡−5・✨+1）
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '5のしまの ぬし。おなかの 9この ほうせきは 5のだんの あかし。',
    palette: { a: '#6b4fd8', b: '#ffe9a8', c: '#ffd23f', d: '#ff5d8f', o: '#241445' },
    shiny: { a: '#1fb7a6', b: '#fff7cf', c: '#ffe66d', d: '#ff8a3c', o: '#0f3a40' },
  },
};

export interface PartnerLine {
  key: PartnerKey;
  type: MonType;
  /** [1ばんめの すがた, しんかした すがた] */
  forms: [string, string];
  catchcopy: string;
}

export const PARTNERS: Record<PartnerKey, PartnerLine> = {
  fire: { key: 'fire', type: 'ほのお', forms: ['homuri', 'homurao'], catchcopy: 'げんき いっぱい！' },
  water: { key: 'water', type: 'みず', forms: ['shizupi', 'shizuryu'], catchcopy: 'のんびり やさしい' },
  grass: { key: 'grass', type: 'くさ', forms: ['happan', 'moripan'], catchcopy: 'ほんわか ちからもち' },
};

export const PARTNER_KEYS: PartnerKey[] = ['fire', 'water', 'grass'];

/** ガチャで なかまになる やせいモン（★1 5ひき・★2 4ひき・★3 3ひき）。 */
export const WILD_IDS = [
  'hitoden', 'tebukuron', 'hanago', 'chikutan', 'tentogo',
  'koinobon', 'sakukon', 'gokakun', 'goennya',
  'ryusei', 'nijipega', 'mikazukin',
] as const;

export function rarityOf(id: string): Rarity {
  return MONS[id]?.rarity ?? 1;
}

export function rolesOf(id: string): Role[] {
  return MONS[id]?.roles ?? [];
}

/** ずかんに のる かず（あいぼう・ぬし・やせい）。 */
export const ZUKAN_TOTAL = WILD_IDS.length + 2;

export const BOSS_ID = 'gotchi';

/** ゴッチの ほうせき9この色（5×1〜5×9）。 */
export const GEM_COLORS = ['#ff5d5d', '#ff9f43', '#ffd23f', '#7bd86a', '#3fd0c9', '#4dc3ff', '#7d8bff', '#c07bff', '#ff7ad1'];

export function partnerMonId(key: PartnerKey, stage: 1 | 2): string {
  return PARTNERS[key].forms[stage - 1];
}

export function typeOf(id: string): MonType {
  return MONS[id]?.type ?? 'ひかり';
}

/**
 * がったい しんかの 行き先（ベース → しんか後）。★1 → ★2 → ★3。
 * ★3 と ぬしは これ以上 しんかしない。
 * - そらを とぶ子: テントゴ・ヒトデン → コイノボン → リュウセイ（こいが たきを のぼって りゅうに なる）
 * - はなの子: ハナゴ → サクコン → ニジペガ
 * - よるの子: テブクロン → ゴカクン → ミカヅキン
 * - ひかりの子: チクタン → ゴエンニャ → ニジペガ
 */
export const EVOLVES_TO: Readonly<Record<string, string>> = {
  hitoden: 'koinobon',
  tentogo: 'koinobon',
  hanago: 'sakukon',
  tebukuron: 'gokakun',
  chikutan: 'goennya',
  koinobon: 'ryusei',
  sakukon: 'nijipega',
  goennya: 'nijipega',
  gokakun: 'mikazukin',
};

export function evolvesTo(id: string): string | null {
  return EVOLVES_TO[id] ?? null;
}
