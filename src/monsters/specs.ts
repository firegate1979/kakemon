/**
 * モンビルダーで つくる かけモンの 設計図（id → 体の土台 ＋ 数字モチーフ ＋ かざり）。
 * 数字モチーフの count は その しまの だん（1のしま = 1、2のしま = 2、10のしま = 10、3のしま = 3）。
 * しまが ふえたら ここに 足すだけで 絵が できる（テストが「絵あり・かぶりなし」を 見張る）。
 */
import { AWAKENED_ART } from './awakenedArt';
import { SHINWA_ART } from './shinwaArt';
import type { BossSpec, MonSpec } from './parts';

export const MON_SPECS: Readonly<Record<string, MonSpec>> = {
  hibotan: { body: 'kagaridai', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'hibana', pattern: 'suji', face: 'wink' },
  akaren: { body: 'tokeiban', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'kagi', pattern: 'uroko', face: 'hoho' },
  suminon: { body: 'mikazuki', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'tsuki', pattern: 'shizuku', face: 'muku' },
  homuring: { body: 'yoake', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'neko', pattern: 'wa', face: 'kiri' },
  akabera: { body: 'hako', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'maru', pattern: 'suji', face: 'utouto' },
  akagiki: { body: 'kumogata', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'hire', pattern: 'uroko', face: 'pakkun' },
  kitsuen: { body: 'maru', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'usagi', pattern: 'shizuku', face: 'neko', extras: ['wa'] },
  reppika: { body: 'tori', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'happa', pattern: 'wa', face: 'niko', extras: ['kirakira'] },

  kagetiku: { body: 'mikazuki', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'neko', pattern: 'uroko', face: 'muku' },
  nemuzuki: { body: 'yoake', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'maru', pattern: 'shizuku', face: 'kiri' },
  kurokoma: { body: 'hako', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'hire', pattern: 'wa', face: 'utouto' },
  tokihane: { body: 'kumogata', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'usagi', pattern: 'suji', face: 'pakkun' },
  kagetsubo: { body: 'maru', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'happa', pattern: 'uroko', face: 'neko' },
  kurobari: { body: 'tori', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'hibana', pattern: 'shizuku', face: 'niko' },
  mawarin: { body: 'kagaridai', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'kagi', pattern: 'wa', face: 'wink', extras: ['wa'] },
  yomigane: { body: 'tokeiban', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'tsuki', pattern: 'suji', face: 'hoho', extras: ['kirakira'] },

  tsukumo: { body: 'hako', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'usagi', pattern: 'shizuku', face: 'utouto' },
  susupii: { body: 'kumogata', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'happa', pattern: 'wa', face: 'pakkun' },
  mochirin: { body: 'maru', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'hibana', pattern: 'suji', face: 'neko' },
  hikarimo: { body: 'tori', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'kagi', pattern: 'uroko', face: 'niko' },
  ginmimi: { body: 'kagaridai', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'tsuki', pattern: 'shizuku', face: 'wink' },
  komochi: { body: 'tokeiban', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'neko', pattern: 'wa', face: 'hoho' },
  tsukibue: { body: 'mikazuki', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'maru', pattern: 'suji', face: 'muku', extras: ['wa'] },
  ginhane: { body: 'yoake', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'hire', pattern: 'uroko', face: 'kiri', extras: ['kirakira'] },

  sasanoko: { body: 'shizuku', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'happa', pattern: 'suji', face: 'wink' },
  fushimaru: { body: 'tamago', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'kagi', pattern: 'uroko', face: 'hoho' },
  taketate: { body: 'hako', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'neko', pattern: 'wa', face: 'muku' },
  sasabue: { body: 'mikazuki', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'happa', pattern: 'shizuku', face: 'niko' },
  taketobi: { body: 'futa', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'happa', pattern: 'suji', face: 'kuchibashi' },
  fushigame: { body: 'yoko', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'maru', pattern: 'uroko', face: 'utouto' },
  sasajishi: { body: 'maru', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'neko', pattern: 'wa', face: 'kiri', extras: ['wa'] },
  takeryu: { body: 'yoake', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'happa', pattern: 'shizuku', face: 'pakkun', extras: ['kirakira'] },

  awamite: { body: 'maru', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'suji', face: 'wink' },
  hamakoro: { body: 'tamago', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'maru', pattern: 'uroko', face: 'hoho' },
  kaimori: { body: 'kinoko', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'wa', face: 'muku' },
  nijikai: { body: 'mikazuki', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'shizuku', face: 'niko' },
  minamoa: { body: 'obake', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'happa', pattern: 'suji', face: 'kuchibashi' },
  shinjugame: { body: 'kagaridai', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'uroko', face: 'utouto' },
  kaikujira: { body: 'yoko', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'wa', face: 'kiri', extras: ['wa'] },
  pearuka: { body: 'tori', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'shizuku', face: 'pakkun', extras: ['kirakira'] },

  hoshipoko: { body: 'futa', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'maru', pattern: 'suji', face: 'wink' },
  kasakoron: { body: 'kinoko', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'happa', pattern: 'uroko', face: 'hoho' },
  kinototte: { body: 'hako', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'kagi', pattern: 'wa', face: 'muku' },
  fuwadake: { body: 'shizuku', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'maru', pattern: 'shizuku', face: 'niko' },
  benikasa: { body: 'kumogata', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'neko', pattern: 'suji', face: 'kuchibashi' },
  mushikasa: { body: 'tokeiban', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'happa', pattern: 'uroko', face: 'utouto' },
  kasabane: { body: 'tori', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'maru', pattern: 'wa', face: 'kiri', extras: ['wa'] },
  dakegoron: { body: 'yoake', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'usagi', pattern: 'shizuku', face: 'pakkun', extras: ['kirakira'] },

  hinotama: { body: 'tamago', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'hibana', pattern: 'suji', face: 'wink' },
  pukaryu: { body: 'yoko', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'hire', pattern: 'uroko', face: 'hoho' },
  urokoro: { body: 'maru', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'maru', pattern: 'wa', face: 'muku' },
  magutobi: { body: 'kagaridai', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'hibana', pattern: 'shizuku', face: 'niko' },
  hibarion: { body: 'tori', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'kagi', pattern: 'suji', face: 'kuchibashi' },
  iwayoro: { body: 'hako', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'neko', pattern: 'uroko', face: 'utouto' },
  enryuga: { body: 'yoake', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'hibana', pattern: 'wa', face: 'kiri', extras: ['wa'] },
  tamaryu: { body: 'futa', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'tsuki', pattern: 'shizuku', face: 'pakkun', extras: ['kirakira'] },
  yukupo: { body: 'shizuku', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'hire', pattern: 'suji', face: 'wink' },
  shiroron: { body: 'obake', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'usagi', pattern: 'uroko', face: 'hoho' },
  tsururun: { body: 'tokeiban', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'kagi', pattern: 'wa', face: 'muku' },
  hyotobi: { body: 'futa', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'hire', pattern: 'shizuku', face: 'niko' },
  sekka: { body: 'mikazuki', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'tsuki', pattern: 'suji', face: 'kuchibashi' },
  shimoteto: { body: 'hako', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'maru', pattern: 'uroko', face: 'utouto' },
  ginfubuki: { body: 'tori', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'happa', pattern: 'wa', face: 'kiri', extras: ['wa'] },
  reigyo: { body: 'yoko', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'hire', pattern: 'shizuku', face: 'pakkun', extras: ['kirakira'] },
  yorupiko: { body: 'maru', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'tsuki', pattern: 'suji', face: 'wink' },
  hoshimofu: { body: 'kumogata', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'neko', pattern: 'uroko', face: 'hoho' },
  kageishi: { body: 'hako', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'kagi', pattern: 'wa', face: 'muku' },
  sorakoma: { body: 'tokeiban', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'maru', pattern: 'shizuku', face: 'niko' },
  suiseon: { body: 'yoake', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'usagi', pattern: 'suji', face: 'kuchibashi' },
  ruritate: { body: 'kinoko', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'happa', pattern: 'uroko', face: 'utouto' },
  meteoha: { body: 'mikazuki', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'tsuki', pattern: 'wa', face: 'kiri', extras: ['wa'] },
  yomihoshi: { body: 'obake', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'hire', pattern: 'shizuku', face: 'pakkun', extras: ['kirakira'] },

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

  /* ───── 4のしま（4）───── */
  shikakun: { body: 'maru', motif: { on: 'belly', kind: 'shikaku', count: 4 }, ears: 'hire', tail: 'maru', face: 'niko' },
  yotsuhire: { body: 'yoko', motif: { on: 'crest', kind: 'shizuku', count: 4 }, ears: 'hire', tail: 'hire', face: 'kiri' },
  yotsuba: { body: 'kinoko', motif: { on: 'crest', kind: 'happa', count: 4 }, face: 'neko' },
  shizuyon: { body: 'shizuku', motif: { on: 'orbit', kind: 'shikaku', count: 4 }, arms: 'maru', face: 'utouto' },
  yotsuboshi: { body: 'tamago', motif: { on: 'crest', kind: 'shikaku', count: 4 }, ears: 'usagi', tail: 'maru', face: 'niko' },
  suishou: { body: 'futa', motif: { on: 'orbit', kind: 'awa', count: 4 }, ears: 'hire', tail: 'naga', face: 'kiri', extras: ['tsubasa', 'kirakira'] },
  yotsuhime: { body: 'tori', motif: { on: 'mane', kind: 'clover', count: 4 }, tail: 'happa', face: 'neko', arms: 'hane', extras: ['wa', 'kirakira'] },

  /* ───── 6のしま（6）───── */
  rokkun: { body: 'maru', motif: { on: 'belly', kind: 'rokkaku', count: 6 }, ears: 'neko', tail: 'maru', face: 'kiri' },
  hachino: { body: 'tori', motif: { on: 'crest', kind: 'rokkaku', count: 6 }, tail: 'honoo', face: 'pakkun' },
  rokumushi: { body: 'kinoko', motif: { on: 'belly', kind: 'rokkaku', count: 6 }, face: 'utouto' },
  hachibon: { body: 'futa', motif: { on: 'mane', kind: 'hachinosu', count: 6 }, tail: 'honoo', face: 'kiri' },
  rokkou: { body: 'obake', motif: { on: 'orbit', kind: 'rokkaku', count: 6 }, face: 'niko' },
  heksagon: { body: 'yoko', motif: { on: 'crest', kind: 'rokkaku', count: 6 }, tail: 'honoo', face: 'kiri', extras: ['kirakira'] },
  yamiroku: { body: 'tamago', motif: { on: 'orbit', kind: 'hinoko', count: 6 }, ears: 'usagi', tail: 'naga', face: 'kiri', extras: ['tsubasa', 'kirakira'] },

  /* ───── 7のしま（7）───── */
  nanatama: { body: 'maru', motif: { on: 'belly', kind: 'hana', count: 7 }, ears: 'happa', tail: 'happa', face: 'niko' },
  nanaten: { body: 'kinoko', motif: { on: 'belly', kind: 'hoshi', count: 7 }, face: 'pakkun' },
  nanahane: { body: 'yoko', motif: { on: 'crest', kind: 'hana', count: 7 }, tail: 'happa', face: 'neko' },
  nanairo: { body: 'tamago', motif: { on: 'mane', kind: 'hanabira', count: 7 }, tail: 'happa', face: 'niko' },
  nanahoshi: { body: 'futa', motif: { on: 'crest', kind: 'hoshi', count: 7 }, ears: 'usagi', tail: 'maru', face: 'utouto' },
  nijihanako: { body: 'shizuku', motif: { on: 'orbit', kind: 'hanabira', count: 7 }, ears: 'happa', arms: 'maru', face: 'neko', extras: ['wa', 'kirakira'] },
  hokuto: { body: 'tori', motif: { on: 'crest', kind: 'hana', count: 7 }, tail: 'hire', face: 'kuchibashi', arms: 'none', extras: ['tsubasa', 'kirakira'] },

  /* ───── 8のしま（8）───── */
  takohachi: { body: 'maru', motif: { on: 'tail', kind: 'ashi', count: 8 }, arms: 'none', face: 'pakkun' },
  ikahachi: { body: 'shizuku', motif: { on: 'tail', kind: 'ashi', count: 8 }, ears: 'hire', arms: 'none', face: 'kiri' },
  awaya: { body: 'tamago', motif: { on: 'belly', kind: 'awa', count: 8 }, ears: 'hire', tail: 'hire', face: 'niko' },
  kurahachi: { body: 'obake', motif: { on: 'tail', kind: 'ashi', count: 8 }, arms: 'none', face: 'utouto' },
  hatsuboshi: { body: 'futa', motif: { on: 'orbit', kind: 'hoshi', count: 8 }, ears: 'hire', tail: 'hire', face: 'niko' },
  okutoh: { body: 'tori', motif: { on: 'tail', kind: 'ashi', count: 8 }, arms: 'none', face: 'kiri', extras: ['kanmuri', 'kirakira'] },
  shinkai: { body: 'yoko', motif: { on: 'crest', kind: 'tama', count: 8 }, tail: 'naga', face: 'kiri', extras: ['hige', 'kirakira'] },

  /* ═════ 9のしま（9）═════ */
  konkyu: { body: 'futa', motif: { on: 'tail', kind: 'kitsune', count: 9 }, ears: 'neko', face: 'neko' },
  kudama: { body: 'maru', motif: { on: 'orbit', kind: 'magatama', count: 9 }, ears: 'neko', tail: 'honoo', face: 'niko' },
  kokonoe: { body: 'obake', motif: { on: 'belly', kind: 'hoshi', count: 9 }, face: 'utouto' },
  kyubiko: { body: 'yoko', motif: { on: 'tail', kind: 'kitsune', count: 9 }, ears: 'neko', face: 'kiri' },
  onibiku: { body: 'shizuku', motif: { on: 'orbit', kind: 'magatama', count: 9 }, ears: 'usagi', arms: 'maru', face: 'kiri' },
  kyubioh: { body: 'tamago', motif: { on: 'tail', kind: 'kitsune', count: 9 }, ears: 'neko', face: 'kiri', extras: ['kanmuri', 'kirakira'] },
  amateru: { body: 'tori', motif: { on: 'orbit', kind: 'magatama', count: 9 }, tail: 'honoo', face: 'kuchibashi', arms: 'none', extras: ['tsubasa', 'wa', 'kirakira'] },
};

