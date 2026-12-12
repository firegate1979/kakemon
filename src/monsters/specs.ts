/**
 * モンビルダーで つくる かけモンの 設計図（id → 体の土台 ＋ 数字モチーフ ＋ かざり）。
 * 数字モチーフの count は その しまの だん（1のしま = 1、2のしま = 2、10のしま = 10、3のしま = 3）。
 * しまが ふえたら ここに 足すだけで 絵が できる（テストが「絵あり・かぶりなし」を 見張る）。
 */
import type { BossSpec, MonSpec } from './parts';

export const MON_SPECS: Readonly<Record<string, MonSpec>> = {
  /* ───── 1のしま（1）───── */
  hitotsume: { body: 'maru', motif: { on: 'eye', kind: 'hitotsume', count: 1 }, tail: 'maru' },
  hitoha: { body: 'futa', motif: { on: 'crest', kind: 'happa', count: 1 }, ears: 'maru', face: 'neko' },
  potsun: { body: 'tamago', motif: { on: 'belly', kind: 'ten', count: 1 }, ears: 'neko', tail: 'maru' },
  pikaichi: { body: 'obake', motif: { on: 'crest', kind: 'hoshi', count: 1 }, face: 'utouto' },
  ikkaku: { body: 'yoko', motif: { on: 'crest', kind: 'tsuno', count: 1 }, ears: 'neko', tail: 'fusa', face: 'kiri' },
  suginoo: { body: 'shizuku', motif: { on: 'crest', kind: 'sugi', count: 1 }, ears: 'happa', arms: 'maru', face: 'kiri', extras: ['kirakira'] },
  ichibanboshi: { body: 'tori', motif: { on: 'orbit', kind: 'hoshi', count: 1 }, tail: 'hire', face: 'kuchibashi', extras: ['tsubasa', 'kirakira'], arms: 'none' },

  /* ───── 2のしま（2）───── */
  futahire: { body: 'yoko', motif: { on: 'tail', kind: 'hire', count: 2 }, ears: 'hire', face: 'pakkun' },
  awaniko: { body: 'shizuku', motif: { on: 'orbit', kind: 'awa', count: 2 }, arms: 'maru' },
  kanini: { body: 'maru', motif: { on: 'arms', kind: 'hasami', count: 2 }, face: 'pakkun' },
  nikorin: { body: 'tamago', motif: { on: 'crest', kind: 'tama', count: 2 }, face: 'utouto', tail: 'maru' },
  futagon: { body: 'futa', motif: { on: 'twin', kind: 'futago', count: 2 }, ears: 'maru', face: 'neko' },
  twindora: { body: 'tori', motif: { on: 'crest', kind: 'tsuno', count: 2 }, tail: 'naga', face: 'kiri', arms: 'none', extras: ['tsubasa', 'hige'] },
  nijikurage: { body: 'obake', motif: { on: 'tail', kind: 'ribbon', count: 2 }, face: 'utouto', extras: ['wa', 'kirakira'] },

  /* ───── 10のしま（10）───── */
  hinokon: { body: 'maru', motif: { on: 'orbit', kind: 'hinoko', count: 10 }, ears: 'neko', face: 'neko' },
  tenten: { body: 'tori', motif: { on: 'belly', kind: 'ten', count: 10 }, tail: 'maru' },
  togeju: { body: 'yoko', motif: { on: 'crest', kind: 'toge', count: 10 }, face: 'niko' },
  hanabin: { body: 'obake', motif: { on: 'crest', kind: 'tama', count: 10 }, face: 'pakkun' },
  magumaru: { body: 'kinoko', motif: { on: 'crest', kind: 'honoo', count: 10 }, face: 'kiri' },
  tenryu: { body: 'tamago', motif: { on: 'belly', kind: 'hoshi', count: 10 }, ears: 'hire', tail: 'honoo', face: 'kiri', arms: 'none', extras: ['tsubasa', 'hige'] },
  juuou: { body: 'futa', motif: { on: 'mane', kind: 'honoo', count: 10 }, tail: 'fusa', face: 'kiri', extras: ['kanmuri'] },

  /* ───── 3のしま（3）───── */
  mitsuban: { body: 'tamago', motif: { on: 'crest', kind: 'happa', count: 3 }, tail: 'happa' },
  sankaku: { body: 'maru', motif: { on: 'crest', kind: 'toge', count: 3 }, face: 'kiri', tail: 'maru' },
  sankino: { body: 'kinoko', motif: { on: 'belly', kind: 'ten', count: 3 } },
  mitsuboshi: { body: 'obake', motif: { on: 'orbit', kind: 'hoshi', count: 3 }, face: 'niko' },
  sanbiko: { body: 'yoko', motif: { on: 'tail', kind: 'fusa', count: 3 }, ears: 'neko', face: 'neko' },
  kuroban: { body: 'futa', motif: { on: 'mane', kind: 'clover', count: 3 }, tail: 'happa', face: 'neko', extras: ['wa', 'kirakira'] },
  mitsuhane: { body: 'tori', motif: { on: 'crest', kind: 'hane', count: 3 }, tail: 'hire', face: 'kuchibashi', extras: ['kirakira'] },
};

export const BOSS_SPECS: Readonly<Record<string, BossSpec>> = {
  icchi: { crown: { kind: 'sugi', count: 1 }, horns: 'none', tail: 'happa' },
  nicchi: { crown: { kind: 'shizuku', count: 2 }, horns: 'hire', tail: 'hire' },
  jucchi: { crown: { kind: 'honoo', count: 10 }, horns: 'iwa', tail: 'honoo' },
  sacchi: { crown: { kind: 'happa', count: 3 }, horns: 'eda', tail: 'mitsuba' },
};

/** 手がきの 専用SVG（art.tsx）が ある かけモン。 */
export const HAND_DRAWN_IDS: readonly string[] = [
  'homuri', 'homurao', 'shizupi', 'shizuryu', 'happan', 'moripan',
  'hitoden', 'tebukuron', 'hanago', 'chikutan', 'tentogo',
  'koinobon', 'sakukon', 'gokakun', 'goennya',
  'ryusei', 'nijipega', 'mikazukin',
  'gotchi',
  // ★4 でんせつ（legends.tsx）
  'gurenoh', 'uzumaking', 'daijuoh', 'sunraio', 'tsukikagerou',
];

/** その子の 絵が あるか（手がき・モンビルダー・ぬしビルダーの どれか）。 */
export function hasArt(id: string): boolean {
  return HAND_DRAWN_IDS.includes(id) || id in MON_SPECS || id in BOSS_SPECS;
}

const LEGEND_ART_IDS: readonly string[] = ['gurenoh', 'uzumaking', 'daijuoh', 'sunraio', 'tsukikagerou'];

/** ぬしと ★4 でんせつは 240×240 の 絵（ほかは 200×200）。 */
export function viewOf(id: string): number {
  return id === 'gotchi' || id in BOSS_SPECS || LEGEND_ART_IDS.includes(id) ? 240 : 200;
}
