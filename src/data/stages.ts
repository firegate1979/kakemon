/**
 * しま（ステージ）の定義。10この だんを この順で あそぶ。
 *
 *   1 → 5 → 2 → 10 → 3 → 4 → 6 → 7 → 8 → 9
 *
 * いま あそべるのは 1・5・2・10・3 の 5しま（のこりは 絵と かけモンが できてから ひらく）。
 * 強さの 数字（モヤ・ついげき など）は ぜんぶ「だん × ○」なので、しまが ふえても ここを 足すだけで いい。
 */
import { ISLAND_MONS, type MonType } from './monsters';

/** しまの 背景テーマ（Backdrop が 絵と 色を かえる）。moya = まだ モヤの 中。 */
export type IslandTheme = 'oka' | 'hoshi' | 'hama' | 'kazan' | 'mori' | 'moya';

export interface StageDef {
  /** この しまの だん（1〜10） */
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
export const STAGE_ORDER: readonly number[] = [1, 5, 2, 10, 3, 4, 6, 7, 8, 9];

const INFO: Record<number, Pick<StageDef, 'place' | 'type' | 'theme'>> = {
  1: { place: 'いっぽんすぎの おか', type: 'くさ', theme: 'oka' },
  5: { place: 'いつつぼしの みさき', type: 'ひかり', theme: 'hoshi' },
  2: { place: 'ふたごの はま', type: 'みず', theme: 'hama' },
  10: { place: 'じゅうじゅう かざん', type: 'ほのお', theme: 'kazan' },
  3: { place: 'みつばの もり', type: 'くさ', theme: 'mori' },
  // ここから先は まだ モヤの 中（ぞくせいは みず → ほのお → くさ の じゅんに めぐる）
  4: { place: '？？？', type: 'みず', theme: 'moya' },
  6: { place: '？？？', type: 'ほのお', theme: 'moya' },
  7: { place: '？？？', type: 'くさ', theme: 'moya' },
  8: { place: '？？？', type: 'みず', theme: 'moya' },
  9: { place: '？？？', type: 'ほのお', theme: 'moya' },
};

export const STAGES: readonly StageDef[] = STAGE_ORDER.map((dan) => ({
  dan,
  name: `${dan}のしま`,
  ...INFO[dan],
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
