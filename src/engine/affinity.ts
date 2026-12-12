/**
 * ほのお・みず・くさ の 3すくみ（純粋なロジック。Vitest でテスト）。
 *
 *   ほのお ＞ くさ ＞ みず ＞ ほのお　（ひかり・やみ は どの あいてにも ふつう）
 *
 * かわるのは まわりの 小さな数字だけ。大きく出る数字は いつも「答えの数」。
 * - とくい（◎）: なかまの ついげきが 2ばい「ばつぐん！」。あいぼうが とくいなら 小さな ついげき（+5）。
 *   とくいな子が 1ぴきでも いれば「ガード！」で てきの こうげきが はんぶん。
 * - にがて（△）: なかまの ついげきが はんぶん。
 *   ガードが いなくて あいぼうが にがてな時だけ、てきの こうげきが 1.5ばい。
 * 出題・おぼえ度・メダルには いっさい さわらない。
 */
import type { MonType } from '../data/monsters';
import { BASE_UNIT, toUnit } from './scale';

export type Matchup = 'good' | 'bad' | 'even';

/** キーの ぞくせいは、値の ぞくせいに つよい。 */
export const BEATS: Readonly<Partial<Record<MonType, MonType>>> = { ほのお: 'くさ', くさ: 'みず', みず: 'ほのお' };

/** 3すくみに 入っている ぞくせい（図の 順番）。 */
export const TRIANGLE: readonly MonType[] = ['ほのお', 'くさ', 'みず'];

/** mine が theirs に たいして とくいか・にがてか。 */
export function matchup(mine: MonType | undefined, theirs: MonType | undefined): Matchup {
  if (!mine || !theirs) return 'even';
  if (BEATS[mine] === theirs) return 'good';
  if (BEATS[theirs] === mine) return 'bad';
  return 'even';
}

/** この ぞくせいが つよい あいて（なければ null）。 */
export function strongAgainst(type: MonType): MonType | null {
  return BEATS[type] ?? null;
}

/** この ぞくせいが にがてな あいて（なければ null）。 */
export function weakAgainst(type: MonType): MonType | null {
  return TRIANGLE.find((t) => BEATS[t] === type) ?? null;
}

/** しるし: ◎ とくい / △ にがて / ふつうは なし。 */
export const MATCHUP_MARK: Record<Matchup, string> = { good: '◎', bad: '△', even: '' };

/** あいぼうが とくいな時の 小さな ついげき（5のしまの 数字。ほかの しまは たんい ぶん）。 */
export const PARTNER_PURSUIT = 5;

/** なかまの ついげき: とくい 2ばい / にがて はんぶん（四捨五入・さいてい 1）。 */
export function pursuitWith(base: number, m: Matchup): number {
  if (base <= 0) return 0;
  if (m === 'good') return base * 2;
  if (m === 'bad') return Math.max(1, Math.round(base / 2));
  return base;
}

/**
 * てきの こうげき（モヤモヤだま）の つよさ。しまの たんい きざみ（5のしまは 5きざみ・さいてい 5）。
 * guard: とくいな子が いる → はんぶん。 exposed: ガードなし＋あいぼうが にがて → 1.5ばい。
 */
export function enemyAttackWith(raw: number, guard: boolean, exposed: boolean, unit: number = BASE_UNIT): number {
  if (raw <= 0) return 0;
  if (guard) return toUnit(raw / 2, unit);
  if (exposed) return toUnit(raw * 1.5, unit);
  return raw;
}

export interface TeamMatchup {
  partner: Matchup;
  /** なかま（スロット順） */
  allies: Matchup[];
  /** とくいな子が 1ぴきでも いる（あいぼうも ふくむ） */
  guard: boolean;
  /** ガードなし ＋ あいぼうが にがて */
  exposed: boolean;
  /** ガードする子: なかまの スロット番号（あいぼうなら -1・いなければ null） */
  guardSlot: number | null;
}

export const NEUTRAL_MATCHUP: TeamMatchup = { partner: 'even', allies: [], guard: false, exposed: false, guardSlot: null };

/** いまの てきに たいする、パーティ みんなの あいしょう。 */
export function teamMatchup(partnerType: MonType | undefined, allyTypes: readonly (MonType | undefined)[], enemyType: MonType | undefined): TeamMatchup {
  const partner = matchup(partnerType, enemyType);
  const allies = allyTypes.map((t) => matchup(t, enemyType));
  const goodAlly = allies.indexOf('good');
  const guard = partner === 'good' || goodAlly >= 0;
  return {
    partner,
    allies,
    guard,
    exposed: !guard && partner === 'bad',
    // なかまが まもれる時は なかまが 前に出る（あいぼうは うしろで まもられる）
    guardSlot: goodAlly >= 0 ? goodAlly : partner === 'good' ? -1 : null,
  };
}

/** あいての ぞくせい 3つに たいする、パーティの あいしょう（なかま画面の ◎／△）。 */
export function coverage(partnerType: MonType | undefined, allyTypes: readonly (MonType | undefined)[]): { enemy: MonType; mark: Matchup }[] {
  return TRIANGLE.map((enemy) => {
    const m = teamMatchup(partnerType, allyTypes, enemy);
    return { enemy, mark: m.guard ? 'good' : m.exposed ? 'bad' : 'even' };
  });
}
