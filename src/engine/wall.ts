import { minionStars, wallRank } from './enemyStars';
import type { Equipment } from './shop';
import { STAGE_ORDER } from '../data/stages';
import { NUSHI_MAX_QUESTIONS, spilloverHits } from './battle';
/**
 * 「かべバトル」（おおモヤ③・おおモヤ⑥・ぬし）の 純粋なロジック（Vitest でテスト）。
 *
 * しま 1つに かべは 3か所だけ。ふつうの マス（①②④⑤）と「きょうの ダンジョン」は いままでどおり 負けなしの「そだてる 場所」。
 *
 * ■ 守る 5つの やくそく
 *   ① 問題は いつも ぜんぶ 出る（9問）  ② まちがえても げんきは へらない  ③ 大きい数字は いつも 答え
 *   ④ 負けても メダル・おぼえ度・チケット・スタンプは ぜんぶ もちかえる  ⑤ そだてれば かならず こえられる
 *
 * ■ おおモヤ③⑥（9問しょうぶ）
 *   - 9問目までに モヤを 0 に できたら かち（さいごの 問題で かってに はれない。さいごの 問題は ×6〜×9 から 出る）。
 *   - げんきが 0: はんぶん ふっかつ ＋ てきの モヤが 8〜15% もどる（バトルは さいごまで つづく）。
 *
 * ■ ぬし（18問しょうぶ）
 *   - ×1〜×9 を 2回ずつ。18問で モヤを 0 に できたら かち。
 *   - げんきが つきるか、18問で たおせなければ てったい。
 *   - 2しゅうめに ぬしが おこって こうげきが つよく なる（いかり）。まもる だけでは かてない。
 *     → そだてていないと げんきが つきる。こうげき・たいりょく・ぼうぎょ・ひっさつ・◎ を そろえると たおしきれる。
 *
 * ■ きょうつう
 *   - 負けたら「おしい！ あと ○○！」で てったい。つぎは モヤが うすく なる「リベンジ」（ふつう −8%/回・さいだい −24%。かつと もどる）。
 *   - 保護者メニュー「てきの つよさ」: やさしい（モヤ×0.8・こうげき×0.5・リベンジ −12%）／ふつう／やりごたえ（モヤ×1.15・こうげき×1.25・リベンジ −5%）。
 *
 * 数字は ぜんぶ「5のしま かんさん」で もち、しまの たんい（scaleForDan）に なおして つかう。
 */
import { ISLAND_MONS, MONS, rarityOf, rolesOf, typeOf, wildRarityOf, type MonType, type Role } from '../data/monsters';
import { enemyAttackWith, pursuitWith, PARTNER_PURSUIT, teamMatchup, TRIANGLE, weakAgainst } from './affinity';
import type { Collection } from './gacha';
import type { PlusLevels } from './fusion';
import { canPlaceMember, damageTaken, rolePower, teamStats, type Party, type TeamStats } from './party';
import { makeQuestion } from './questions';
import { pick, shuffle, type Rng } from './rng';
import { BASE_UNIT, scaled, toUnit, unitOf } from './scale';
import { ADVENTURE_CHOICES, BOSS_CHOICES, scaleForDan, type BattlePlan, type Difficulty, type EnemyPlan } from './session';
import { skillAoeBonusValue, skillHealValue, skillOf } from './skills';
import { MAX_MASTERY, MULTIPLIERS, type MasteryMap } from './types';

/** かべの マス: 3 = おおモヤ③ / 6 = おおモヤ⑥ / 7 = ぬし。 */
export type WallTile = 3 | 6 | 7;
export const WALL_TILES: readonly WallTile[] = [3, 6, 7];
export const NUSHI_TILE: WallTile = 7;

export function isWallTile(index: unknown): index is WallTile {
  return index === 3 || index === 6 || index === 7;
}

/**
 * しまの「かべの もと」（5のしま かんさん・9問しょうぶの 数字）。おおモヤ③・⑥は しまごとの わりあいで きめる。
 * しまの 順番（1 → 10 → 5 → 2 → 3 → 4 → 6 → 7 → 8 → 9）で だんだん つよく なる。
 */
