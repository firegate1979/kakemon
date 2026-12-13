import { CONTINENT_DEFS, CONTINENT_EVOLUTIONS, CONTINENT_ISLANDS, CONTINENT_ROSTER } from './continentMons';

export type MonType = 'ほのお' | 'みず' | 'くさ' | 'ひかり' | 'やみ';
export type MonKind = 'partner' | 'wild' | 'boss' | 'legend' | 'myth';
export type PartnerStage = 1 | 2 | 3;
export type PartnerKey = 'fire' | 'water' | 'grass';

/** SVGの色変数。a: からだ / b: おなか・かお / c: さし色 / d: アクセント / o: ふちどり線 */
export interface Palette {
  a: string;
  b: string;
  c: string;
  d: string;
  o: string;
}

/** レア度。★1 ノーマル / ★2 レア / ★3 スーパーレア / ★4 でんせつ / ★5 しんわ */
export type Rarity = 1 | 2 | 3 | 4 | 5;
/** やせいで であえる レア度（ガチャ・ドロップ・ぼうけんの てき）。★4 は やせいには いない。 */
export type WildRarity = 1 | 2 | 3;
export const RARITY_LABEL: Record<Rarity, string> = { 1: 'ノーマル', 2: 'レア', 3: 'スーパーレア', 4: 'でんせつ', 5: 'しんわ' };

/**
 * ロール（パーティでの やくわり）。★と いっしょに 強くなる。
 * - atk ⚔ こうげき: いっぱつ せいかいの「ついげき」が つよい（+10 / +15 / +20 / でんせつ +30。ロールなしは +5）
 * - hp  ❤ たいりょく: みんなの げんき（HP）が ふえる（+20 / +40 / +60 / でんせつ +100）
 * - def 🛡 ぼうぎょ: モヤモヤだまを ふせぐ（−5 / −10 / −15 / でんせつ −20。うける ダメージは さいてい 5）
 * - sp  ✨ ひっさつ: ひっさつわざの ヒットが ふえる（+1 / +2 / +3 / でんせつ +4）
 *
 * ★4 は レベル4 と 3、★5 は レベル5 と 4。
 *
 * 大きく出る数字（こうげき）は いつも「答えの数」。ロールが かえるのは まわりの 小さな数字だけ。
 */
export type RoleKind = 'atk' | 'hp' | 'def' | 'sp';
export interface Role {
  kind: RoleKind;
  level: Rarity;
}

export const ROLE_KINDS: readonly RoleKind[] = ['atk', 'hp', 'def', 'sp'];

export const ROLE_NAME: Record<RoleKind, string> = {
  atk: 'こうげき',
  hp: 'たいりょく',
  def: 'ぼうぎょ',
  sp: 'ひっさつ',
};

/** ロールの強さ（レベル1〜5 → 数字）。 */
export const ROLE_VALUES: Record<RoleKind, readonly [number, number, number, number, number]> = {
  atk: [10, 15, 20, 30, 40],
  hp: [20, 40, 60, 100, 140],
  def: [5, 10, 15, 20, 25],
  sp: [1, 2, 3, 4, 5],
};

/**
 * ロールの 数字。unit は しまの「つよさの たんい」（5のしま = 5。わたさない時は 5のしまの 数字）。
 * ひっさつの ヒット数だけは どの しまでも 同じ。
 */
export function roleValue(role: Role, unit: number = 5, power = 1): number {
  const v = ROLE_VALUES[role.kind][role.level - 1];
  const boosted = role.kind === 'def' && role.level < 4 ? Math.min(19, v * power) : v * power;
  return role.kind === 'sp' ? v : Math.round((boosted / 5) * unit);
}

