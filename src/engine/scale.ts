/**
 * 「だん × ○」の 強さ計算（純粋なロジック。Vitest でテスト）。
 *
 * かけモンの 数字は もともと 5のだん用（ついげき +5・げんき 100・モヤ 80 …）で、ぜんぶ「5 × ○」。
 * ほかの しまでは「たんい」を かえるだけで 同じ バランスに なる（10のしま: +10・200・160 / 2のしま: +2・40・32）。
 *
 * - モヤ（てきの HP）は 答えの 数と つりあうよう、いつも「だん × ○」。
 * - まわりの 小さな数字（ついげき・げんき・ぼうぎょ・てきの こうげき）は「たんい × ○」。
 *   たんいは だん と 同じ。ただし 1のしまだけは 数字が 小さく なりすぎる（ついげき +1・こうげき 2）ので 2 に する。
 * - ひっさつの ヒット数は どの しまでも 同じ（答えの 数が そのまま 大きく なるから）。
 */

import { homeDanOf, STAGE_ORDER } from '../data/stages';

export function islandPower(dan: number): number {
  const index = STAGE_ORDER.indexOf(dan);
  return index >= 7 ? 1.10 : index >= 3 ? 1.05 : 1;
}

export function monsterPower(id: string): number {
  const index = STAGE_ORDER.indexOf(homeDanOf(id) ?? 0);
  return index >= 7 ? 1.3 : index >= 3 ? 1.15 : 1;
}

/** もとに なる だん（いまの 数字が 作られた しま）。 */
export const BASE_UNIT = 5;
/** たんいの さいしょう（1のしま用）。 */
export const MIN_UNIT = 2;

/** モヤのたんい。1のしまは ついげきで はれすぎないように すこし大きい。 */
export function hpUnitOf(dan: number): number {
  return dan === 1 ? 1.4 : dan;
}

/** その しまの「つよさの たんい」。 */
export function unitOf(dan: number): number {
  return Math.max(MIN_UNIT, dan);
}

/** 5のだん用の 数字を、その たんいの 数字に なおす（80 → たんい 2 なら 32）。 */
export function scaled(base5: number, unit: number = BASE_UNIT): number {
  return Math.round((base5 / BASE_UNIT) * unit);
}

/** たんいの きざみに まるめる（さいてい 1きざみ）。 */
export function toUnit(v: number, unit: number = BASE_UNIT): number {
  return Math.max(unit, Math.round(v / unit) * unit);
}