export const CONTINENT_SPECIAL_SPECS: Readonly<Record<string, MonSpec>> = {
  yoganryu: { body: 'mikazuki', motif: { on: 'bundle', kind: 'uroko', count: 18 }, ears: 'hibana', face: 'kiri', extras: ['kanmuri', 'kirakira'] },
  koyuruka: { body: 'kumogata', motif: { on: 'bundle', kind: 'kessho', count: 17 }, ears: 'hire', face: 'kiri', extras: ['kanmuri', 'kirakira'] },
  seitenra: { body: 'futa', motif: { on: 'bundle', kind: 'ryuseki', count: 19 }, ears: 'tsuki', face: 'kiri', extras: ['kanmuri', 'kirakira'] },
  zoroen: { body: 'kagaridai', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'hibana', pattern: 'uroko', face: 'wink', extras: ['kanmuri', 'kirakira'] },
  goukarei: { body: 'tokeiban', motif: { on: 'bundle', kind: 'ten', count: 11 }, ears: 'hibana', pattern: 'shizuku', face: 'kiri', extras: ['tsubasa', 'kirakira'] },
  yoruguru: { body: 'mikazuki', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'kagi', pattern: 'shizuku', face: 'wink', extras: ['kanmuri', 'kirakira'] },
  tokikage: { body: 'yoake', motif: { on: 'bundle', kind: 'shikaku', count: 12 }, ears: 'kagi', pattern: 'wa', face: 'kiri', extras: ['tsubasa', 'kirakira'] },
  mangekko: { body: 'hako', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'tsuki', pattern: 'wa', face: 'wink', extras: ['kanmuri', 'kirakira'] },
  tsukishiro: { body: 'kumogata', motif: { on: 'bundle', kind: 'hoshi', count: 15 }, ears: 'tsuki', pattern: 'suji', face: 'kiri', extras: ['tsubasa', 'kirakira'] },
  sasarion: { body: 'tokeiban', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, ears: 'happa', pattern: 'wa', face: 'wink', extras: ['kanmuri', 'kirakira'] },
  takeougi: { body: 'kagaridai', motif: { on: 'bundle', kind: 'takenoko', count: 13 }, face: 'kiri' },
  kairuka: { body: 'kumogata', motif: { on: 'bundle', kind: 'shinju', count: 14 }, ears: 'hire', pattern: 'wa', face: 'wink', extras: ['kanmuri', 'kirakira'] },
  shinjuou: { body: 'yoake', motif: { on: 'bundle', kind: 'shinju', count: 14 }, face: 'kiri' },
  kinokaiser: { body: 'mikazuki', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, ears: 'maru', pattern: 'wa', face: 'wink', extras: ['kanmuri', 'kirakira'] },
  kasamori: { body: 'kinoko', motif: { on: 'bundle', kind: 'kasagata', count: 16 }, face: 'kiri' },
};