/** ロールの ひとこと説明（ずかん・なかま画面）。 */
export function roleText(role: Role, unit: number = 5, power = 1): string {
  const v = roleValue(role, unit, power);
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
export function roleShort(role: Role, unit: number = 5): string {
  const v = roleValue(role, unit);
  return role.kind === 'def' ? `−${v}` : `+${v}`;
}

export interface MonDef {
  id: string;
  name: string;
  type: MonType;
  kind: MonKind;
  /** レア度（やせいと でんせつ。あいぼう・ぬしは なし） */
  rarity?: Rarity;
  /** ロール（やせい・ぬし・でんせつ）。★1・★2 は1つ、★3 は2つ（2つめは レベル1）、★4 は2つ（レベル4 と 3）、ぬしは 4つ ぜんぶ */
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

const pal = (a: string, b: string, c: string, d: string, o: string): Palette => ({ a, b, c, d, o });

export const MONS: Record<string, MonDef> = {
  ...CONTINENT_DEFS,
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
  homuraga: {
    id: 'homuraga', name: 'ホムラガ', type: 'ほのお', kind: 'partner',
    desc: 'ほのおの つばさで とび、なかまの みちを てらす。',
    palette: fire, shiny: fireShiny,
  },
  shizurain: {
    id: 'shizurain', name: 'シズレイン', type: 'みず', kind: 'partner',
    desc: 'なみの よろいを まとい、うみを こえて なかまを まもる。',
    palette: water, shiny: waterShiny,
  },
  morihana: {
    id: 'morihana', name: 'モリハナ', type: 'くさ', kind: 'partner',
    desc: 'おおきな はなと みどりの マントで みんなを つつむ。',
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
  /* ───── ★3 スーパーレア ───── */
  ryusei: {
    id: 'ryusei', name: 'リュウセイ', type: 'ほのお', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'atk', level: 1 }],
    desc: 'ながれぼしと いっしょに あらわれる まぼろしの りゅう。むねに 5つの ほし。',
    palette: { a: '#ff5a4d', b: '#fff0c9', c: '#ffd23f', d: '#7a2bd6', o: '#3a1030' },
    shiny: { a: '#2d3a8c', b: '#e6f0ff', c: '#9ff3ff', d: '#ffd23f', o: '#0d1238' },
  },
  nijipega: {
    id: 'nijipega', name: 'ニジペガ', type: 'ひかり', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'sp', level: 1 }],
    desc: 'にじの たてがみで そらを かける まぼろしの てんま。とおると にじが かかる。',
    palette: { a: '#ffffff', b: '#fff1f7', c: '#ffd23f', d: '#ff8fc7', o: '#4a3a70' },
    shiny: { a: '#3a3560', b: '#d8d2f5', c: '#9ff3ff', d: '#c07bff', o: '#120e2e' },
  },
  mikazukin: {
    id: 'mikazukin', name: 'ミカヅキン', type: 'やみ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'def', level: 3 }, { kind: 'hp', level: 1 }],
    desc: 'みかづきの ずきんを かぶった まぼろしの うさぎ。よるの しまを みまもる。',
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

  /* ═════ 1のしま（くさ・いっぽんすぎの おか）: 数字モチーフは「1」 ═════ */
  hitotsume: {
    id: 'hitotsume', name: 'ヒトツメ', type: 'やみ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'おおきな めが 1つ。とおくの 1ぽんすぎまで よく みえる。',
    palette: pal('#a98cf0', '#f1eaff', '#6f52d0', '#ffd23f', '#2d2157'),
    shiny: pal('#ff9a7a', '#fff1ea', '#d9553a', '#9ff3ff', '#5c2420'),
  },
  hitoha: {
    id: 'hitoha', name: 'ヒトハ', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'あたまに はっぱが 1まい。おひさまが だいすき。',
    palette: pal('#9bd858', '#fffbdc', '#3f9b3a', '#ffb7d5', '#2f3b2a'),
    shiny: pal('#ffc75a', '#fffbe8', '#e8792a', '#8fe3ff', '#4a3418'),
  },
  potsun: {
    id: 'potsun', name: 'ポツン', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'おなかに まるが 1こ ポツン。1×いくつは その かずの まま。',
    palette: pal('#7fd0a0', '#f2fff6', '#2f9e77', '#ffe066', '#1f4a3c'),
    shiny: pal('#ff9ec4', '#fff3f8', '#e0559c', '#fff3a8', '#5a2348'),
  },
  pikaichi: {
    id: 'pikaichi', name: 'ピカイチ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'あたまの ほしが 1つ ぴかり。いちばんに ひかるのが じまん。',
    palette: pal('#fff3b8', '#ffffff', '#ffc93c', '#ff8fb4', '#4a3518'),
    shiny: pal('#b9c8ff', '#f6f8ff', '#6d7bff', '#ffe066', '#232a5c'),
  },
  ikkaku: {
    id: 'ikkaku', name: 'イッカク', type: 'くさ', kind: 'wild',
    rarity: 2, roles: [{ kind: 'atk', level: 2 }],
    desc: 'つのが 1ぽんの はやあし。おかを ひといきで かけあがる。',
    palette: pal('#bfe36a', '#fffde6', '#ffd23f', '#ff9ec4', '#33401f'),
    shiny: pal('#c9b3ff', '#faf6ff', '#ff9a5a', '#9ff3ff', '#33245c'),
  },
  suginoo: {
    id: 'suginoo', name: 'スギノオー', type: 'くさ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'def', level: 3 }, { kind: 'hp', level: 1 }],
    desc: 'おかの 1ぽんすぎに やどる まぼろしの もりびと。どんな かぜにも たおれない。',
    palette: pal('#6fbf73', '#f1ffe6', '#2e8b4a', '#b9793f', '#1d3a26'),
    shiny: pal('#ffb7d5', '#fff6fa', '#ff6fa5', '#8a5a3c', '#5a2a4a'),
  },
  ichibanboshi: {
    id: 'ichibanboshi', name: 'イチバンボシ', type: 'ひかり', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'atk', level: 1 }],
    desc: 'ゆうがたの そらに 1ばんに ひかる まぼろしの とり。ねがいを 1つ きいてくれる。',
    palette: pal('#5b6fe0', '#fff7d6', '#ffd23f', '#9be7ff', '#1c1f52'),
    shiny: pal('#ff8fb4', '#fff7e6', '#fff3a8', '#ffd0e6', '#5a1a3a'),
  },
  icchi: {
    id: 'icchi', name: 'イッチ', type: 'くさ', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '1のしまの ぬし。かんむりの 1ぽんすぎと おなかの 9この ほうせきが 1のだんの あかし。',
    palette: pal('#5fb86a', '#fff2b8', '#2e8b4a', '#ff8fb4', '#173a24'),
    shiny: pal('#e8a03c', '#fff7cf', '#c9552a', '#8fe3ff', '#4a2a10'),
  },

  /* ═════ 2のしま（みず・ふたごの はま）: 数字モチーフは「2」 ═════ */
  futahire: {
    id: 'futahire', name: 'フタヒレ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'おびれが 2まい。2、4、6と なみを とびこえる。',
    palette: pal('#5cc8f0', '#f0fbff', '#ff8a5b', '#ffd23f', '#1f3a5c'),
    shiny: pal('#ffb347', '#fff6e6', '#3fd0c9', '#ffffff', '#5a3410'),
  },
  awaniko: {
    id: 'awaniko', name: 'アワニコ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'あわを いつも 2こ つれている。にこにこ わらうと あわが ゆれる。',
    palette: pal('#7fd6ff', '#f4fdff', '#2f8fe0', '#bfeeff', '#23305c'),
    shiny: pal('#c9a7ff', '#faf6ff', '#8a5cd6', '#ffd0f0', '#33245c'),
  },
  kanini: {
    id: 'kanini', name: 'カニニ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'はさみが 2つ。チョキチョキ 2かい ならして あいさつする。',
    palette: pal('#ff8f7a', '#fff0e8', '#e8452c', '#ffd23f', '#5a2030'),
    shiny: pal('#6ad0c0', '#eefffa', '#1f9e8a', '#fff3a8', '#123f3a'),
  },
  nikorin: {
    id: 'nikorin', name: 'ニコリン', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'あたまの たまが 2こ ゆれる。ニコッと すると 2ばい ひかる。',
    palette: pal('#ffe9a8', '#fffdf2', '#ff9f43', '#6ac6ff', '#4a3518'),
    shiny: pal('#a8e6ff', '#f4fdff', '#ff7eb6', '#ffe66d', '#23305c'),
  },
  futagon: {
    id: 'futagon', name: 'フタゴン', type: 'みず', kind: 'wild',
    rarity: 2, roles: [{ kind: 'hp', level: 2 }],
    desc: 'いつも 2ひきで いっしょ。ふたごの はまで かげも 2つ。',
    palette: pal('#6fb6ff', '#f2f8ff', '#3f6fe0', '#ffd0e6', '#1f2a5c'),
    shiny: pal('#ffa8c8', '#fff4f8', '#e0558a', '#bfeeff', '#5a2348'),
  },
  twindora: {
    id: 'twindora', name: 'ツインドラ', type: 'みず', kind: 'wild',
    rarity: 3, roles: [{ kind: 'atk', level: 3 }, { kind: 'def', level: 1 }],
    desc: '2ほんの つので おおなみを よぶ まぼろしの りゅう。2つの うみを いききする。',
    palette: pal('#3f8fe8', '#eaf6ff', '#ffd23f', '#9ff3ff', '#142452'),
    shiny: pal('#8a5cd6', '#f3ecff', '#ff9a5a', '#ffd0e6', '#24144a'),
  },
  nijikurage: {
    id: 'nijikurage', name: 'ニジクラゲ', type: 'ひかり', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'sp', level: 1 }],
    desc: '2ほんの リボンを なびかせる まぼろしの くらげ。よるの うみに にじを かける。',
    palette: pal('#ffc2e2', '#fffafd', '#ff8fc7', '#9be7ff', '#4a2a5c'),
    shiny: pal('#b8f0d0', '#f6fff9', '#3fd0a8', '#ffe066', '#1d4a3c'),
  },
  nicchi: {
    id: 'nicchi', name: 'ニッチ', type: 'みず', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '2のしまの ぬし。かんむりの 2つの しずくと おなかの 9この ほうせきが 2のだんの あかし。',
    palette: pal('#3f9be0', '#fff2c8', '#7fe0ff', '#ff8fb4', '#142a52'),
    shiny: pal('#9a6be0', '#fff2e0', '#ffd0f0', '#ffe066', '#2a1452'),
  },

  /* ═════ 10のしま（ほのお・じゅうじゅう かざん）: 数字モチーフは「10」 ═════ */
  hinokon: {
    id: 'hinokon', name: 'ヒノコン', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'ひのこを 10こ つれている。10、20、30と とびはねる。',
    palette: pal('#ff9a4a', '#fff0d0', '#ffd23f', '#e8452c', '#4a2030'),
    shiny: pal('#7fa8ff', '#f2f6ff', '#9ff3ff', '#3653c9', '#1f2452'),
  },
  tenten: {
    id: 'tenten', name: 'テンテン', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'おなかの てんが 5こ と 5こで 10こ。かぞえると あたたかい。',
    palette: pal('#ff7a5a', '#fff3e0', '#5a3048', '#ffd23f', '#3a1a2a'),
    shiny: pal('#ffd95a', '#fffbe6', '#b85a1a', '#ff7b54', '#4a3010'),
  },
  togeju: {
    id: 'togeju', name: 'トゲジュウ', type: 'やみ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'せなかの とげは ぴったり 10ぽん。まるまると ようがんも へっちゃら。',
    palette: pal('#8a6ad8', '#f3ecff', '#5a3fb0', '#ff9a4a', '#261a4a'),
    shiny: pal('#5ac8a8', '#eefff8', '#1c8f7a', '#ffe066', '#123f3a'),
  },
  hanabin: {
    id: 'hanabin', name: 'ハナビン', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'あたまで 10この はなびが はじける。よぞらに 10の はなを さかせる。',
    palette: pal('#4a4a8c', '#e6e6ff', '#ffd23f', '#ff7ab8', '#17153a'),
    shiny: pal('#fff0c8', '#ffffff', '#ff7a59', '#6ac6ff', '#4a3518'),
  },
  magumaru: {
    id: 'magumaru', name: 'マグマル', type: 'ほのお', kind: 'wild',
    rarity: 2, roles: [{ kind: 'def', level: 2 }],
    desc: 'ちいさな かざんの すがた。てっぺんに 10の ほのおを ともす。',
    palette: pal('#b0583c', '#ffe9c7', '#ff9a2a', '#ffd23f', '#3a1a1a'),
    shiny: pal('#4a6ab0', '#e8f2ff', '#7fe0ff', '#ffffff', '#141f42'),
  },
  tenryu: {
    id: 'tenryu', name: 'テンリュウ', type: 'ほのお', kind: 'wild',
    rarity: 3, roles: [{ kind: 'atk', level: 3 }, { kind: 'sp', level: 1 }],
    desc: 'おなかに 10の ほしを もつ まぼろしの りゅう。かざんの うえを 10しゅう する。',
    palette: pal('#e8452c', '#fff0c9', '#ffd23f', '#ff9a4a', '#3a1020'),
    shiny: pal('#2d8c6a', '#e6fff2', '#ffe066', '#9ff3ff', '#0d3828'),
  },
  juuou: {
    id: 'juuou', name: 'ジュウオウ', type: 'ほのお', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'def', level: 1 }],
    desc: '10の ほのおの たてがみを もつ まぼろしの おう。ひとこえで かざんが しずまる。',
    palette: pal('#ffc24a', '#fff7dc', '#ff6a2a', '#e8452c', '#4a2410'),
    shiny: pal('#e8e8f6', '#ffffff', '#6d9bff', '#3653c9', '#232a4a'),
  },
  jucchi: {
    id: 'jucchi', name: 'ジュッチ', type: 'ほのお', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '10のしまの ぬし。かんむりの 10の ほのおと おなかの 9この ほうせきが 10のだんの あかし。',
    palette: pal('#d8452c', '#ffe9a8', '#ffb02a', '#5a3048', '#3a1018'),
    shiny: pal('#3a5ad8', '#e8f2ff', '#7fe0ff', '#ffe066', '#101a4a'),
  },

  /* ═════ 3のしま（くさ・みつばの もり）: 数字モチーフは「3」 ═════ */
  mitsuban: {
    id: 'mitsuban', name: 'ミツバン', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'あたまに はっぱが 3まい。3、6、9と うたいながら あるく。',
    palette: pal('#a8dc6a', '#fffde0', '#3f9b3a', '#ffe066', '#2f3b2a'),
    shiny: pal('#ffb7a8', '#fff6f0', '#e0553a', '#8fe3ff', '#5a2a20'),
  },
  sankaku: {
    id: 'sankaku', name: 'サンカク', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'あたまの とげが 3ぼん。つつくと 3かい はねかえる。',
    palette: pal('#6ac88a', '#f0fff4', '#2f8f5a', '#ff9a4a', '#1d4030'),
    shiny: pal('#d0a0ff', '#faf2ff', '#8a4fd6', '#ffe066', '#3a1f5c'),
  },
  sankino: {
    id: 'sankino', name: 'サンキノ', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'かさの まるが 3こ。あめの ひは 3びきで ならんで あまやどり。',
    palette: pal('#ff8f8f', '#fff6e6', '#fffaf0', '#c9552a', '#5a2a2a'),
    shiny: pal('#8fb8ff', '#f4f8ff', '#fffaf0', '#3f6fe0', '#232a5c'),
  },
  mitsuboshi: {
    id: 'mitsuboshi', name: 'ミツボシ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: '3つの ほしを つれた もりの あかり。3つ ならぶと みちを てらす。',
    palette: pal('#d8f0ff', '#ffffff', '#ffd23f', '#9be7ff', '#2a3a5c'),
    shiny: pal('#ffe0f0', '#ffffff', '#ff8fc7', '#ffe066', '#5a2a4a'),
  },
  sanbiko: {
    id: 'sanbiko', name: 'サンビコ', type: 'くさ', kind: 'wild',
    rarity: 2, roles: [{ kind: 'atk', level: 2 }],
    desc: 'しっぽが 3ぼんの きつね。3ぼん そろえて ふると かぜが おきる。',
    palette: pal('#ffb85a', '#fff8e6', '#58b85c', '#ff8fb4', '#4a3018'),
    shiny: pal('#e8e8f6', '#ffffff', '#6d9bff', '#ffd0e6', '#2a2a4a'),
  },
  kuroban: {
    id: 'kuroban', name: 'クローバン', type: 'くさ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'def', level: 1 }],
    desc: '3まいの みつばを せおう まぼろしの ようせい。であえた 子に しあわせを 3つ くれる。',
    palette: pal('#fff6d8', '#ffffff', '#4fbf5a', '#ff8fb4', '#2a4a2a'),
    shiny: pal('#fff0f8', '#ffffff', '#ffd23f', '#9be7ff', '#5a4a18'),
  },
  mitsuhane: {
    id: 'mitsuhane', name: 'ミツハネ', type: 'やみ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'atk', level: 1 }],
    desc: 'あたまに 3まいの はねを もつ まぼろしの ふくろう。よるの もりを 3かい まわって みまもる。',
    palette: pal('#5a4a9c', '#f6eedd', '#ffd23f', '#9be7ff', '#1c1440'),
    shiny: pal('#c8553a', '#fff3e0', '#fff3a8', '#ffd0e6', '#4a1820'),
  },
  sacchi: {
    id: 'sacchi', name: 'サッチ', type: 'くさ', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '3のしまの ぬし。かんむりの 3まいの みつばと おなかの 9この ほうせきが 3のだんの あかし。',
    palette: pal('#3f9e8a', '#fff2c0', '#7fd858', '#ffb347', '#123a36'),
    shiny: pal('#d85a8a', '#fff2e6', '#ffd23f', '#9be7ff', '#4a1430'),
  },

  /* ═════ 4のしま（みず・しずかな みずうみ）: 数字モチーフは「4・よつば・しかく」 ═════ */
  shikakun: {
    id: 'shikakun', name: 'シカクン', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'おなかに しかくが 4つ。4、8、12と みずうみを ぷかぷか。',
    palette: pal('#5fbbe8', '#eefaff', '#2a7fd0', '#9ef0ff', '#1b315e'),
    shiny: pal('#ff98b6', '#fff2f7', '#d8458a', '#ffe38a', '#521a3d'),
  },
  yotsuhire: {
    id: 'yotsuhire', name: 'ヨツヒレ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: '4まいの ヒレで スイスイ およぐ。みずうみの はやおよぎ チャンピオン。',
    palette: pal('#42a8e8', '#edf9ff', '#ff925c', '#ffe066', '#182b5c'),
    shiny: pal('#45c9b0', '#ecfffa', '#ff70a0', '#fff39a', '#12403a'),
  },
  yotsuba: {
    id: 'yotsuba', name: 'ヨツバン', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'あたまに よつばが 4まい。みずべで みつけると ラッキー。',
    palette: pal('#85d664', '#f6ffe8', '#339954', '#ffd23f', '#214228'),
    shiny: pal('#ffbe6b', '#fff8eb', '#e0603a', '#8fe3ff', '#4d2b18'),
  },
  shizuyon: {
    id: 'shizuyon', name: 'シズヨン', type: 'みず', kind: 'wild',
    rarity: 2, roles: [{ kind: 'hp', level: 2 }],
    desc: '4つの しずくが まわりを まわる。しずかな みなもを つつむ 子。',
    palette: pal('#62c4ff', '#f2fcff', '#2579d6', '#b8f2ff', '#1a2f63'),
    shiny: pal('#bfa3ff', '#f9f5ff', '#7b4ad8', '#ffcce8', '#2d1e5c'),
  },
  yotsuboshi: {
    id: 'yotsuboshi', name: 'ヨツボシ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'みずうみに うつる 4つの ほし。よるになると キラキラ ゆれる。',
    palette: pal('#fff09e', '#fffdf2', '#ffad3b', '#7ad9ff', '#4a3216'),
    shiny: pal('#b8dcff', '#f5faff', '#ff7eb6', '#ffe86b', '#202d5e'),
  },
  suishou: {
    id: 'suishou', name: 'スイショウ', type: 'みず', kind: 'wild',
    rarity: 3, roles: [{ kind: 'def', level: 3 }, { kind: 'atk', level: 1 }],
    desc: '4つの しかくい みずのかがみを あやつる まぼろしの りゅう。',
    palette: pal('#3b98eb', '#eaf7ff', '#80ecff', '#ffd23f', '#132454'),
    shiny: pal('#2ec4a6', '#eafffa', '#ff9ec4', '#ffe878', '#0d3d35'),
  },
  yotsuhime: {
    id: 'yotsuhime', name: 'ヨツヒメ', type: 'くさ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'sp', level: 1 }],
    desc: '4まいの よつばを まとった まぼろしの ようせい。みずうみの まもりがみ。',
    palette: pal('#b9eb9e', '#ffffff', '#3ea65b', '#ff8fb4', '#1f422b'),
    shiny: pal('#ffd4e5', '#fffaff', '#ff6fa5', '#ffe066', '#521f42'),
  },
  yocchi: {
    id: 'yocchi', name: 'ヨッチ', type: 'みず', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '4のしまの ぬし。かんむりの 4まいの よつばと おなかの 9この ほうせきが 4のだんの あかし。',
    palette: pal('#348fe0', '#ebf9ff', '#62d99a', '#ffd23f', '#132752'),
    shiny: pal('#9c5ee0', '#f6efff', '#6be0ff', '#ff98b6', '#28134f'),
  },

  /* ═════ 6のしま（ほのお・ろっかく どうくつ）: 数字モチーフは「6・ろっかく・はちのす」 ═════ */
  rokkun: {
    id: 'rokkun', name: 'ロックン', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'おなかに 6この ろっかっけい。6、12、18と どうくつで ひびく。',
    palette: pal('#ff8547', '#fff2da', '#e0422b', '#ffd23f', '#4a1d2a'),
    shiny: pal('#6b95ff', '#f0f5ff', '#3252c8', '#9cf3ff', '#1b2052'),
  },
  hachino: {
    id: 'hachino', name: 'ハチノ', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'あたまに 6この ろっかく つのが ある。あつい はちみつが だいすき。',
    palette: pal('#ffab3d', '#fff6dc', '#f05a28', '#ffe366', '#4a2614'),
    shiny: pal('#7be0d0', '#eefffb', '#26948c', '#ffe066', '#163d3a'),
  },
  rokumushi: {
    id: 'rokumushi', name: 'ロクムシ', type: 'やみ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'かさに 6この はちのす もよう。どうくつの すみで ぽかぽか ねむる。',
    palette: pal('#8d6be0', '#f4edff', '#ff9447', '#ffd23f', '#2b1b4f'),
    shiny: pal('#ff8fb4', '#fff2f7', '#58b89a', '#fff3a8', '#4f1e38'),
  },
  hachibon: {
    id: 'hachibon', name: 'ハチボン', type: 'ほのお', kind: 'wild',
    rarity: 2, roles: [{ kind: 'atk', level: 2 }],
    desc: '6つの はちのすを まとった ほのおの はち。あつあつの パンチが とくい。',
    palette: pal('#ff9130', '#fff4d4', '#ffd23f', '#e8452c', '#4a2210'),
    shiny: pal('#54b8ff', '#eff8ff', '#9ff3ff', '#ff7aa8', '#172752'),
  },
  rokkou: {
    id: 'rokkou', name: 'ロッコウ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: '6つの ろっかく すいしょうが うかぶ。どうくつを あかるく てらす。',
    palette: pal('#ffe070', '#fffdf0', '#ff8c3a', '#8ce6ff', '#4a3014'),
    shiny: pal('#c2b8ff', '#f7f5ff', '#6de6ff', '#ffd23f', '#251e57'),
  },
  heksagon: {
    id: 'heksagon', name: 'ヘキサゴン', type: 'ほのお', kind: 'wild',
    rarity: 3, roles: [{ kind: 'def', level: 3 }, { kind: 'sp', level: 1 }],
    desc: '6つの ろっかく よろいを もつ まぼろしの きし。ようがんでも びくとも しない。',
    palette: pal('#e8492e', '#fff0d0', '#ffb830', '#ff823a', '#3a1020'),
    shiny: pal('#3468d6', '#ebf3ff', '#9ff3ff', '#ffd23f', '#10184a'),
  },
  yamiroku: {
    id: 'yamiroku', name: 'ヤミロク', type: 'やみ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'def', level: 1 }],
    desc: 'どうくつの おくで 6つの ほのおを あやつる まぼろしの ゆうれい。',
    palette: pal('#624ac9', '#f2ebff', '#ff8a3c', '#ffd23f', '#20134a'),
    shiny: pal('#d64572', '#fff0f4', '#9ff3ff', '#ffe066', '#4a1228'),
  },
  rocchi: {
    id: 'rocchi', name: 'ロッチ', type: 'ほのお', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '6のしまの ぬし。かんむりの 6この ろっかくすいしょうと おなかの 9この ほうせきが 6のだんの あかし。',
    palette: pal('#e04d2a', '#ffeec2', '#ffb838', '#8a346e', '#3a121c'),
    shiny: pal('#2f6ae0', '#ebf4ff', '#8ae6ff', '#ffd23f', '#121c4a'),
  },

  /* ═════ 7のしま（くさ・なないろ はなぞの）: 数字モチーフは「7・なないろ・ななつぼし」 ═════ */
  nanatama: {
    id: 'nanatama', name: 'ナナタマ', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'おなかに 7つの こばな。7、14、21と はなぞのを おさんぽ。',
    palette: pal('#8cd656', '#fffbe6', '#ff82b8', '#ffd23f', '#274225'),
    shiny: pal('#7ec8ff', '#f2faff', '#ffa86b', '#fff39a', '#1d3659'),
  },
  nanaten: {
    id: 'nanaten', name: 'ナナテン', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'かさに 7つの ほしを もつ てんとう きのこ。なないろの つゆが だいすき。',
    palette: pal('#ff736b', '#fff9e6', '#ffd23f', '#65c466', '#4a2028'),
    shiny: pal('#62c4ff', '#f5fcff', '#fff3a8', '#ff8fb4', '#1d3257'),
  },
  nanahane: {
    id: 'nanahane', name: 'ナナハネ', type: 'くさ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'あたまに 7まいの はなびら。かぜが ふくと くるくる まわる。',
    palette: pal('#74cf7a', '#f4ffea', '#ff8fb4', '#ffd23f', '#21422c'),
    shiny: pal('#c4a3ff', '#faf6ff', '#ffba52', '#8fe3ff', '#312159'),
  },
  nanairo: {
    id: 'nanairo', name: 'ナナイロ', type: 'くさ', kind: 'wild',
    rarity: 2, roles: [{ kind: 'hp', level: 2 }],
    desc: '7まいの なないろ はなびらを ひらく。はなぞのの にんきもの。',
    palette: pal('#a8e070', '#ffffff', '#ff7fb8', '#ffd23f', '#264226'),
    shiny: pal('#ffe08c', '#fffdf2', '#70c2ff', '#ff7eb6', '#4a3316'),
  },
  nanahoshi: {
    id: 'nanahoshi', name: 'ナナホシ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'ななつぼしを あたまに のせた ほしの こ。よぞらを 7かいで めぐる。',
    palette: pal('#ffe680', '#fffef2', '#ffaa38', '#9be7ff', '#4a3418'),
    shiny: pal('#9cc8ff', '#f4f9ff', '#ff8fb4', '#ffe86b', '#202d5c'),
  },
  nijihanako: {
    id: 'nijihanako', name: 'ニジハナ', type: 'くさ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'hp', level: 3 }, { kind: 'def', level: 1 }],
    desc: '7まいの にじの はなびらが まう まぼろしの せいれい。はなぞのに にじを さかせる。',
    palette: pal('#8ee079', '#fffdf0', '#ff75b0', '#6ac6ff', '#21422e'),
    shiny: pal('#ffd0e8', '#ffffff', '#ffd23f', '#9be7ff', '#522248'),
  },
  hokuto: {
    id: 'hokuto', name: 'ホクトン', type: 'ひかり', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'hp', level: 1 }],
    desc: 'ななつぼしの つばさで そらを かける まぼろしの ちょう。',
    palette: pal('#ffdf6e', '#ffffff', '#ff7eb6', '#72d4ff', '#3a2c5c'),
    shiny: pal('#5f6fe6', '#f2f6ff', '#ffe066', '#9ff3ff', '#1a1e4d'),
  },
  nanacchi: {
    id: 'nanacchi', name: 'ナナッチ', type: 'くさ', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '7のしまの ぬし。かんむりの 7つの はなと おなかの 9この ほうせきが 7のだんの あかし。',
    palette: pal('#52ba68', '#fff8d4', '#ff7eb6', '#ffd23f', '#193d26'),
    shiny: pal('#d86ca8', '#fff4f9', '#ffd23f', '#8ce6ff', '#4a183a'),
  },

  /* ═════ 8のしま（みず・はっぽんあしの うみ）: 数字モチーフは「8・はっぽんあし」 ═════ */
  takohachi: {
    id: 'takohachi', name: 'タコハチ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'はっぽんあしで 8、16、24と おどる タコの こ。くちばしが チャームポイント。',
    palette: pal('#ff7b7b', '#fff1ec', '#e04252', '#ffd23f', '#521c2c'),
    shiny: pal('#5cd6c4', '#eefffc', '#209e8d', '#ffe066', '#143d38'),
  },
  ikahachi: {
    id: 'ikahachi', name: 'イカハチ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: 'とんがり あたまの 8ほんあし イカ。うみの なかを すいっと とぶ。',
    palette: pal('#62bdff', '#f2fbff', '#2a7ae0', '#b8f0ff', '#1b2d5c'),
    shiny: pal('#ffb668', '#fff8ef', '#e06040', '#fff09a', '#522618'),
  },
  awaya: {
    id: 'awaya', name: 'アワヤ', type: 'みず', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'おなかに 8つの あわもよう。かたい からで モヤモヤだまを はじく。',
    palette: pal('#58c4e8', '#effaff', '#2382c8', '#fff099', '#193459'),
    shiny: pal('#d0a3ff', '#faf5ff', '#874fd6', '#ffd0e6', '#301d57'),
  },
  kurahachi: {
    id: 'kurahachi', name: 'クラハチ', type: 'みず', kind: 'wild',
    rarity: 2, roles: [{ kind: 'def', level: 2 }],
    desc: '8ほんの あしを ゆらして およぐ くらげ。うみの まもりが じまん。',
    palette: pal('#85c2ff', '#f6fbff', '#3a84e8', '#ffc4e2', '#1d2d63'),
    shiny: pal('#82ebba', '#f2fff9', '#25a87a', '#ffe378', '#123d30'),
  },
  hatsuboshi: {
    id: 'hatsuboshi', name: 'ハツボシ', type: 'ひかり', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: 'うみの そこに ひかる 8つの ほし。しんかいを きらきら てらす。',
    palette: pal('#ffe27a', '#fffef2', '#52b8ff', '#ff94c2', '#263459'),
    shiny: pal('#a3c4ff', '#f4f8ff', '#ff8ab8', '#ffe878', '#202657'),
  },
  okutoh: {
    id: 'okutoh', name: 'オクトオー', type: 'みず', kind: 'wild',
    rarity: 3, roles: [{ kind: 'atk', level: 3 }, { kind: 'hp', level: 1 }],
    desc: '8ほんの あしで おおなみを つかむ まぼろしの うみのおう。',
    palette: pal('#2f86e6', '#eaf6ff', '#ffd23f', '#7fe6ff', '#12224f'),
    shiny: pal('#b852e0', '#faf0ff', '#ffe066', '#9ff3ff', '#2c104a'),
  },
  shinkai: {
    id: 'shinkai', name: 'シンカイ', type: 'やみ', kind: 'wild',
    rarity: 3, roles: [{ kind: 'def', level: 3 }, { kind: 'atk', level: 1 }],
    desc: 'ふかい うみに すむ まぼろしの 8つの しずく。くらい うみを みまもる。',
    palette: pal('#3a48a8', '#e8eeff', '#7fe6ff', '#ffd23f', '#121642'),
    shiny: pal('#c43b6a', '#fff0f5', '#fff3a8', '#9be7ff', '#450f26'),
  },
  hacchi: {
    id: 'hacchi', name: 'ハッチ', type: 'みず', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '8のしまの ぬし。かんむりの 8つの うみあわと おなかの 9この ほうせきが 8のだんの あかし。',
    palette: pal('#2a7fe0', '#ebf8ff', '#ff8578', '#ffd23f', '#10224f'),
    shiny: pal('#28a890', '#ebfffa', '#ff9ec4', '#ffe066', '#0d3a32'),
  },

  /* ═════ 9のしま（ほのお・きゅうびの とうげ）: 数字モチーフは「9・きゅうび」 ═════ */
  konkyu: {
    id: 'konkyu', name: 'コンキュウ', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'atk', level: 1 }],
    desc: 'しっぽが 9ほんの ちいさな きつね。9、18、27と とうげを かける。',
    palette: pal('#ff9445', '#fff3dc', '#e8452c', '#ffd23f', '#4a2018'),
    shiny: pal('#f4f4ff', '#ffffff', '#5e96ff', '#ffd23f', '#22284f'),
  },
  kudama: {
    id: 'kudama', name: 'クダマ', type: 'ほのお', kind: 'wild',
    rarity: 1, roles: [{ kind: 'hp', level: 1 }],
    desc: '9つの まがたまが ふわふわ うかぶ。とうげの みんなを あたためる。',
    palette: pal('#ff7c54', '#fff2e0', '#ffd23f', '#ff5442', '#4a1d22'),
    shiny: pal('#6bb3ff', '#f2f8ff', '#9ff3ff', '#4060d6', '#1a2352'),
  },
  kokonoe: {
    id: 'kokonoe', name: 'ココノエ', type: 'やみ', kind: 'wild',
    rarity: 1, roles: [{ kind: 'def', level: 1 }],
    desc: 'おなかに 9つの ほしを もつ とうげの おばけ。9のだんを おぼえている。',
    palette: pal('#7d63d6', '#f2ecff', '#ff9f43', '#9be7ff', '#24184a'),
    shiny: pal('#ff85a8', '#fff2f6', '#ffe066', '#9ff3ff', '#4a1630'),
  },
  kyubiko: {
    id: 'kyubiko', name: 'キュウビコ', type: 'ほのお', kind: 'wild',
    rarity: 2, roles: [{ kind: 'atk', level: 2 }],
    desc: '9ほんの ほのおの しっぽを ふる きつね。とうげを まっかに てらす。',
    palette: pal('#ff703d', '#fff0d0', '#ffd23f', '#d93626', '#42161c'),
    shiny: pal('#d8e2ff', '#ffffff', '#639cff', '#ff7eb6', '#1f2652'),
  },
  onibiku: {
    id: 'onibiku', name: 'オニビク', type: 'やみ', kind: 'wild',
    rarity: 2, roles: [{ kind: 'sp', level: 2 }],
    desc: '9つの おにびを つれた よるの とうげの みはり。あおい ほのおが きれい。',
    palette: pal('#594ac2', '#efeaff', '#62d4ff', '#ffd23f', '#1c1242'),
    shiny: pal('#e04868', '#fff0f2', '#ffe066', '#ffb7d5', '#420f22'),
  },
  kyubioh: {
    id: 'kyubioh', name: 'キュウビオ', type: 'ほのお', kind: 'wild',
    rarity: 3, roles: [{ kind: 'sp', level: 3 }, { kind: 'atk', level: 1 }],
    desc: 'おうごんの 9ほんの しっぽを ひろげる まぼろしの きつねおう。',
    palette: pal('#ffab38', '#fff8d8', '#e83d25', '#ffd94f', '#451c12'),
    shiny: pal('#eff2ff', '#ffffff', '#729eff', '#ffd23f', '#222854'),
  },
  amateru: {
    id: 'amateru', name: 'アマテル', type: 'ひかり', kind: 'wild',
    rarity: 3, roles: [{ kind: 'atk', level: 3 }, { kind: 'sp', level: 1 }],
    desc: '9つの ひかりの はねを もつ まぼろしの とり。とうげの あさひを よぶ。',
    palette: pal('#fff4c8', '#ffffff', '#ff8c38', '#ff5e5e', '#4a2614'),
    shiny: pal('#b8d6ff', '#f7fbff', '#9f7aff', '#ffd23f', '#221f54'),
  },
  kyucchi: {
    id: 'kyucchi', name: 'キュッチ', type: 'ほのお', kind: 'boss',
    roles: [{ kind: 'atk', level: 1 }, { kind: 'hp', level: 1 }, { kind: 'def', level: 1 }, { kind: 'sp', level: 1 }],
    desc: '9のしまの ぬし。かんむりの 9つの ほのおと おなかの 9この ほうせきが 9のだんの あかし。',
    palette: pal('#e64528', '#fff0c2', '#ffc636', '#ff8438', '#3d1014'),
    shiny: pal('#4f62d8', '#eef3ff', '#9ff3ff', '#ffd23f', '#14184a'),
  },
  /* ═════ ★4 でんせつ（がったい しんか だけで あえる。むねに「×」の しるし） ═════ */
  gurenoh: {
    id: 'gurenoh', name: 'グレンオー', type: 'ほのお', kind: 'legend',
    rarity: 4, roles: [{ kind: 'sp', level: 4 }, { kind: 'atk', level: 3 }],
    desc: 'ほのおの つばさで そらを こがす でんせつの りゅうおう。むねの ×の しるしが もえると ひっさつわざが とまらない。',
    palette: pal('#e8352c', '#fff0c9', '#ffd23f', '#ff8a2a', '#3a0f1e'),
    shiny: pal('#2b3aa8', '#e6f0ff', '#9ff3ff', '#7d6bff', '#0b0f33'),
  },
  uzumaking: {
    id: 'uzumaking', name: 'ウズマキング', type: 'みず', kind: 'legend',
    rarity: 4, roles: [{ kind: 'atk', level: 4 }, { kind: 'def', level: 3 }],
    desc: 'うずまきの うみを おさめる でんせつの うみへび。ほこを ひとふり すれば おおなみが おこる。',
    palette: pal('#2f7fe0', '#eaf6ff', '#ffd23f', '#7fe0ff', '#10204a'),
    shiny: pal('#1fa88f', '#ecfff8', '#ff9ec4', '#c8fff0', '#0c3a34'),
  },
  daijuoh: {
    id: 'daijuoh', name: 'ダイジュオー', type: 'くさ', kind: 'legend',
    rarity: 4, roles: [{ kind: 'def', level: 4 }, { kind: 'hp', level: 3 }],
    desc: 'えだの つのに はなを さかせる でんせつの もりの ぬし。あるいた あとには めが でる。',
    palette: pal('#4fae5a', '#fff6d8', '#ffd23f', '#ff8fb4', '#173a24'),
    shiny: pal('#e8a03c', '#fff7e0', '#fffaf0', '#c0452a', '#4a2a10'),
  },
  sunraio: {
    id: 'sunraio', name: 'サンライオ', type: 'ひかり', kind: 'legend',
    rarity: 4, roles: [{ kind: 'hp', level: 4 }, { kind: 'sp', level: 3 }],
    desc: 'たいようの たてがみを もつ でんせつの ライオン。ほえると くもが はれて みんな げんきに なる。',
    palette: pal('#ffd24a', '#fffbe8', '#ff8a2a', '#ff5d5d', '#4a2a10'),
    shiny: pal('#f2f2ff', '#ffffff', '#6ac6ff', '#c07bff', '#2a2a5c'),
  },
  tsukikagerou: {
    id: 'tsukikagerou', name: 'ツキカゲロウ', type: 'やみ', kind: 'legend',
    rarity: 4, roles: [{ kind: 'atk', level: 4 }, { kind: 'sp', level: 3 }],
    desc: 'みかづきの きばを もつ でんせつの おおかみ。つきの かげから かげへ おとも なく かける。',
    palette: pal('#4a3fa8', '#efeaff', '#ffe066', '#9be7ff', '#150f3a'),
    shiny: pal('#c8324f', '#fff0f0', '#fff3a8', '#ffb7d5', '#3a0a18'),
  },
  kagaribi: {
    id: 'kagaribi', name: 'カガリビオウ', type: 'ほのお', kind: 'legend',
    rarity: 4, roles: [{ kind: 'sp', level: 4 }, { kind: 'atk', level: 3 }],
    desc: '9ほんの ほのおを ともし、とうげの よるみちを てらす。',
    palette: pal('#f06432', '#fff0bd', '#c72a46', '#ffd652', '#49202b'),
    shiny: pal('#5269e2', '#edfaff', '#82edff', '#ceb3ff', '#181c48'),
  },
  minamigami: {
    id: 'minamigami', name: 'ミナミガミ', type: 'みず', kind: 'legend',
    rarity: 4, roles: [{ kind: 'atk', level: 4 }, { kind: 'def', level: 3 }],
    desc: 'かがみの ひれに しまを うつす。なみの おとで あいずを おくる。',
    palette: pal('#33b7d7', '#e5fffb', '#2872c1', '#ffdf78', '#123953'),
    shiny: pal('#ba66b8', '#fff1fc', '#6547bb', '#fbe578', '#48284f'),
  },
  futabamori: {
    id: 'futabamori', name: 'フタバモリ', type: 'くさ', kind: 'legend',
    rarity: 4, roles: [{ kind: 'def', level: 4 }, { kind: 'hp', level: 3 }],
    desc: 'よつばの かさで ちいさな なかまを あめから まもる。',
    palette: pal('#61ad64', '#fff1d1', '#237b61', '#ffb774', '#233a29'),
    shiny: pal('#d98969', '#fff9eb', '#8d454a', '#9fdfdf', '#572d32'),
  },
  hoshiori: {
    id: 'hoshiori', name: 'ホシオリ', type: 'ひかり', kind: 'legend',
    rarity: 4, roles: [{ kind: 'hp', level: 4 }, { kind: 'sp', level: 3 }],
    desc: '7つの ほしの いとを つないで、よぞらに はしを かける。',
    palette: pal('#fcce5d', '#fffcdf', '#f39b49', '#ec78a4', '#533423'),
    shiny: pal('#97beef', '#f6fffe', '#7477d9', '#92f7d6', '#293564'),
  },
  yorunagi: {
    id: 'yorunagi', name: 'ヨルナギ', type: 'やみ', kind: 'legend',
    rarity: 4, roles: [{ kind: 'atk', level: 4 }, { kind: 'sp', level: 3 }],
    desc: 'くらい たにに まいおり、なきごえで かぜを しずめる。',
    palette: pal('#6e5da8', '#f1e9ff', '#373879', '#8fe3d2', '#292042'),
    shiny: pal('#b04d58', '#fff2e6', '#711c49', '#ffc783', '#4a192c'),
  },
  honootori: {
    id: 'honootori', name: 'ホノオトリ', type: 'ほのお', kind: 'myth',
    rarity: 5, roles: [{ kind: 'atk', level: 5 }, { kind: 'sp', level: 4 }],
    desc: 'あさやけの ひを はこぶ とり。はばたくと くもが あかく そまる。',
    palette: pal('#ff6434', '#fff4c8', '#b7324b', '#ffc345', '#4c202c'),
    shiny: pal('#6d81ed', '#f2ffff', '#4745ac', '#7ffff1', '#1c234e'),
  },
  shionami: {
    id: 'shionami', name: 'シオナミ', type: 'みず', kind: 'myth',
    rarity: 5, roles: [{ kind: 'hp', level: 5 }, { kind: 'def', level: 4 }],
    desc: 'おおうみを およぐ くじら。せなかの ふんすいで にじを つくる。',
    palette: pal('#57bad8', '#e8fffb', '#2965ae', '#90f6d6', '#193754'),
    shiny: pal('#e086ae', '#fff5eb', '#9d5294', '#ffdb8f', '#513046'),
  },
  morinushi: {
    id: 'morinushi', name: 'モリノミコ', type: 'くさ', kind: 'myth',
    rarity: 5, roles: [{ kind: 'def', level: 5 }, { kind: 'hp', level: 4 }],
    desc: 'ねむっていた たねを おこす。つのに はるの はなが さく。',
    palette: pal('#57b878', '#ffefd9', '#246d55', '#ff9eab', '#213c34'),
    shiny: pal('#ca994b', '#fff8df', '#b95b55', '#9fe6ff', '#4b2d30'),
  },
  akebono: {
    id: 'akebono', name: 'アケボノ', type: 'ひかり', kind: 'myth',
    rarity: 5, roles: [{ kind: 'sp', level: 5 }, { kind: 'atk', level: 4 }],
    desc: 'たいようと つきが であう とき、そらの いろを ぬりかえる。',
    palette: pal('#f6d071', '#fff8ec', '#6354aa', '#ee908b', '#352746'),
    shiny: pal('#a5c8f7', '#f8ffff', '#af5183', '#8ce6c6', '#32274f'),
  },
  kukunokami: {
    id: 'kukunokami', name: 'ククノカミ', type: 'ひかり', kind: 'myth',
    rarity: 5, roles: [{ kind: 'hp', level: 5 }, { kind: 'sp', level: 4 }],
    desc: '90の こたえを みまもる かけモン。むねの 9つの たまは がんばりの しるし。',
    palette: pal('#ac9ae6', '#fffde8', '#596fca', '#ffd16f', '#302653'),
    shiny: pal('#59bca5', '#f7ffee', '#37798d', '#ffa8b5', '#173c4c'),
  },
};

