/**
 * 「きょうの ガチャ」（デイリーガチャ）と、休んでも減らない 通算スタンプカード。
 * 純粋なロジックだけ（Vitest でテスト）。時計は 外から わたす。
 *
 * - その日（端末のローカル日付・0時で切りかわる）の さいしょの クリアで
 *   「きょうの チケット」1まい ＋ スタンプ1こ。
 * - チケットは 3まいまで ためられる（消えない）。スタンプは 休んでも 減らない。
 * - スタンプカードは 7マス。4こめで メダル+10、7こめで「つぎの きょうの ガチャが いろちがい かくてい」。
 * - 連続日数・「◯にちぶり」・タイマーは 作らない（責めない）。
 */
import { draw, GACHA_COST, type GachaRarity, type GachaResult, type GachaState } from './gacha';
import type { Rng } from './rng';

/** ためておける「きょうの チケット」の上限。 */
export const MAX_DAILY_TICKETS = 3;
/** スタンプカード 1まいの マスの数。 */
export const STAMP_CARD_SIZE = 7;
/** この マスで メダルの ごほうび。 */
export const STAMP_MEDAL_AT = 4;
export const STAMP_MEDAL_BONUS = 10;

export interface DailyState {
  /** さいごに「きょうの ごほうび」を もらった日（YYYY-MM-DD・端末のローカル日付）。まだなら '' */
  dailyDay: string;
  /** もっている「きょうの チケット」（0〜3） */
  dailyTickets: number;
  /** 通算スタンプ（＝学習した日数）。減らない */
  stamps: number;
  /** つぎの きょうの ガチャが いろちがい かくてい */
  shinyBoost: boolean;
  /** 100たい きねんの、いろちがい かくていチケット。 */
  commemorativeTicket?: boolean;
}

export function freshDaily(): DailyState {
  return { dailyDay: '', dailyTickets: 0, stamps: 0, shinyBoost: false };
}

