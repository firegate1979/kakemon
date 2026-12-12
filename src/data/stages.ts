/**
 * しま（ステージ）の定義。10この だんを この順で あそぶ。
 *
 *   1 → 5 → 2 → 10 → 3 → 4 → 6 → 7 → 8 → 9
 *
 * いま あそべるのは 5のしま だけ（ほかの しまは 絵と かけモンが できてから ひらく）。
 * 強さの 数字（モヤ・ついげき など）は ぜんぶ「だん × ○」なので、しまが ふえても ここを 足すだけで いい。
 */
import { BOSS_ID, WILD_IDS } from './monsters';

export interface StageDef {
  /** この しまの だん（1〜10） */
  dan: number;
  name: string;
  /** いま あそべるか（かけモンと 絵が そろっているか） */
  playable: boolean;
  /** ぬしの id（まだ いない しまは null） */
  bossId: string | null;
  /** この しまに 出る やせいモン */
  wildIds: readonly string[];
}

/** しまの順番（先生の かくていルール）。 */
export const STAGE_ORDER: readonly number[] = [1, 5, 2, 10, 3, 4, 6, 7, 8, 9];

const READY: Record<number, Pick<StageDef, 'bossId' | 'wildIds'>> = {
  5: { bossId: BOSS_ID, wildIds: WILD_IDS },
};

export const STAGES: readonly StageDef[] = STAGE_ORDER.map((dan) => ({
  dan,
  name: `${dan}のしま`,
  playable: dan in READY,
  bossId: READY[dan]?.bossId ?? null,
  wildIds: READY[dan]?.wildIds ?? [],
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

/** はじめから ひらいている しま（あそべる しまの さいしょ ＝ いまは 5のしま）。 */
export const START_DAN: number = PLAYABLE_DANS[0];

/** 順番で 次の しま（さいごの しまは null）。 */
export function nextDan(dan: number): number | null {
  const i = STAGE_ORDER.indexOf(dan);
  return i >= 0 && i + 1 < STAGE_ORDER.length ? STAGE_ORDER[i + 1] : null;
}

/** ぬしを たおした時に ひらく 次の「あそべる」しま（まだ なければ null）。 */
export function nextPlayableDan(dan: number): number | null {
  for (let d = nextDan(dan); d !== null; d = nextDan(d)) {
    if (stageOf(d).playable) return d;
  }
  return null;
}