export interface PartnerLine {
  key: PartnerKey;
  type: MonType;
  /** [1ばんめの すがた, しんかした すがた] */
  forms: readonly [string, string, string];
  catchcopy: string;
}

export const PARTNERS: Record<PartnerKey, PartnerLine> = {
  fire: { key: 'fire', type: 'ほのお', forms: ['homuri', 'homurao', 'homuraga'], catchcopy: 'げんき いっぱい！' },
  water: { key: 'water', type: 'みず', forms: ['shizupi', 'shizuryu', 'shizurain'], catchcopy: 'のんびり やさしい' },
  grass: { key: 'grass', type: 'くさ', forms: ['happan', 'moripan', 'morihana'], catchcopy: 'ほんわか ちからもち' },
};

export const PARTNER_KEYS: PartnerKey[] = ['fire', 'water', 'grass'];

/** 5のしまの やせいモン（★1 5ひき・★2 4ひき・★3 3ひき）。 */
export const WILD_5 = [
  'hitoden', 'tebukuron', 'hanago', 'chikutan', 'tentogo',
  'koinobon', 'sakukon', 'gokakun', 'goennya',
  'ryusei', 'nijipega', 'mikazukin',
] as const;

/** 新しい しまの やせいモン（しまごとに ★1 3ひき・★2 2ひき・★3 2ひき）。 */
export const WILD_1 = ['hitotsume', 'hitoha', 'potsun', 'pikaichi', 'ikkaku', 'suginoo', 'ichibanboshi'] as const;
export const WILD_2 = ['futahire', 'awaniko', 'kanini', 'nikorin', 'futagon', 'twindora', 'nijikurage'] as const;
export const WILD_10 = ['hinokon', 'tenten', 'togeju', 'hanabin', 'magumaru', 'tenryu', 'juuou'] as const;
export const WILD_3 = ['mitsuban', 'sankaku', 'sankino', 'mitsuboshi', 'sanbiko', 'kuroban', 'mitsuhane'] as const;
export const WILD_4 = ['shikakun', 'yotsuhire', 'yotsuba', 'shizuyon', 'yotsuboshi', 'suishou', 'yotsuhime'] as const;
export const WILD_6 = ['rokkun', 'hachino', 'rokumushi', 'hachibon', 'rokkou', 'heksagon', 'yamiroku'] as const;
export const WILD_7 = ['nanatama', 'nanaten', 'nanahane', 'nanairo', 'nanahoshi', 'nijihanako', 'hokuto'] as const;
export const WILD_8 = ['takohachi', 'ikahachi', 'awaya', 'kurahachi', 'hatsuboshi', 'okutoh', 'shinkai'] as const;
export const WILD_9 = ['konkyu', 'kudama', 'kokonoe', 'kyubiko', 'onibiku', 'kyubioh', 'amateru'] as const;