export const NUSHI_WALL: Readonly<Record<number, { hp: number; attack: number; rage: number }>> = {
  1: { hp: 520, attack: 15, rage: 5 },
  10: { hp: 900, attack: 20, rage: 10 },
  5: { hp: 1180, attack: 20, rage: 10 },
  2: { hp: 1450, attack: 45, rage: 15 },
  3: { hp: 1620, attack: 45, rage: 15 },
  4: { hp: 1880, attack: 55, rage: 20 },
  6: { hp: 2120, attack: 55, rage: 20 },
  7: { hp: 2670, attack: 60, rage: 25 },
  8: { hp: 2900, attack: 65, rage: 25 },
  9: { hp: 3170, attack: 70, rage: 30 },
  11: { hp: 3450, attack: 70, rage: 30 },
  // やみ・ひかりは 3すくみの ガードが ないぶん、モヤと こうげきを ひかえめに。
  12: { hp: 2590, attack: 60, rage: 20 },
  15: { hp: 2710, attack: 70, rage: 20 },
  13: { hp: 2830, attack: 60, rage: 20 },
  14: { hp: 2900, attack: 60, rage: 20 },
  16: { hp: 3000, attack: 65, rage: 20 },
  18: { hp: 3120, attack: 65, rage: 20 },
  17: { hp: 3240, attack: 65, rage: 25 },
  19: { hp: 2950, attack: 75, rage: 25 },
};
export const WALL_BASE: Readonly<Record<number, { hp: number; attack: number }>> = NUSHI_WALL;
const LAST_BASE = NUSHI_WALL[9];

/** おおモヤ③・⑥の つよさ（しまの「かべの もと」に たいする わりあい）。 */
export const BIG_MOYA_RATIO: Readonly<Record<number, readonly [number, number]>> = {
  1: [0.58, 0.76],
  10: [0.46, 0.56],
  5: [0.44, 0.50],
  2: [0.42, 0.52],
  3: [0.38, 0.46],
  4: [0.38, 0.46],
  6: [0.34, 0.44],
  7: [0.34, 0.44],
  8: [0.34, 0.44],
  9: [0.34, 0.44],
};

/** げんきが 0 に なった時に もどる モヤ（ふつうは さいだいの モヤの 10%）。 */
export const WALL_REGEN = 0.10;
/** てきが こうげきしてくる間かく（2問ごと）。 */
export const WALL_ATTACK_EVERY = 2;
/** さいごの 問題は ×6〜×9 から 出る（運の ふれはばを へらす）。 */
export const WALL_LAST_FROM = 6;
/** リベンジが きく 回数（3回 負けた ぶんまで）。 */
export const REVENGE_MAX_LOSSES = 3;

/** 「てきの つよさ」ごとの かべの 数字。 */
export const WALL_DIFFICULTY: Readonly<Record<Difficulty, { hpMul: number; attackMul: number; revenge: number; regen: number }>> = {
  easy: { hpMul: 0.8, attackMul: 0.5, revenge: 0.12, regen: 0.08 },
  normal: { hpMul: 1, attackMul: 1, revenge: 0.08, regen: WALL_REGEN },
  hard: { hpMul: 1.15, attackMul: 1.25, revenge: 0.05, regen: 0.15 },
};

/** おおモヤに つつまれていた ★2 の なかま。 */
export const WALL_REWARD: Readonly<Record<WallTile, { mon: boolean }>> = {
  3: { mon: true },
  6: { mon: false },
  7: { mon: false },
};

export function wallMedals(tile: WallTile, won: boolean, firstWin: boolean, firstTry: number, answered: number): number {
  if (!won) return Math.min(3, 1 + Math.floor(firstTry / 3));
  const perfect = answered > 0 && firstTry === answered;
  if (!firstWin) return (tile === NUSHI_TILE ? 5 : 4) + Number(perfect);
  if (tile === NUSHI_TILE) return 14 + Number(firstTry >= 7);
  return (tile === 3 ? 10 : 12) + (perfect ? 2 : Number(firstTry >= 6));
}

/** かべの よびな（「おおモヤ③」「ぬし」）。 */
export function wallName(tile: WallTile): string {
  return tile === 3 ? 'おおモヤ③' : tile === 6 ? 'おおモヤ⑥' : 'ぬし';
}

const round5 = (v: number) => Math.max(5, Math.round(v / 5) * 5);