export const BOSS_SPECS: Readonly<Record<string, BossSpec>> = {
  ryucchi: { crown: { kind: 'uroko', count: 18 }, horns: 'tsuno', tail: 'honoo' },
  yukicchi: { crown: { kind: 'kessho', count: 17 }, horns: 'crystal', tail: 'hire' },
  yorucchi: { crown: { kind: 'ryuseki', count: 19 }, horns: 'kitsune', tail: 'kyubi' },
  enzunk: { crown: { kind: 'ten', count: 11 }, horns: 'tsuno', tail: 'honoo' },
  tokicchi: { crown: { kind: 'shikaku', count: 12 }, horns: 'iwa', tail: 'rokkaku' },
  mochicchi: { crown: { kind: 'hoshi', count: 15 }, horns: 'hanabira', tail: 'hana' },
  takecchi: { crown: { kind: 'takenoko', count: 13 }, horns: 'eda', tail: 'take' },
  kaicchi: { crown: { kind: 'shinju', count: 14 }, horns: 'sango', tail: 'kai' },
  kasacchi: { crown: { kind: 'kasagata', count: 16 }, horns: 'crystal', tail: 'kinoko' },
  icchi: { crown: { kind: 'sugi', count: 1 }, horns: 'none', tail: 'happa' },
  nicchi: { crown: { kind: 'shizuku', count: 2 }, horns: 'hire', tail: 'hire' },
  jucchi: { crown: { kind: 'honoo', count: 10 }, horns: 'iwa', tail: 'honoo' },
  sacchi: { crown: { kind: 'happa', count: 3 }, horns: 'eda', tail: 'mitsuba' },
  yocchi: { crown: { kind: 'yotsuba', count: 4 }, horns: 'tsuno', tail: 'yotsuba' },
  rocchi: { crown: { kind: 'rokkaku', count: 6 }, horns: 'crystal', tail: 'rokkaku' },
  nanacchi: { crown: { kind: 'hana', count: 7 }, horns: 'hanabira', tail: 'hana' },
  hacchi: { crown: { kind: 'awa', count: 8 }, horns: 'sango', tail: 'ashi' },
  kyucchi: { crown: { kind: 'kitsune', count: 9 }, horns: 'kitsune', tail: 'kyubi' },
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
  ...Object.keys(SHINWA_ART),
  ...Object.keys(AWAKENED_ART),
];

/** その子の 絵が あるか（手がき・モンビルダー・ぬしビルダーの どれか）。 */
export function hasArt(id: string): boolean {
  return HAND_DRAWN_IDS.includes(id) || id in MON_SPECS || id in BOSS_SPECS || Object.hasOwn(CONTINENT_SPECIAL_SPECS, id);
}

const LEGEND_ART_IDS: readonly string[] = ['gurenoh', 'uzumaking', 'daijuoh', 'sunraio', 'tsukikagerou'];

/** ぬしと ★4 でんせつは 240×240 の 絵（ほかは 200×200）。 */
export function viewOf(id: string): number {
  return id === 'gotchi' || id in BOSS_SPECS || Object.hasOwn(CONTINENT_SPECIAL_SPECS, id) || LEGEND_ART_IDS.includes(id) || Object.hasOwn(SHINWA_ART, id) ? 240 : 200;
}