/** あそべる しま（だん）ごとの やせいモン と ぬし。 */
export const ISLAND_MONS: Readonly<Record<number, { wildIds: readonly string[]; bossId: string }>> = {
  1: { wildIds: WILD_1, bossId: 'icchi' },
  5: { wildIds: WILD_5, bossId: 'gotchi' },
  2: { wildIds: WILD_2, bossId: 'nicchi' },
  10: { wildIds: WILD_10, bossId: 'jucchi' },
  3: { wildIds: WILD_3, bossId: 'sacchi' },
  4: { wildIds: WILD_4, bossId: 'yocchi' },
  6: { wildIds: WILD_6, bossId: 'rocchi' },
  7: { wildIds: WILD_7, bossId: 'nanacchi' },
  8: { wildIds: WILD_8, bossId: 'hacchi' },
  9: { wildIds: WILD_9, bossId: 'kyucchi' },
  ...CONTINENT_ROSTER,
};

/** やせいモン ぜんぶ（5のしまの 12ひきが 先。ドロップ・ガチャ・がったいの 対象）。 */
export const WILD_IDS: readonly string[] = [
  ...WILD_5, ...WILD_1, ...WILD_2, ...WILD_10, ...WILD_3,
  ...WILD_4, ...WILD_6, ...WILD_7, ...WILD_8, ...WILD_9,
  ...CONTINENT_ISLANDS.flatMap((island) => island.wild.map(([id]) => id)),
];