/** リベンジで うすく なる わりあい（0〜0.36。負けた 回数は 3回ぶんまで 数える）。 */
export function revengeCut(losses: number, difficulty: Difficulty = 'normal'): number {
  const n = Math.max(0, Math.min(REVENGE_MAX_LOSSES, Math.floor(Number.isFinite(losses) ? losses : 0)));
  return Math.round(n * WALL_DIFFICULTY[difficulty].revenge * 100) / 100;
}

// Power of a team at the intended growth tier on each island, in 5-unit terms.
const BOSS_POWER: Readonly<Partial<Record<number, number>>> = {
  1: 100, 10: 120, 5: 210, 2: 235, 3: 250, 4: 325, 6: 340, 7: 395, 8: 410, 9: 425,
};

export function recommendedWallPower(dan: number, tile: WallTile, difficulty: Difficulty, losses: number): number {
  const base = BOSS_POWER[dan] ?? 460 + 8 * Math.max(0, STAGE_ORDER.indexOf(dan) - 10);
  const tier = tile === 3 ? 0.75 : tile === 6 ? 0.9 : 1;
  return Math.round(scaled(base, unitOf(dan)) * tier * WALL_DIFFICULTY[difficulty].hpMul * (1 - revengeCut(losses, difficulty)));
}

/** かべの もとの つよさ（5のしま かんさん・ふつう・リベンジなし）。rage は ぬし だけ（おおモヤは 0）。 */
export function wallBase(dan: number, tile: WallTile): { hp: number; attack: number; rage: number } {
  const base = NUSHI_WALL[dan] ?? LAST_BASE;
  // Give careful first answers a clear path through the 8-times-table boss in 18 questions.
  if (tile === NUSHI_TILE) return { ...base, hp: dan === 8 ? base.hp * 0.75 : base.hp };
  const ratio = (BIG_MOYA_RATIO[dan] ?? [0.34, 0.46])[tile === 3 ? 0 : 1];
  return { hp: Math.round(base.hp * ratio), attack: round5(base.attack * ratio), rage: 0 };
}

/** ぬしの いかり（1しゅうごとに ふえる こうげき）を しまの たんいに なおした 数字。おおモヤは 0。 */
export function wallRage(dan: number, tile: WallTile, difficulty: Difficulty = 'normal'): number {
  const rage = wallBase(dan, tile).rage;
  if (rage <= 0) return 0;
  return scaled(round5(rage * WALL_DIFFICULTY[difficulty].attackMul), unitOf(dan));
}

/**
 * かべに いる子。ぬしの マスは しまの ぬし。おおモヤ③は しまの ★2、⑥は ★3 の子
 * （3すくみの「◎」が いきる ように、ほのお・みず・くさ の子を 先に えらぶ）。
 */
export function wallEnemyId(dan: number, tile: WallTile): string {
  const island = ISLAND_MONS[dan] ?? ISLAND_MONS[5];
  if (tile === NUSHI_TILE) return island.bossId;
  const rarity = tile === 3 ? 2 : 3;
  const sameRarity = island.wildIds.filter((id) => rarityOf(id) === rarity);
  return sameRarity.find((id) => TRIANGLE.includes(typeOf(id))) ?? sameRarity[0] ?? island.wildIds[0];
}

/** かべの てき（しまの たんいに なおした 数字。losses = これまでに 負けた 回数 → リベンジ）。 */
function wallBudget(dan: number, tile: WallTile, difficulty: Difficulty, losses: number): EnemyPlan {
  const base = wallBase(dan, tile);
  const d = WALL_DIFFICULTY[difficulty];
  const five: EnemyPlan = {
    hp: Math.round(base.hp * d.hpMul * (1 - revengeCut(losses, difficulty))),
    attack: round5(base.attack * d.attackMul),
  };
  return scaleForDan(five, dan);
}

export function wallEnemy(dan: number, tile: WallTile, difficulty: Difficulty = 'normal', losses = 0): EnemyPlan {
  const budget = wallBudget(dan, tile, difficulty, losses);
  const hp = budget.hp - wallMinions(dan, tile, difficulty, losses).reduce((sum, minion) => sum + minion.hp, 0);
  const id = wallEnemyId(dan, tile);
  const e: EnemyPlan = { ...budget, hp, id, stars: wallRank(dan, tile).stars, type: typeOf(id), big: tile !== NUSHI_TILE };
  return e;
}

