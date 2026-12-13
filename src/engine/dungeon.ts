import { makeOmiyageQuestions, makeRemainderQuestions, type AdvancedProgress } from './advanced';
import type { Rng } from './rng';
import type { Question } from './types';
import { dungeonRank } from './enemyStars';
/**
 * 「きょうの ダンジョン」（デイリーダンジョン）の 純粋なロジック（Vitest でテスト）。時計は 外から わたす。
 *
 * - 端末の ローカル日付（YYYY-MM-DD・0時で 切りかわる）で テーマが 日がわりに かわる（5つを じゅんばんに めぐる）。
 *     おたからデー: もらえる メダルが 2ばい
 *     なかまデー:   なかまに なりやすさ 2ばい ＋ レアな子が 出やすい
 *     おさらいデー: ひらいた しまの 問題が まざって 出る（ミックス出題）＋ たからばこが 大きい
 *     ひっさつデー: ひっさつゲージが はじめから まんたん ＋ たまるのが 2ばい
 * - 1日 1回、クリアすると ごほうび（テーマの ボーナス ＋ たからばこの メダル）。
 *   きょうの ガチャの チケット＆スタンプ（daily.ts）も、その日の さいしょの クリアなら もらえる。
 * - クリアした あとは「きょうは クリア！」。もういちど あそぶ時は「れんしゅう」（テーマの ボーナスと たからばこは なし・いつもの ぼうけんと 同じ ごほうび）。
 * - 学習の芯は そのまま: 12問 固定・おぼえ度の 判定は 同じ・やり直しの 正解は メダル 0・大きい数字は いつも 答え・負けなし。
 * - ダンジョンは「ちか 1かい」から。モヤを はらすたびに 1かい おりて、てきが つよく なる（quest.ts の TILE_TIERS を 上から じゅんに）。
 * - 連続日数・「◯にちぶり」・のこり時間は 作らない（責めない）。
 */
import { TILE_TIERS } from './quest';
import type { EnemyTier } from './session';
import { SPECIAL_GAUGE_MAX } from './battle';

export type DungeonTheme = 'treasure' | 'friends' | 'review' | 'special' | 'calculation';

/** テーマの ならび（この じゅんに 1日ずつ めぐる）。 */
export const DUNGEON_THEMES: readonly DungeonTheme[] = ['treasure', 'friends', 'review', 'special', 'calculation'];

export interface DungeonThemeDef {
  id: DungeonTheme;
  /** 「おたからデー」 */
  name: string;
  /** ホームの ボタンに 出す ひとこと */
  perk: string;
  /** ダイアログの せつめい（1〜2ぎょう） */
  desc: string;
  /** なかまに なる 確率の ばいりつ（なかまデーは 2） */
  dropMul: number;
  /** レアな子が 出やすい（なかまデー） */
  rareUp: boolean;
  /** ひらいた しまの 問題を まぜて 出す（おさらいデー） */
  mix: boolean;
  /** いっぱつ せいかいで たまる ひっさつゲージ（ひっさつデーは 2） */
  gaugeGain: number;
  /** はじめから たまっている ひっさつゲージ（ひっさつデーは まんたん） */
  gaugeStart: number;
}

const base = { dropMul: 1, rareUp: false, mix: false, gaugeGain: 1, gaugeStart: 0 };

export const DUNGEON_THEME_DEFS: Readonly<Record<DungeonTheme, DungeonThemeDef>> = {
  treasure: { ...base, id: 'treasure', name: 'おたからデー', perk: 'メダルが おおめ！', desc: 'きょうの はじめての クリアは メダルが おおめ！' },
  friends: { ...base, id: 'friends', name: 'なかまデー', perk: 'なかまに なりやすい！', desc: 'かけモンが なかまに なりやすさ 2ばい！ レアな子も 出やすいよ！', dropMul: 2, rareUp: true },
  review: { ...base, id: 'review', name: 'おさらいデー', perk: 'いろんな だんが 出る！', desc: 'ひらいた しまの もんだいが まざって 出るよよ！', mix: true },
  calculation: { ...base, id: 'calculation', name: 'けいさんデー', perk: 'いろんな けいさん！', desc: '九九と たしひき、わけるアタックを おぼえたら わりざんも！' },
  special: { ...base, id: 'special', name: 'ひっさつデー', perk: 'ひっさつ うちほうだい！', desc: 'ひっさつゲージが はじめから まんたん！ たまるのも 2ばい はやいよ！', gaugeGain: 2, gaugeStart: SPECIAL_GAUGE_MAX },
};

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/**
 * 日付キー（YYYY-MM-DD）→ 1970-01-01 からの 日数。タイムゾーンに よらない（キーの 年月日だけで 数える）。
 * 読めない キーは null。
 */