/** ★4 でんせつ（2世代、各世代は ほのお・みず・くさ・ひかり・やみ の じゅん）。がったい しんか だけで あえる。ガチャ・ドロップ・てきには 出ない。 */
export const LEGEND_IDS: readonly string[] = ['gurenoh', 'uzumaking', 'daijuoh', 'sunraio', 'tsukikagerou',
  'kagaribi', 'minamigami', 'futabamori', 'hoshiori', 'yorunagi', ...CONTINENT_ISLANDS.map((island) => island.legendId)];

export const MYTH_IDS = ['honootori', 'shionami', 'morinushi', 'akebono', 'kukunokami', ...CONTINENT_ISLANDS.map((island) => island.kiwamiId)] as const;

export function isMythId(id: string): boolean {
  return rarityOf(id) === 5;
}

export function isLegendId(id: string): boolean {
  return LEGEND_IDS.includes(id);
}

/** その ぞくせいの 第1世代の でんせつ。 */
export function legendOfType(type: MonType): string {
  return LEGEND_IDS.find((id) => MONS[id].type === type) ?? LEGEND_IDS[0];
}

export function rarityOf(id: string): Rarity {
  return MONS[id]?.rarity ?? 1;
}

/** やせいの レア度（★1〜★3）。ガチャ・ドロップ・てきの つよさ用（でんせつは 出ないが、★3 として あつかう）。 */
export function wildRarityOf(id: string): WildRarity {
  const r = rarityOf(id);
  return r >= 3 ? 3 : (r as WildRarity);
}