/** かべのおとも。しまの 順番に 合わせて 少しずつ ふえる。 */
export function wallMinionIds(dan: number, tile: WallTile): string[] {
  const { size } = wallRank(dan, tile);
  const island = ISLAND_MONS[dan] ?? ISLAND_MONS[5];
  const leaderId = wallEnemyId(dan, tile);
  const candidates = island.wildIds.filter((id) => id !== leaderId);
  const first = candidates.find((id) => rarityOf(id) === 1) ?? candidates[0];
  const rest = candidates.filter((id) => id !== first);
  const second = rest.find((id) => rarityOf(id) === 2 && typeOf(id) !== typeOf(first)) ?? rest[0];
  return [first, second].filter(Boolean).slice(0, size - 1);
}

/** かべの おとも（しまの たんいに なおした 数字）。 */
export function wallMinions(dan: number, tile: WallTile, difficulty: Difficulty = 'normal', losses = 0): EnemyPlan[] {
  const budget = wallBudget(dan, tile, difficulty, losses);
  const ids = wallMinionIds(dan, tile);
  const hpShares = ids.length === 2 ? [0.14, 0.11] : [0.18];
  return ids.map((id, idx) => ({
    hp: Math.max(1, Math.round(budget.hp * hpShares[idx])),
    attack: Math.max(1, Math.round(budget.attack * (idx === 0 ? 0.35 : 0.3))),
    id,
    type: typeOf(id),
    rarity: wildRarityOf(id),
    stars: minionStars(wallRank(dan, tile).stars),
    minion: true,
    attackEvery: 4 + idx,
  }));
}

export interface WallOptions {
  dan: number;
  tile: WallTile;
  difficulty?: Difficulty;
  /** これまでに 負けた 回数（リベンジ） */
  losses?: number;
  /** かべの スリル（じかん＆まちがい） */
  thrill?: boolean;
}

/**
 * かべバトルの よてい: だん×1〜だん×9 を 1回ずつ（ばらばら・さいごの 問題は ×6〜×9）。
 * 出題・問題数・おぼえ度の 判定は つよさの せっていにも パーティにも よらない。
 */
export function buildWall(rng: Rng, opts: WallOptions): BattlePlan {
  const { dan, tile } = opts;
  const difficulty = opts.difficulty ?? 'normal';
  const losses = opts.losses ?? 0;
  const nushi = tile === NUSHI_TILE;
  const last = pick(rng, MULTIPLIERS.filter((b) => b >= WALL_LAST_FROM));
  const order = [...shuffle(rng, MULTIPLIERS.filter((b) => b !== last)), last];
  if (nushi) {
    for (let lap = 1; lap < NUSHI_LAPS; lap++) {
      const next = shuffle(rng, MULTIPLIERS);
      if (next[0] === order[order.length - 1]) next.push(next.shift()!);
      order.push(...next);
    }
  }
  // ぬしは 4たく、おおモヤは いつもの ぼうけんと 同じ 3たく
  const choices = tile === NUSHI_TILE ? BOSS_CHOICES : ADVENTURE_CHOICES;
  const questions = order.map((b) => makeQuestion(b, choices, rng, dan));
  const leader = wallEnemy(dan, tile, difficulty, losses);
  const minions = wallMinions(dan, tile, difficulty, losses);
  return {
    questions,
    enemies: [{ ...leader, ...(minions.length > 0 ? { minions } : {}) }],
    attackEvery: WALL_ATTACK_EVERY,
    difficulty,
    wall: { regen: WALL_DIFFICULTY[difficulty].regen, thrill: opts.thrill === true, ...(nushi ? { nushi: true, rage: wallRage(dan, tile, difficulty) } : {}) },
  };
}

export const NUSHI_LAPS = NUSHI_MAX_QUESTIONS / MULTIPLIERS.length;

/* ───── かべの 予報 ───── */

export type ForecastLevel = 'good' | 'even' | 'hard';
export const FORECAST_LABEL: Readonly<Record<ForecastLevel, string>> = { good: 'いけそう！', even: 'いい しょうぶ！', hard: 'まだ つよい…' };
/** 予報の さかいめ（みこみの ダメージ ÷ モヤ）。 */
export const FORECAST_GOOD = 1.1;
export const FORECAST_EVEN = 0.92;