/** 端末のローカル日付の キー（YYYY-MM-DD）。0時で 切りかわる。 */
export function dayKey(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** きょうは もう ごほうび（チケット＋スタンプ）を もらったか。 */
export function clearedToday(state: Pick<DailyState, 'dailyDay'>, today: string): boolean {
  return state.dailyDay === today;
}

/** いまの カードに おしてある スタンプの数（0〜7）。7こ そろったカードは つぎの1こまで そのまま見せる。 */
export function stampsOnCard(stamps: number): number {
  if (stamps <= 0) return 0;
  return ((stamps - 1) % STAMP_CARD_SIZE) + 1;
}

/** ホームの 3つの じょうたい。 */
export type DailyPhase =
  /** きょうは まだ クリアしていない（チケットも ない） */
  | 'todo'
  /** チケットが ある（タダで 1かい！） */
  | 'ticket'
  /** きょうの ガチャは もう ひいた（また あした！） */
  | 'done';

export function dailyPhase(state: Pick<DailyState, 'dailyDay' | 'dailyTickets' | 'commemorativeTicket'>, today: string): DailyPhase {
  if (ticketCount(state) > 0) return 'ticket';
  return clearedToday(state, today) ? 'done' : 'todo';
}

/** クリアした時に もらえた ごほうび（リザルト画面に 見せる）。 */
export interface DailyGrant {
  /** その日の さいしょの クリアだった（スタンプを おした） */
  granted: boolean;
  /** チケットが 1まい ふえた（もう 3まい もっている時は ふえない） */
  ticketAdded: boolean;
  /** おした スタンプが カードの 何こめか（1〜7。おしていない時は 0） */
  stampNo: number;
  /** スタンプの ごほうびメダル（4こめで +10） */
  medalBonus: number;
  /** 7こめ:「つぎの きょうの ガチャが いろちがい かくてい」を もらった */
  shinyBoost: boolean;
}

const NO_GRANT: DailyGrant = { granted: false, ticketAdded: false, stampNo: 0, medalBonus: 0, shinyBoost: false };

/**
 * ぼうけん（または ぬしバトル）を クリアした時に よぶ。もとの状態は 書きかえない。
 * その日の さいしょの1回だけ チケット＋スタンプ。同じ日の 2回目からは 何も かわらない。
 * 休んだ日が あっても スタンプは 減らないし、あいだの日が 空白に なることも ない。
 */
export function grantDaily(state: DailyState, today: string, won = true): { state: DailyState; grant: DailyGrant } {
  if (!won || clearedToday(state, today)) return { state, grant: NO_GRANT };
  const stamps = state.stamps + 1;
  const stampNo = stampsOnCard(stamps);
  const ticketAdded = state.dailyTickets < MAX_DAILY_TICKETS;
  const shinyBoost = stampNo === STAMP_CARD_SIZE;
  return {
    state: {
      dailyDay: today,
      dailyTickets: ticketAdded ? state.dailyTickets + 1 : state.dailyTickets,
      stamps,
      shinyBoost: state.shinyBoost || shinyBoost,
    },
    grant: {
      granted: true,
      ticketAdded,
      stampNo,
      medalBonus: stampNo === STAMP_MEDAL_AT ? STAMP_MEDAL_BONUS : 0,
      shinyBoost,
    },
  };
}

/** きょうの チケット と きねんチケットを あわせた数。 */
export function ticketCount(state: Pick<DailyState, 'dailyTickets' | 'commemorativeTicket'>): number {
  return state.dailyTickets + Number(state.commemorativeTicket === true);
}

/** つぎの1回は いくらか（チケットが あれば タダ）。 */
export function nextDrawCost(state: Pick<DailyState, 'dailyTickets' | 'commemorativeTicket'>): number {
  return ticketCount(state) > 0 ? 0 : GACHA_COST;
}

/** つぎの1回を まわせるか（チケット か メダル20）。 */
export function canDrawNext(state: Pick<DailyState, 'dailyTickets' | 'commemorativeTicket'> & Pick<GachaState, 'medals'>): boolean {
  return state.medals >= nextDrawCost(state);
}

/** つぎの1回は いろちがい かくていか（チケットで ひく時だけ）。 */
export function nextDrawShiny(state: Pick<DailyState, 'dailyTickets' | 'shinyBoost' | 'commemorativeTicket'>): boolean {
  return state.commemorativeTicket === true || (state.dailyTickets > 0 && state.shinyBoost);
}

export interface DailyDraw {
  gacha: GachaState;
  daily: DailyState;
  result: GachaResult;
  /** チケットで ひいた（メダルは へらない） */
  free: boolean;
  /** いろちがい かくていを つかった */
  boosted: boolean;
  /** ★2・★3 確率アップの デイリーガチャで ひいた */
  rateUp: boolean;
}

/**
 * デイリーガチャ（チケット 1まい 消費・タダ・★2・★3 確率アップ）を 1回 ひく。
 * チケットが ない時は エラー。プール・天井カウンターは メダルガチャと 共通。
 */
export function drawDailyGacha(
  gacha: GachaState,
  daily: DailyState,
  pool: readonly string[],
  rng: Rng,
  rarityOf?: (id: string) => GachaRarity | 4 | 5,
  pickupIds?: readonly string[],
): DailyDraw {
  if (ticketCount(daily) <= 0) throw new Error('no daily ticket');
  const boosted = nextDrawShiny(daily);
  const { state, result } = draw(gacha, pool, rng, rarityOf, { cost: 0, forceShiny: boosted, rateUp: true, pickupIds });
  return {
    gacha: state,
    daily: daily.commemorativeTicket
      ? { ...daily, commemorativeTicket: false }
      : { ...daily, dailyTickets: daily.dailyTickets - 1, shinyBoost: boosted ? false : daily.shinyBoost },
    result,
    free: true,
    boosted,
    rateUp: true,
  };
}

/**
 * ガチャを 1回 ひく。チケットが あれば デイリーガチャ（タダ・確率アップ）を ひき、
 * なければ 通常の 20メダルガチャを ひく。
 */
export function drawWithTicket(
  gacha: GachaState,
  daily: DailyState,
  pool: readonly string[],
  rng: Rng,
  rarityOf?: (id: string) => GachaRarity | 4 | 5,
  pickupIds?: readonly string[],
): DailyDraw {
  if (ticketCount(daily) > 0) return drawDailyGacha(gacha, daily, pool, rng, rarityOf, pickupIds);
  const { state, result } = draw(gacha, pool, rng, rarityOf, { cost: GACHA_COST, forceShiny: false, rateUp: false, pickupIds });
  return {
    gacha: state,
    daily,
    result,
    free: false,
    boosted: false,
    rateUp: false,
  };
}