export function rolesOf(id: string): Role[] {
  return MONS[id]?.roles ?? [];
}

/** 5のしまの ぬし（さいしょに できた ぬし）。 */
export const BOSS_ID = 'gotchi';

/** ぬし ぜんぶ（しまの 順番）。 */
export const BOSS_IDS: readonly string[] = ['icchi', 'gotchi', 'nicchi', 'jucchi', 'sacchi', 'yocchi', 'rocchi', 'nanacchi', 'hacchi', 'kyucchi', ...CONTINENT_ISLANDS.map((island) => island.bossId)];

export function isBossId(id: string): boolean {
  return BOSS_IDS.includes(id);
}

/** ずかんに のる かず（あいぼう 1 ＋ ぬし ＋ やせい ＋ でんせつ）。 */
export const ZUKAN_TOTAL = WILD_IDS.length + BOSS_IDS.length + LEGEND_IDS.length + MYTH_IDS.length + 1;

/** ぬしの ほうせき9この色（だん×1〜だん×9）。 */
export const GEM_COLORS = ['#ff5d5d', '#ff9f43', '#ffd23f', '#7bd86a', '#3fd0c9', '#4dc3ff', '#7d8bff', '#c07bff', '#ff7ad1'];

export function partnerMonId(key: PartnerKey, stage: PartnerStage): string {
  return PARTNERS[key].forms[stage - 1];
}