export interface WallForecast {
  level: ForecastLevel;
  /** みこみの ダメージ ÷ モヤ */
  ratio: number;
  /** 9問（ぬしは 18問）で へらせる みこみの モヤ */
  expected: number;
  hp: number;
  /** げんきが 0 に なる みこみの 回数 */
  downs: number;
  /** とくいな子（◎）が ガードできる */
  guard: boolean;
  /** なかまに ◎ の子が いる（ついげき 2ばい） */
  goodAlly: boolean;
}

/** おぼえ度から みた いっぱつ せいかいの みこみ（ほうせきが ひかるほど 高い）。 */
export function expectedAccuracy(mastery: MasteryMap): number {
  const rate = [0.6, 0.8, 0.95];
  const sum = MULTIPLIERS.reduce((n, b) => n + rate[Math.min(MAX_MASTERY, mastery[b]?.level ?? 0)], 0);
  return sum / MULTIPLIERS.length;
}

export function expectedCounterRate(mastery: MasteryMap, difficulty: Difficulty): number {
  if (difficulty === 'easy') return 0;
  return MULTIPLIERS.reduce((sum, b) => {
    const level = mastery[b]?.level ?? 0;
    return sum + (level === 0 ? 0 : level === 1 ? 0.2 : 0.05);
  }, 0) / MULTIPLIERS.length;
}

/**
 * かべの 予報: いまの パーティが 9問で へらせる モヤの みこみ と、かべの モヤを くらべる。
 * team・enemy は しまの たんいの 数字（teamStats に unitOf(dan) を わたした もの・wallEnemy）。
 */
