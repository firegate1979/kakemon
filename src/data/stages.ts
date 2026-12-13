/**
 * しま（ステージ）の定義。はじまりの しまじまの 次に、でんせつの たいりくへ。
 * 強さの 数字（モヤ・ついげき など）は ぜんぶ「だん × ○」なので、しまが ふえても ここを 足すだけで いい。
 */
import { CONTINENT_ORDER } from './continentMons';
import { ISLAND_MONS, type MonType } from './monsters';

/** しまの 背景テーマ（Backdrop が 絵と 色を かえる）。moya = まだ モヤの 中。 */
export type IslandTheme = 'oka' | 'hoshi' | 'hama' | 'kazan' | 'mori' | 'mizuumi' | 'doukutsu' | 'hanazono' | 'umi' | 'touge' | 'kaen' | 'tokei' | 'tsukimi' | 'take' | 'shinju' | 'kinoko' | 'ryukazan' | 'hyoga' | 'yozora' | 'moya';

export interface StageDef {
  /** この しまの だん（1〜19） */
  dan: number;
  name: string;
  /** しまの 場所の 名前（いっぽんすぎの おか など）。まだ モヤの 中の しまは「？？？」 */
  place: string;
  /** しまの ぞくせい（地図の マーク。やせいモンの 多くが この ぞくせい） */
  type: MonType;
  theme: IslandTheme;
  /** いま あそべるか（かけモンと 絵が そろっているか） */
  playable: boolean;
  /** ぬしの id（まだ いない しまは null） */
  bossId: string | null;
  /** この しまに 出る やせいモン */
  wildIds: readonly string[];
}

/** しまの順番（先生の かくていルール）。 */
export const FIRST_ISLAND_ORDER: readonly number[] = [1, 10, 5, 2, 3, 4, 6, 7, 8, 9];
export { CONTINENT_ORDER };
export const STAGE_ORDER: readonly number[] = [...FIRST_ISLAND_ORDER, ...CONTINENT_ORDER];

const INFO: Record<number, Pick<StageDef, 'place' | 'type' | 'theme'>> = {
  1: { place: 'いっぽんすぎの おか', type: 'くさ', theme: 'oka' },
  5: { place: 'いつつぼしの みさき', type: 'ひかり', theme: 'hoshi' },
  2: { place: 'ふたごの はま', type: 'みず', theme: 'hama' },
  10: { place: 'じゅうじゅう かざん', type: 'ほのお', theme: 'kazan' },
  3: { place: 'みつばの もり', type: 'くさ', theme: 'mori' },
  4: { place: 'しずかな みずうみ', type: 'みず', theme: 'mizuumi' },
  6: { place: 'ろっかく どうくつ', type: 'ほのお', theme: 'doukutsu' },
  7: { place: 'なないろ はなぞの', type: 'くさ', theme: 'hanazono' },
  8: { place: 'はっぽんあしの うみ', type: 'みず', theme: 'umi' },
  9: { place: 'きゅうびの とうげ', type: 'ほのお', theme: 'touge' },
  11: { place: 'ぞろめの かえんばしら', type: 'ほのお', theme: 'kaen' },
  12: { place: 'じゅうにじの とけいとう', type: 'やみ', theme: 'tokei' },
  15: { place: 'じゅうごやの つきみだい', type: 'ひかり', theme: 'tsukimi' },
  13: { place: 'じゅうさんの たけやぶ', type: 'くさ', theme: 'take' },
  14: { place: 'しんじゅの いりえ', type: 'みず', theme: 'shinju' },
  18: { place: 'りゅうじんの かざん', type: 'ほのお', theme: 'ryukazan' },
  17: { place: 'ひょうがの みずうみ', type: 'みず', theme: 'hyoga' },
  19: { place: 'よぞらの てっぺん', type: 'やみ', theme: 'yozora' },
  16: { place: 'じゅうろくの きのこもり', type: 'くさ', theme: 'kinoko' },
};

export const STAGES: readonly StageDef[] = STAGE_ORDER.map((dan) => ({
  dan,
  name: `${dan}のしま`,
  ...(INFO[dan] ?? { place: '？？？', type: 'ひかり', theme: 'moya' }),
  playable: dan in ISLAND_MONS,
  bossId: ISLAND_MONS[dan]?.bossId ?? null,
  wildIds: ISLAND_MONS[dan]?.wildIds ?? [],
}));

export function stageOf(dan: number): StageDef {
  const s = STAGES.find((x) => x.dan === dan);
  if (!s) throw new Error(`unknown stage: ${dan}`);
  return s;
}

export function isStageDan(dan: unknown): dan is number {
  return typeof dan === 'number' && STAGE_ORDER.includes(dan);
}

/** あそべる しま（順番どおり）。 */
export const PLAYABLE_DANS: readonly number[] = STAGES.filter((s) => s.playable).map((s) => s.dan);

/** はじめから ひらいている しま（あそべる しまの さいしょ ＝ 1のしま）。 */
export const START_DAN: number = PLAYABLE_DANS[0];

/** むかしの セーブ（しまが 1つだけ だった ころ）が あそんでいた しま。 */
export const LEGACY_DAN = 5;

/** 順番で 次の しま（さいごの しまは null）。 */
export function nextDan(dan: number): number | null {
  const i = STAGE_ORDER.indexOf(dan);
  return i >= 0 && i + 1 < STAGE_ORDER.length ? STAGE_ORDER[i + 1] : null;
}

/** 順番で 前の しま（さいしょの しまは null）。おさらい 3問は ここから 出る。 */
export function prevDan(dan: number): number | null {
  const i = STAGE_ORDER.indexOf(dan);
  return i > 0 ? STAGE_ORDER[i - 1] : null;
}

/** ぬしを たおした時に ひらく 次の「あそべる」しま（まだ なければ null）。 */
export function nextPlayableDan(dan: number): number | null {
  for (let d = nextDan(dan); d !== null; d = nextDan(d)) {
    if (stageOf(d).playable) return d;
  }
  return null;
}

/** その子が すんでいる しまの だん（ぬしも ふくむ。あいぼうは null）。 */
export function homeDanOf(id: string): number | null {
  for (const s of STAGES) {
    if (s.bossId === id || s.wildIds.includes(id)) return s.dan;
  }
  return null;
}