export function typeOf(id: string): MonType {
  return MONS[id]?.type ?? 'ひかり';
}

/**
 * がったい しんかの 行き先（ベース → しんか後）。★1 → ★2 → ★3 → ★4 でんせつ。
 * ★3 は 同じ ぞくせいの でんせつに しんかする。でんせつ と ぬしは これ以上 しんかしない。
 * - そらを とぶ子: テントゴ・ヒトデン → コイノボン → リュウセイ（こいが たきを のぼって りゅうに なる）
 * - はなの子: ハナゴ → サクコン → ニジペガ
 * - よるの子: テブクロン → ゴカクン → ミカヅキン
 * - ひかりの子: チクタン → ゴエンニャ → ニジペガ
 */
export const EVOLVES_TO: Readonly<Record<string, string>> = {
  ...CONTINENT_EVOLUTIONS,
  hitoden: 'koinobon',
  tentogo: 'koinobon',
  hanago: 'sakukon',
  tebukuron: 'gokakun',
  chikutan: 'goennya',
  koinobon: 'ryusei',
  sakukon: 'nijipega',
  goennya: 'nijipega',
  gokakun: 'mikazukin',
  // 1のしま: はっぱの子 → つのの子 → 1ぽんすぎ ／ めと まるの子 → ほしの子 → いちばんぼし
  hitoha: 'ikkaku',
  hitotsume: 'pikaichi',
  potsun: 'pikaichi',
  ikkaku: 'suginoo',
  pikaichi: 'ichibanboshi',
  // 2のしま: ひれと はさみの子 → ふたご → ツインの りゅう ／ あわの子 → にこにこ → にじの くらげ
  futahire: 'futagon',
  kanini: 'futagon',
  awaniko: 'nikorin',
  futagon: 'twindora',
  nikorin: 'nijikurage',
  // 10のしま: ひのこと てんの子 → はなび → ほのおの おう ／ とげの子 → かざん → 10の ほしの りゅう
  hinokon: 'hanabin',
  tenten: 'hanabin',
  togeju: 'magumaru',
  hanabin: 'juuou',
  magumaru: 'tenryu',
  // 3のしま: はっぱと とげの子 → 3ぼんしっぽ → みつばの ようせい ／ きのこの子 → 3つぼし → 3まいばね
  mitsuban: 'sanbiko',
  sankaku: 'sanbiko',
  sankino: 'mitsuboshi',
  sanbiko: 'kuroban',
  mitsuboshi: 'mitsuhane',
  // 4のしま: しかくと ひれの子 → しずく → みずのかがみりゅう ／ よつばの子 → よつぼし → よつばの ようせい
  shikakun: 'shizuyon',
  yotsuhire: 'shizuyon',
  yotsuba: 'yotsuboshi',
  shizuyon: 'suishou',
  yotsuboshi: 'yotsuhime',
  // 6のしま: ろっかくと はちの子 → はちのす → ろっかくきし ／ むしの子 → ろっこう → やみろく
  rokkun: 'hachibon',
  hachino: 'hachibon',
  rokumushi: 'rokkou',
  hachibon: 'heksagon',
  rokkou: 'yamiroku',
  // 7のしま: たまと はねの子 → なないろ → にじはな ／ てんとうきのこ → ななほし → ななつぼしちょう
  nanatama: 'nanairo',
  nanahane: 'nanairo',
  nanaten: 'nanahoshi',
  nanairo: 'nijihanako',
  nanahoshi: 'hokuto',
  // 8のしま: たこと あわの子 → くらげ → うみのおう ／ いかの子 → はつぼし → しんかい
  takohachi: 'kurahachi',
  awaya: 'kurahachi',
  ikahachi: 'hatsuboshi',
  kurahachi: 'okutoh',
  hatsuboshi: 'shinkai',
  // 9のしま: きつねと くだまの子 → きゅうびこ → きゅうびおう ／ ここノえ → おにび → あまてる
  konkyu: 'kyubiko',
  kudama: 'kyubiko',
  kokonoe: 'onibiku',
  kyubiko: 'kyubioh',
  onibiku: 'amateru',
  // ★3 → ★4 でんせつ（同じ ぞくせいの でんせつへ）
  ryusei: 'gurenoh',
  tenryu: 'gurenoh',
  juuou: 'gurenoh',
  heksagon: 'kagaribi',
  kyubioh: 'kagaribi',
  twindora: 'uzumaking',
  suishou: 'minamigami',
  okutoh: 'minamigami',
  suginoo: 'daijuoh',
  kuroban: 'daijuoh',
  yotsuhime: 'futabamori',
  nijihanako: 'futabamori',
  nijipega: 'sunraio',
  ichibanboshi: 'sunraio',
  nijikurage: 'sunraio',
  hokuto: 'hoshiori',
  amateru: 'hoshiori',
  mikazukin: 'tsukikagerou',
  mitsuhane: 'tsukikagerou',
  yamiroku: 'yorunagi',
  shinkai: 'yorunagi',
};

export function evolvesTo(id: string): string | null {
  return EVOLVES_TO[id] ?? null;
}