export function forecastWall(
  team: TeamStats,
  enemy: Pick<EnemyPlan, 'hp' | 'attack' | 'type' | 'stars'>,
  dan: number,
  accuracy = 0.85,
  regen = WALL_REGEN,
  /** ぬし（18問）: 1しゅうごとに ふえる こうげき（しまの たんい）。わたすと ぬしの ルールで みこむ */
  nushi: { rage: number } | null = null,
  /** おとも（わたした時は 複数敵＋スキル込みで みこむ） */
  minions: readonly Pick<EnemyPlan, 'hp' | 'attack' | 'type' | 'attackEvery'>[] = [],
  counterRate = 0,
  difficulty: Difficulty = 'normal',
): WallForecast {
  const unit = team.unit ?? BASE_UNIT;
  const acc = Math.max(0, Math.min(1, accuracy));
  const total = MULTIPLIERS.length;
  const affinity = teamMatchup(team.partnerType, team.allyTypes ?? [], enemy.type);
  const gear = team.gear;
  const quickShare = gear?.quickMs ? 0.35 : 0.25;
  const weaponPursuit = (gear?.pursuit ?? 0) + quickShare * (gear?.quickPursuit ?? 0);
  const quickExtra = gear?.quickMs ? dan * 5 * 0.1 * 0.5 * acc : 0;
  // Sample expected first misses; new facts and easy difficulty do not counter.
  let counterPressure = 0.5;
  let counterGuard = gear?.counterGuard === true;
  const counterDamage = () => {
    counterPressure += counterRate;
    if (counterPressure < 1) return 0;
    counterPressure -= 1;
    if (counterGuard) {
      counterGuard = false;
      return 0;
    }
    return damageTaken(unit * 2, team.defense, unit, unit * 2);
  };
  let openingBarrier = gear?.openBarrier === true;
  let feather = gear?.revive === true;
  const useFeather = (hp: number) => {
    if (hp > 0 || !feather) return hp;
    feather = false;
    return team.maxHp;
  };
  const openBlock = (damage: number) => {
    if (damage <= 0 || !openingBarrier) return damage;
    openingBarrier = false;
    return toUnit(damage / 2, unit);
  };
  const perAnswer = weaponPursuit +
    team.pursuits.reduce((n, v, i) => n + pursuitWith(v, affinity.allies[i] ?? 'even'), 0) + (affinity.partner === 'good' ? scaled(PARTNER_PURSUIT, unit) : 0);
  const hitWith = (attack: number) => damageTaken(enemyAttackWith(attack, affinity.guard, affinity.exposed, unit), team.defense, unit, attack);
  const hit = hitWith(enemy.attack);
  if (nushi || minions.length > 0) {
    const totalHp = enemy.hp + minions.reduce((n, m) => n + m.hp, 0);
    const skills = (team.allyIds ?? []).map((id) => skillOf(id)).filter((sk): sk is NonNullable<typeof sk> => sk !== null);
    const minionAff = minions.map((m) => teamMatchup(team.partnerType, team.allyTypes ?? [], m.type));
    const minionHitWith = (idx: number) => {
      const m = minions[idx];
      const af = minionAff[idx];
      return damageTaken(enemyAttackWith(m.attack, af.guard, af.exposed, unit), team.defense, unit, m.attack);
    };
    const maxHps = [enemy, ...minions].map((e) => e.hp);
    const hps = maxHps.slice();
    let partyHp = team.maxHp;
    let expected = 0;
    let firstTries = 0;
    let specials = 0;
    let downs = 0;
    let barrier = 0;
    let barrierHalf = 0;
    const skillFired = skills.map(() => 0);
    const applyBlock = (rawDmg: number) => {
      if (rawDmg <= 0) return 0;
      if (barrier > 0) {
        barrier -= 1;
        return 0;
      }
      if (barrierHalf > 0) {
        barrierHalf -= 1;
        return toUnit(rawDmg / 2, unit);
      }
      return openBlock(rawDmg);
    };
    const limit = nushi ? NUSHI_MAX_QUESTIONS : total;
    const answerBase = dan * 5 * (1 + (nushi ? 0.25 * acc : 0));
    for (let n = 1; n <= limit && partyHp > 0; n++) {
      const target = hps.findIndex((hp) => hp > 0);
      if (target < 0) break;
      const targetAffinity = target === 0 ? affinity : minionAff[target - 1];
      const pursuit = team.pursuits.reduce((sum, value, idx) => sum + pursuitWith(value, targetAffinity.allies[idx] ?? 'even'), 0)
        + (targetAffinity.partner === 'good' ? scaled(PARTNER_PURSUIT, unit) : 0);
      let dmg = answerBase + (pursuit + weaponPursuit) * acc + quickExtra;
      let aoeBonus = 0;
      if (Math.floor(firstTries / 5) > specials) {
        specials += 1;
        dmg += (team.specialHits - 1) * answerBase;
      }
      if (!nushi && n === total) dmg += (team.specialHits - 1) * dan * 7.5;
      skills.forEach((sk, idx) => {
        if (Math.floor(firstTries / sk.maxGauge) > skillFired[idx]) {
          skillFired[idx] += 1;
          if (sk.kind === 'hp' || sk.kind === 'kuku') partyHp = Math.min(team.maxHp, partyHp + skillHealValue(sk, unit));
          if (sk.kind === 'def' || sk.kind === 'kuku') {
            barrier = Math.max(barrier, sk.barrierHits);
            barrierHalf = Math.max(barrierHalf, sk.barrierHalfHits);
          } else if (sk.kind === 'sp') dmg += sk.extraHits * answerBase;
          else if (sk.kind === 'atk') aoeBonus += skillAoeBonusValue(sk, unit);
        }
      });
      if (aoeBonus > 0) {
        dmg += aoeBonus;
        hps.forEach((hp, idx) => {
          if (idx === target || hp <= 0) return;
          const direct = Math.min(hp, answerBase + aoeBonus);
          hps[idx] -= direct;
          expected += direct;
        });
      }
      const overflow = dmg - hps[target];
      hps[target] = Math.max(0, -overflow);
      for (const { index, damage } of spilloverHits(hps, target, overflow)) hps[index] -= damage;
      expected += dmg;
      firstTries += acc;
      if (hps.every((hp) => hp === 0)) {
        // Keep the remaining question budget in the forecast after an early win.
        // Comparing only damage until the kill made a faster clear look weaker.
        const remaining = limit - n;
        expected += remaining * (answerBase + perAnswer * acc + quickExtra);
        if (!nushi && remaining > 0) expected += (team.specialHits - 1) * dan * 7.5;
        break;
      }

      if (n === limit) break;
      partyHp -= applyBlock(counterDamage());
      for (let idx = 0; idx < hps.length; idx++) {
        const every = idx === 0 ? WALL_ATTACK_EVERY : minions[idx - 1].attackEvery ?? 4;
        const offset = idx === 0 ? Number((enemy.stars ?? 1) >= 4) : 0;
        const due = hps[idx] > 0 && (n + offset) % every === 0;
        if (!due && !(idx === 0 && partyHp <= 0)) continue;
        const bossAtk = enemy.attack + (nushi ? Math.floor((n - 1) / total) * nushi.rage : 0);
        if (due && partyHp > 0) partyHp -= applyBlock(idx === 0 ? hitWith(bossAtk) : minionHitWith(idx - 1));
        const retreat = difficulty === 'hard' || (difficulty === 'normal' && downs > 0);
        if (retreat) partyHp = useFeather(partyHp);
        if (partyHp > 0) continue;
        downs += 1;
        if (retreat) break;
        partyHp = Math.ceil(team.maxHp / 2);
        if (nushi) continue;
        const regenIdx = hps[0] > 0 ? 0 : idx;
        const restored = Math.min(maxHps[regenIdx] - hps[regenIdx], Math.round(maxHps[regenIdx] * regen));
        hps[regenIdx] += restored;
        expected -= restored;
      }
    }
    const ratio = totalHp > 0 ? Math.max(0, expected) / totalHp : 9;
    return {
      level: ratio >= FORECAST_GOOD ? 'good' : ratio >= FORECAST_EVEN ? 'even' : 'hard',
      ratio,
      expected: Math.round(Math.max(0, expected)),
      hp: totalHp,
      downs,
      guard: affinity.guard,
      goodAlly: affinity.allies.includes('good'),
    };
  }
  const answers = dan * MULTIPLIERS.reduce((n, b) => n + b, 0);
  const pursuit = perAnswer * total * acc;
  // ひっさつ: いっぱつ せいかい 5回で 1回（さいごの 問題の 前までに たまれば）。みんなで フィニッシュは かならず 出る（×6〜×9 の どれか）
  const special = (total - 1) * acc >= 5 ? (team.specialHits - 1) * dan * 5 : 0;
  const finish = (team.specialHits - 1) * dan * 7.5;
  // モヤモヤだま: 2問ごと（さいごの 問題の あとは とんでこない）
  let hp = team.maxHp;
  let downs = 0;
  for (let n = 1; n <= total; n++) {
    hp -= openBlock(counterDamage());
    if (hp > 0 && n < total && n % WALL_ATTACK_EVERY === 0) hp -= openBlock(hit);
    if (downs > 0) hp = useFeather(hp);
    if (hp <= 0) {
      downs += 1;
      hp = Math.ceil(team.maxHp / 2);
    }
  }
  const expected = answers + pursuit + special + finish + quickExtra * total - downs * Math.round(enemy.hp * regen);
  const ratio = enemy.hp > 0 ? expected / enemy.hp : 9;
  return {
    level: ratio >= FORECAST_GOOD ? 'good' : ratio >= FORECAST_EVEN ? 'even' : 'hard',
    ratio,
    expected: Math.round(expected),
    hp: enemy.hp,
    downs,
    guard: affinity.guard,
    goodAlly: affinity.allies.includes('good'),
  };
}