export function dayNumber(dayKey: string): number | null {
  const m = DAY_KEY.exec(dayKey);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  // 2月30日の ような ありえない 日付は はじく
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return Math.round(ms / DAY_MS);
}

/** その日の テーマ（同じ日は いつも 同じ・つぎの日は かならず ちがう テーマ）。読めない 日付は さいしょの テーマ。 */
export function dungeonThemeOf(dayKey: string, arithmeticEnabled = true): DungeonTheme {
  const n = dayNumber(dayKey) ?? 0;
  const size = DUNGEON_THEMES.length;
  const theme = DUNGEON_THEMES[((n % size) + size) % size];
  return theme === 'calculation' && !arithmeticEnabled ? 'review' : theme;
}

export function dungeonThemeDef(dayKey: string, arithmeticEnabled = true): DungeonThemeDef {
  return DUNGEON_THEME_DEFS[dungeonThemeOf(dayKey, arithmeticEnabled)];
}

/** つぎの日の 日付キー（月末・年末・うるう年も 正しく すすむ）。読めない キーは そのまま。 */
export function nextDayKey(dayKey: string): string {
  const n = dayNumber(dayKey);
  if (n === null) return dayKey;
  const d = new Date((n + 1) * DAY_MS);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/** あしたの テーマ（「あしたは ○○デー」の あんない）。 */
export function tomorrowTheme(dayKey: string, arithmeticEnabled = true): DungeonThemeDef {
  return dungeonThemeDef(nextDayKey(dayKey), arithmeticEnabled);
}

export interface DungeonState {
  /** さいごに ダンジョンの ごほうびを もらった日（YYYY-MM-DD）。まだなら '' */
  dungeonDay: string;
  /** これまでに いちばん ふかく おりた かいすう（ちか ○かい）。0 = まだ */
  dungeonBest: number;
}

export function freshDungeon(): DungeonState {
  return { dungeonDay: '', dungeonBest: 0 };
}

/** きょうの ダンジョンは もう クリアしたか。 */
export function dungeonCleared(state: Pick<DungeonState, 'dungeonDay'>, today: string): boolean {
  return state.dungeonDay !== '' && state.dungeonDay === today;
}

/** ホームの ボタンの 3つの じょうたい。 */
export type DungeonPhase =
  /** まだ ひらいていない（さいしょの ぼうけんを クリアすると ひらく） */
  | 'locked'
  /** きょうは まだ クリアしていない */
  | 'open'
  /** きょうは クリア！（れんしゅうは できる） */
  | 'cleared';

/** unlocked: さいしょの ぼうけんを 1回 おえている。 */
export function dungeonPhase(state: Pick<DungeonState, 'dungeonDay'>, today: string, unlocked: boolean): DungeonPhase {
  if (!unlocked) return 'locked';
  return dungeonCleared(state, today) ? 'cleared' : 'open';
}

/**
 * ふかい かい（ちか 7〜12かい）の つよさ。ちか 6かい（モヤ ×3・こうげき ×2）から さらに つよく なる。
 * そだてた パーティの うでだめし（負けは ない: げんきが 0 でも はんぶん ふっかつ）。はらした時の メダルも 多い。
 */
export const DEEP_TIERS: readonly EnemyTier[] = [
  { level: 7, hpMul: 3.5, attackMul: 2.35, defeatBonus: 3, big: false },
  { level: 8, hpMul: 4, attackMul: 2.5, defeatBonus: 3, big: false },
  { level: 9, hpMul: 4.5, attackMul: 2.5, defeatBonus: 4, big: false },
  { level: 10, hpMul: 5, attackMul: 2.75, defeatBonus: 4, big: false },
  { level: 11, hpMul: 5.5, attackMul: 2.75, defeatBonus: 5, big: false },
  { level: 12, hpMul: 6, attackMul: 3, defeatBonus: 5, big: false },
];

/** ふかい かいが はじまる ところ（ちか 7かい）。 */
export const DEEP_FLOOR = TILE_TIERS.length + 1;
export const DUNGEON_MULTI_FLOOR = 3;

/** At most one advanced fact on entry to each of two deep floors. */
export function deepDungeonQuestions(progress: AdvancedProgress, d3: boolean, rng: Rng) {
  const questions: Partial<Record<number, Question>> = {};
  const first = rng() < 0.5 ? 6 : 7;
  if (rng() < 0.65) questions[first] = makeOmiyageQuestions(progress.m3, 1, rng, progress.m3Full)[0];
  if (d3 && rng() < 0.65) questions[13 - first] = makeRemainderQuestions(progress.d3, 1, rng)[0];
  return questions;
}

export function dungeonWaveSize(floor: number): 1 | 2 | 3 {
  return dungeonRank(floor).size;
}

/**
 * ダンジョンの てきの つよさ: ちか 1かい（マス 1 と 同じ）から、はらすたびに 1だんかい つよく なる。
 * ちか 6かい までは ぼうけんマップの マスと 同じ。ちか 7かい からは さらに つよく なる（ちか 12かい より 下は 同じ）。
 */
export const DUNGEON_TIERS: readonly EnemyTier[] = [...TILE_TIERS.map((t) => ({ ...t, big: false })), ...DEEP_TIERS];

/** いちばん ふかい きろくを こうしん した時の ボーナス（メダル）。はじめての 1回は きろくなしからなので つかない。 */
export const DUNGEON_RECORD_BONUS = 3;

/** しんきろくの ボーナス: まえの きろく（1かい いじょう）より ふかく おりた時だけ。 */
export function dungeonRecordBonus(prevBest: number, floors: number): number {
  return prevBest > 0 && Math.floor(floors) > prevBest ? DUNGEON_RECORD_BONUS : 0;
}

/** いま いる かい（ちか ○かい）: はらした かず ＋ 1。 */
export function dungeonFloor(cleared: number): number {
  return Math.max(0, Math.floor(cleared)) + 1;
}

export function dungeonMedalCap(theme: DungeonTheme, first: boolean): number {
  return first ? theme === 'treasure' ? 16 : 14 : 6;
}

/** しんきろくの メダルも クリアの ごうけいに ふくめる。 */
export function dungeonReward(theme: DungeonTheme, floors: number, firstTry: number, first: boolean, recordBonus: number): number {
  const progress = Math.floor((floors + firstTry) / 4);
  const treasureBonus = first && theme === 'treasure' && progress >= 4 ? 1 : 0;
  const base = first ? 10 + progress + treasureBonus : 4 + Math.floor(progress / 2);
  return Math.min(dungeonMedalCap(theme, first), base + recordBonus);
}

/**
 * クリアを 記録する（もとの状態は 書きかえない）。
 * - day: ダンジョンに 入った日（とちゅうで 0時を こえても、入った日の ぶんとして 数える）。
 * - その日の さいしょの クリアなら first = true（ごほうびを もらえる）。れんしゅう（practice）は 日付を うごかさない。
 * - いちばん ふかい かいすうは れんしゅうでも のびる（へらない）。
 */
export function completeDungeon(state: DungeonState, day: string, floors: number, practice: boolean): { state: DungeonState; first: boolean; newBest: boolean } {
  const first = !practice && dayNumber(day) !== null && state.dungeonDay !== day;
  const reached = Math.max(0, Math.floor(floors));
  const newBest = reached > state.dungeonBest;
  return {
    state: { dungeonDay: first ? day : state.dungeonDay, dungeonBest: newBest ? reached : state.dungeonBest },
    first,
    newBest,
  };
}