export interface ForecastHints {
  /** なかまの せきが あいていて、つれていける子が いる */
  emptySlot: boolean;
  /** いますぐ しんか できる子が いる */
  canEvolve: boolean;
  /** リベンジで うすく なっている わりあい（0 = なし） */
  revenge: number;
}

/** 予報の りゆう（1ぎょう）。いちばん ききそうな ことを 1つだけ いう。 */
export function forecastReason(f: WallForecast, enemyType: MonType | undefined, hints: ForecastHints): string {
  const counter = enemyType ? weakAgainst(enemyType) : null;
  if (f.level === 'good') {
    if (f.goodAlly) return '◎ とくいな なかまの ついげきが 2ばい！';
    if (f.guard) return '◎ とくいな子が ガードして くれる！';
    if (hints.revenge > 0) return 'リベンジで モヤが うすく なってる！';
    return 'いまの なかまなら いける！';
  }
  if (hints.emptySlot) return 'なかまを 2ひき つれて いこう！';
  if (counter && !f.goodAlly) return `◎ ${counter}の なかまが いると つよいよ`;
  if (f.downs > 0) return '❤ たいりょく・🛡 ぼうぎょの なかまで ダウンを ふせごう';
  if (hints.canEvolve) return 'がったいで しんか させると つよく なるよ';
  if (hints.revenge > 0) return 'リベンジで モヤが うすく なってる！ あと すこし！';
  return f.level === 'even' ? 'ひっさつを うまく つかえば いける！' : 'ぼうけんで なかまを そだてよう';
}

/* ───── かべに 合わせた おすすめ編成 ───── */

export interface WallRecommendContext {
  dan: number;
  enemy: Pick<EnemyPlan, 'hp' | 'attack' | 'type'>;
  /** おとも（いる時は 複数敵＋スキル込みで 予報する） */
  minions?: readonly Pick<EnemyPlan, 'hp' | 'attack' | 'type' | 'attackEvery'>[];
  /** あいぼうが しんか している */
  evolved: boolean | 1 | 2 | 3;
  partnerType?: MonType;
  equipment?: Equipment;
  plus?: PlusLevels;
  accuracy?: number;
  counterRate?: number;
  regen?: number;
  difficulty?: Difficulty;
  /** ぬし（18問）の時: 1しゅうごとに ふえる こうげき */
  nushi?: { rage: number } | null;
}

/**
 * かべに 合わせた おすすめ: もっている子の 2ひきの くみあわせを ぜんぶ ためして、予報（みこみの ダメージ）が いちばん いい ふたり。
 * ◎（ついげき 2ばい・ガード）と ダウン回避（もどる モヤが へる）が そのまま 点に なる。
 * 同じ 点なら ダウンが 少ない → つよい子（ロールの レベル合計）→ ずかん順。
 */
export function recommendForWall(
  collection: Collection,
  pool: readonly string[],
  ctx: WallRecommendContext,
  roles: (id: string) => Role[] = rolesOf,
): Party {
  const mine = pool.filter((id) => (collection[id]?.count ?? 0) > 0 && MONS[id]);
  if (mine.length === 0) return [];
  const unit = unitOf(ctx.dan);
  const score = (party: readonly string[]) => {
    const f = forecastWall(
      teamStats(party, ctx.evolved, roles, ctx.partnerType, unit, ctx.equipment, ctx.plus),
      ctx.enemy,
      ctx.dan,
      ctx.accuracy,
      ctx.regen ?? WALL_REGEN,
      ctx.nushi ?? null,
      ctx.minions,
      ctx.counterRate,
      ctx.difficulty,
    );
    return { ratio: f.ratio, downs: f.downs, power: party.reduce((n, id) => n + rolePower(id, roles, ctx.plus?.[id]), 0) };
  };
  const combos: string[][] = [];
  for (let i = 0; i < mine.length; i++) {
    for (let j = i + 1; j < mine.length; j++) {
      if (canPlaceMember([mine[i]], mine[j])) combos.push([mine[i], mine[j]]);
    }
  }
  if (combos.length === 0) combos.push(...mine.map((id) => [id]));
  let best = combos[0];
  let bestScore = score(best);
  for (const c of combos.slice(1)) {
    const s = score(c);
    const better =
      s.ratio > bestScore.ratio + 1e-9 ||
      (Math.abs(s.ratio - bestScore.ratio) <= 1e-9 && (s.downs < bestScore.downs || (s.downs === bestScore.downs && s.power > bestScore.power)));
    if (better) {
      best = c;
      bestScore = s;
    }
  }
  // つよい子を 前に ならべる（同じなら ずかん順の まま）
  return best.slice().sort((x, y) => rolePower(y, roles, ctx.plus?.[y]) - rolePower(x, roles, ctx.plus?.[x]));
}

/** かべの すすみ（しま 1つぶん）。 */
export interface WallFlags {
  wall3?: boolean;
  wall6?: boolean;
  bossDefeated: boolean;
}

/** つぎに こえる かべ（ぜんぶ こえたら null）。 */
export function nextWallTile(p: WallFlags): WallTile | null {
  if (p.bossDefeated) return null;
  if (!p.wall3) return 3;
  if (!p.wall6) return 6;
  return NUSHI_TILE;
}

/** その かべに もう かったか。 */
export function wallWon(p: WallFlags, tile: WallTile): boolean {
  if (p.bossDefeated) return true;
  return tile === 3 ? p.wall3 === true || p.wall6 === true : tile === 6 ? p.wall6 === true : false;
}

/** この ぞくせいの かべに つよい ぞくせい（なければ null）。 */
export function counterType(enemyType: MonType | undefined): MonType | null {
  return enemyType ? weakAgainst(enemyType) : null;
}
