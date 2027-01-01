import { correctChoice, isOmiyage } from './advanced';
import { STAR_DROP_MULT, type EnemyStars } from './enemyStars';
import { isMythId, type MonType } from '../data/monsters';
import { enemyAttackWith, PARTNER_PURSUIT, pursuitWith, teamMatchup, type Matchup } from './affinity';
import { isQuickAnswer } from './battleBonuses';
import { rollsDrop } from './drops';
import { BASE_UNIT, hpUnitOf, scaled, toUnit } from './scale';
import { luckyMedals } from './shop';
import { damageTaken, SOLO_TEAM, type TeamStats } from './party';
import type { BattlePlan, Difficulty, EnemyPlan, WallRules } from './session';
import { learnedPartnerSkills, PARTNER_GAUGE_MAX, type PartnerSkillId } from './partnerSkills';
import { skillAoeBonusValue, skillHealValue, skillOf, type ActiveSkillDef, type SkillKind } from './skills';
import { isMultiplication, type Question, type QuestionResult } from './types';

export type BattleMode = 'adventure' | 'boss';

/** コンボがこの数の倍数になるとフィーバー突入。 */
export const FEVER_COMBO = 5;
/** フィーバーがつづく問題数。 */
export const FEVER_LENGTH = 3;
/** コンボおまけメダルがつき始めるコンボ数。 */
export const COMBO_BONUS_FROM = 3;
/** モヤを はらすたびに もらえる メダル（ぬしは さいごに 5）。 */
export const DEFEAT_BONUS: Record<BattleMode, number> = { adventure: 1, boss: 5 };
/** ひっさつゲージ: いっぱつ せいかいで ★1つ。5つで まんたん（まちがえても へらない）。 */
export const SPECIAL_GAUGE_MAX = 5;
/** かべの スリル: かんがえこむと てきが ちからを ためる（さいだい 2だんかい）。1だんかいで 次の こうげきが +5（5のしまの 数字）。 */
export const CHARGE_MAX = 2;
export const CHARGE_STEP = 5;
/** かべの スリル: 1だんかい ためるまでの 秒数（カウントダウンは 見せない）。 */
export const CHARGE_SECONDS = 18;
/** ぬしバトルの さいしょの 1しゅう（×1〜×9 を 1回ずつ）。ここまでは かならず 出る。 */
export const FIRST_LAP = 9;
export const NUSHI_MAX_QUESTIONS = FIRST_LAP * 2;

export interface EnemyState {
  stars?: EnemyStars;
  maxHp: number;
  hp: number;
  /** モヤモヤだまの つよさ */
  attack: number;
  /** だれか（ドロップ用）・ぞくせい（3すくみ用）・レア度・ドロップの 乱数。ない時は ドロップなし・ふつう */
  id?: string;
  type?: MonType;
  rarity?: 1 | 2 | 3;
  dropRoll?: number;
  /** はらした時の メダル（マスの つよさで ふえる）。ない時は いつもの数（ぼうけん +1・ぬし +5） */
  defeatBonus?: number;
  /** つよさの レベル（マス 1〜6・ダンジョンの ちか○かい）と、おおモヤか */
  level?: number;
  big?: boolean;
  /** おとも（2体目以降の 敵）か */
  minion?: boolean;
  /** この敵 独自の 攻撃カウント */
  attackEvery?: number;
  /** この敵の 現在の モヤモヤだま点灯数 */
  orbs?: number;
  /** このウェーブに 付属する おとも */
  minions?: EnemyPlan[];
}

export interface AllySkillState {
  id: string;
  gauge: number;
  maxGauge: number;
  kind: SkillKind;
  armed: boolean;
}

export interface EnemyHitDetail {
  index: number;
  hpBefore: number;
  hpAfterAnswer: number;
  hpAfter: number;
  pursuit: number[];
  pursuitMatchups: Matchup[];
  partnerPursuit: number;
  skillBonus: number;
  answerHits: number;
  defeated: boolean;
  drop: string | null;
}

export interface SkillUseEvent {
  slot: number;
  id: string;
  skill: ActiveSkillDef;
  action: 'triggered' | 'armed' | 'unarmed' | 'noop';
  reason?: string;
  healed?: number;
  barrier?: number;
  barrierHalf?: number;
}

export interface BattleState {
  deepQuestions?: BattlePlan['deepQuestions'];
  firstAdventure?: boolean;
  dan?: number;
  mode: BattleMode;
  difficulty: Difficulty;
  /** 出題順。通常ぼうけんは12問、ぬしは9問ずつ出る。 */
  questions: Question[];
  /** いま 何問目か（0 はじまり・とおし） */
  questionIndex: number;
  enemies: EnemyState[];
  enemyIndex: number;
  /** てきが こうげきしてくる間かく（問題数） */
  attackEvery: number;
  /** いまの問題で まちがえた回数 */
  misses: number;
  hintUsed: boolean;
  combo: number;
  maxCombo: number;
  /** フィーバーの残り問題数（0 = 通常） */
  feverLeft: number;
  /** あつめた メダル（げんきボーナスも ふくむ） */
  medalsEarned: number;
  gearMedalBonus?: number;
  defeatMedals?: number;
  gearCounterUsed?: boolean;
  gearReviveUsed?: boolean;
  results: QuestionResult[];
  finished: boolean;
  /** パーティの つよさ（HP・ついげき・ぼうぎょ・ひっさつ）。出題と おぼえ度には 関係しない */
  team: TeamStats;
  /** みんなの げんき（HP）。 */
  partyHp: number;
  /** げんきが 0 になった回数（てったいを ふくむ）。 */
  downs: number;
  /** ひっさつゲージ（0〜5） */
  gauge: number;
  /** ひっさつを かまえている（次の正解で 出る） */
  armed: boolean;
  /** ひっさつを 出した回数 */
  specials: number;
  /** モヤを はらした かず */
  cleared: number;
  /** ぬしの モヤ（HP）が 0 になって ふらふら（こうげきを やめる。さいごの問題で フィニッシュ） */
  dizzy: boolean;
  /** なかまの ついげきの 合計（リザルト用） */
  pursuitDamage: number;
  /** おわった時の げんきボーナス（medalsEarned に ふくまれる） */
  genkiBonus: number;
  /** この ぼうけんで なかまに なった子（バッグの中・3びきまで）。リザルトで まとめて あける */
  drops: string[];
  /** ドロップの 確率の ばいりつ（ダンジョンの なかまデー）。ない時は 1 */
  dropMul?: number;
  /** いっぱつ せいかいで たまる ひっさつゲージ（ダンジョンの ひっさつデーは 2）。ない時は 1 */
  gaugeGain?: number;
  /** かべバトル（おおモヤ③⑥・ぬし）の ルール。ない時は いつもの バトル */
  wall?: WallRules;
  defenseCap?: boolean;
  questionLimitReached?: boolean;
  /** おわった時に かったか。ふつうの バトルで クリアした時は 省略。 */
  won?: boolean;
  /** リーダーの モヤモヤだまの 点灯数。 */
  orbCount?: number;
  /** いまの 問題で もう モヤモヤだまが すすんだ（1問に 1回まで） */
  missOrb?: boolean;
  /** かべの スリル: てきが ためた ちから（0〜CHARGE_MAX）。次の こうげきで つかって 0 に もどる */
  charge?: number;
  /** かべバトル: げんきが 0 に なって モヤが もどった 回数 */
  regens?: number;
  /** いま 出ている てき ぜんいん（リーダー＋おとも）。ない時は [enemies[enemyIndex]] */
  field?: EnemyState[];
  /** いま ターゲット中の てき（field の インデックス） */
  targetIndex?: number;
  /** なかま 1体ずつの アクティブスキル状態 */
  allySkills?: AllySkillState[];
  partnerClears: number;
  partnerGauge: number;
  partnerArmed: PartnerSkillId | null;
  burstUsed?: boolean;
  /** 🛡 てっぺきバリア: 次の 敵攻撃を ぜんぶ ふせぐ のこり回数 */
  barrier?: number;
  /** 🛡 てっぺきバリア: 次の 敵攻撃を はんぶんに ふせぐ のこり回数 */
  barrierHalf?: number;
  cheerBarrier?: boolean;
  /** アクティブスキルを つかった 回数 */
  skillsUsed?: number;
}

export type Onomatopoeia = 'ドン！' | 'ドドン！' | 'キラーン！' | 'ドッカーン！';

/** てきの こうげき（モヤモヤだま）。 */
export interface AttackEvent {
  /** てきの もとの つよさ */
  raw: number;
  /** ぞくせいの 相性を かけた あとの つよさ。カウンターは raw と 同じ。 */
  scaled: number;
  /** とくいな子が まもった（「ガード！」） */
  guard: boolean;
  /** まもった子: なかまの スロット番号（あいぼうなら -1・ガードなしは null） */
  guardSlot: number | null;
  /** ガードが いなくて あいぼうが にがてだった（1.5ばい） */
  exposed: boolean;
  /** じっさいに へった げんき */
  damage: number;
  /** 🛡が ふせいだ量 */
  blocked: number;
  /** こうげきの あとの げんき（0 に なったら down） */
  hpAfter: number;
  /** げんきが 0 になった。 */
  down: boolean;
  /** ふっかつ後の げんき（down の時だけ hpAfter と ちがう） */
  hpRevived: number;
  /** げんきが 0 に なって てったい。 */
  retreat: boolean;
  cheerBarrierUsed?: boolean;
  /** ぬしの いかり（0 = 1しゅうめ・1 = 2しゅうめ …）。その ぶん こうげきが つよい（raw に ふくまれる） */
  rage: number;
  /** かべの スリル: つかった「ためた ちから」の だんかい と、その ぶん ふえた こうげき（raw に ふくまれる） */
  charge: number;
  chargeBonus: number;
  /** かべバトル: げんきが 0 に なって もどった モヤ（ふつうの バトル・ダウンなしは 0） */
  regen: number;
  /** かべバトル: モヤが もどった あとの てきの モヤ（regen が 0 の時は こうげき前と 同じ） */
  enemyHpAfter: number;
  /** 複数敵のとき: こうげきした てきの field インデックス（おとも 1・2 など。リーダー0 のときは 省略） */
  attackerIndex?: number;
  /** 🛡 てっぺきバリアで ダメージを 0 に ふせいだ */
  barrierBlocked?: boolean;
  /** 🛡 てっぺきバリアで ダメージを はんぶんに ふせいだ */
  barrierHalved?: boolean;
  featherRevived?: boolean;
}

export interface HitEvent {
  bridge?: true;
  quick?: boolean;
  preyCleared?: boolean;
  calculation?: 'add' | 'sub' | 'div';
  quotient?: number;
  moyaBreak?: boolean;
  type: 'hit';
  /** 大きく出る数字 = 答えの数（いつも これ） */
  damage: number;
  /** やり直しでの正解か（メダルなし・ついげきなし・ダメージは入る） */
  retry: boolean;
  /** この正解で もらえるメダル */
  medals: number;
  combo: number;
  /** この問題がフィーバー中だったか */
  fever: boolean;
  /** この正解でフィーバーに突入したか（次の問題から） */
  feverStarted: boolean;
  /**
   * ひっさつ: special = かまえてから 出した / finish = さいごの問題の「みんなで フィニッシュ」 / skill = パワーチャージ.
   * 答えの数が hits 回 れんぞくで 当たる。
   */
  special: null | { kind: 'special' | 'finish' | 'skill'; hits: number };
  /** なかま 1体ずつの ついげき（小さな数字）。やり直し・なかまなしは 空。3すくみで 2ばい・はんぶんに なる */
  pursuit: number[];
  /** なかま 1体ずつの あいしょう（pursuit と 同じ ならび） */
  pursuitMatchups: Matchup[];
  /** あいぼうが とくいな時の 小さな ついげき（+5）。ふつう・にがて・やり直しは 0 */
  partnerPursuit: number;
  /** この正解で はらした子が なかまに なった（バッグに とびこむ）。ならなければ null */
  drop: string | null;
  /** この1問で へった モヤ（答え × ヒット数 ＋ ついげき。のこりより 多くは へらない） */
  total: number;
  hpBefore: number;
  /** 答えの ぶんだけ へった ところ（ゲージの 白い帯） */
  hpAfterAnswer: number;
  /** ついげきも 入った あと（ゲージの なかまの色の帯） */
  hpAfter: number;
  /** モヤが はれた（ぼうけん: 次の ウェーブへ / さいごの問題: かならず） */
  enemyDefeated: boolean;
  /** ぬしが この正解で ふらふらに なった */
  dizzied: boolean;
  finished: boolean;
  /** この正解の あとの ひっさつゲージ */
  gauge: number;
  /** この正解で ゲージが まんたんに なった */
  gaugeFilled: boolean;
  /** この問題の あとに とんでくる モヤモヤだま（なければ null） */
  attack: AttackEvent | null;
  /** 複数敵のとき: この問題の あとに とんでくる モヤモヤだま ぜんぶ */
  attacks?: AttackEvent[];
  /** こうげきの番だったが、モヤを はらして（ふらふらにして）ふせいだ */
  attackPrevented: boolean;
  /** この問題の あとの モヤモヤだま（点灯数 0〜attackEvery−1。こうげき・はらした後は 0） */
  orbs: number;
  /** はらした かず（この正解まで） */
  cleared: number;
  /** おわった時だけ: げんきボーナス（通常戦は ノーダウンで +1） */
  genkiBonus: number;
  /** かべバトルの 問題が おわって、モヤを 0 に できなかった。 */
  lost: boolean;
  word: Onomatopoeia;
  /** ダメージを 与えた てき 1体ごとの 結果 */
  hits?: EnemyHitDetail[];
  /** ⚔ ぜんたいアタックが はつどう したか */
  aoe?: boolean;
  /** この正解で 発動・消費された 仲間スキルの スロット番号 */
  skillsFired?: number[];
  partnerSkill?: PartnerSkillId;
  /** この正解で 新たに「スキルOK！」になった 仲間スロット番号 */
  skillJustReady?: number[];
  /** この正解で モヤが 0 に なった てき（field の インデックス） */
  defeatedIndices?: number[];
}

export interface MissEvent {
  type: 'miss';
  chosen: number;
  correctAnswer: number;
  counter?: AttackEvent;
  rushed?: boolean;
  /** この まちがいで モヤモヤだまが 1つ すすんだ */
  orbAdvanced: boolean;
  /** まちがいの あとの モヤモヤだま（点灯数） */
  orbs: number;
}

export type BattleEvent = HitEvent | MissEvent;

function makeWaveField(leader: EnemyState, defaultEvery: number): EnemyState[] {
  const head: EnemyState = {
    maxHp: leader.maxHp,
    hp: leader.hp,
    attack: leader.attack,
    id: leader.id,
    type: leader.type,
    rarity: leader.rarity,
    dropRoll: leader.dropRoll,
    ...(leader.defeatBonus !== undefined ? { defeatBonus: leader.defeatBonus } : {}),
    ...(leader.level !== undefined ? { level: leader.level } : {}),
    ...(leader.big ? { big: true } : {}),
    ...(leader.attackEvery !== undefined ? { attackEvery: leader.attackEvery } : {}),
    ...(leader.stars ? { stars: leader.stars } : {}),
    orbs: leader.orbs ?? Number((leader.stars ?? 1) >= 4),
  };
  const minions: EnemyState[] = (leader.minions ?? []).map((m) => ({
    maxHp: m.hp,
    hp: m.hp,
    attack: m.attack,
    id: m.id,
    type: m.type,
    rarity: m.rarity,
    dropRoll: m.dropRoll,
    ...(m.defeatBonus !== undefined ? { defeatBonus: m.defeatBonus } : {}),
    ...(m.level !== undefined ? { level: m.level } : {}),
    ...(m.big ? { big: true } : {}),
    minion: true,
    ...(m.stars ? { stars: m.stars } : {}),
    attackEvery: m.attackEvery ?? defaultEvery,
    orbs: 0,
  }));
  return [head, ...minions];
}

function makeAllySkills(team: TeamStats, gaugeStart: number, mythBonus: number): AllySkillState[] {
  return (team.allyIds ?? [])
    .map((id) => {
      const sk = skillOf(id);
      if (!sk) return null;
      return {
        id,
        gauge: gaugeStart >= SPECIAL_GAUGE_MAX ? sk.maxGauge : mythBonus,
        maxGauge: sk.maxGauge,
        kind: sk.kind,
        armed: false,
      };
    })
    .filter((x): x is AllySkillState => x !== null);
}

export function createBattle(mode: BattleMode, plan: BattlePlan, team: TeamStats = SOLO_TEAM, partnerClears = 0): BattleState {
  if (plan.questions.length === 0 || plan.enemies.length === 0) throw new Error('empty battle plan');
  const attackEvery = Math.max(1, plan.attackEvery);
  const mythBonus = Number(team.allyIds?.some(isMythId) ?? false);
  const nushiCheer = isNushiBattle(plan) ? plan.nushiCheer : undefined;
  const gauge = Math.max(0, Math.min(SPECIAL_GAUGE_MAX, Math.floor(plan.gaugeStart ?? 0) + mythBonus + (nushiCheer === "limit" ? 2 : 0)));
  const enemies: EnemyState[] = plan.enemies.map((e) => ({
    ...(e.stars ? { stars: e.stars } : {}),
    maxHp: e.hp,
    hp: e.hp,
    attack: e.attack,
    id: e.id,
    type: e.type,
    rarity: e.rarity,
    dropRoll: e.dropRoll,
    ...(e.defeatBonus !== undefined ? { defeatBonus: e.defeatBonus } : {}),
    ...(e.level !== undefined ? { level: e.level } : {}),
    ...(e.big ? { big: true } : {}),
    ...(e.minion ? { minion: true } : {}),
    ...(e.attackEvery !== undefined ? { attackEvery: e.attackEvery } : {}),
    ...(e.minions && e.minions.length > 0 ? { minions: e.minions } : {}),
  }));
  return {
    mode,
    difficulty: plan.difficulty ?? 'normal',
    ...(plan.firstAdventure ? { firstAdventure: true } : {}),
    orbCount: Number((enemies[0].stars ?? 1) >= 4),
    missOrb: false,
    ...(plan.wall ? { wall: { ...plan.wall }, charge: 0, regens: 0 } : {}),
    ...(plan.defenseCap ? { defenseCap: true } : {}),
    questions: plan.questions,
    ...(plan.deepQuestions ? { deepQuestions: plan.deepQuestions } : {}),
    questionIndex: 0,
    enemies,
    enemyIndex: 0,
    field: makeWaveField(enemies[0], attackEvery),
    targetIndex: 0,
    attackEvery,
    misses: 0,
    hintUsed: false,
    combo: 0,
    maxCombo: 0,
    feverLeft: 0,
    medalsEarned: 0,
    results: [],
    finished: false,
    team: { ...team, pursuits: team.pursuits.slice(), allyTypes: team.allyTypes?.slice(), ...(team.allyIds ? { allyIds: team.allyIds.slice() } : {}) },
    partyHp: team.maxHp,
    downs: 0,
    gauge,
    armed: false,
    specials: 0,
    cleared: 0,
    dizzy: false,
    pursuitDamage: 0,
    genkiBonus: 0,
    drops: [],
    allySkills: makeAllySkills(team, gauge, mythBonus),
    partnerClears,
    partnerGauge: Math.min(PARTNER_GAUGE_MAX, (plan.gaugeStart ?? 0) + mythBonus),
    partnerArmed: null,
    barrier: 0,
    barrierHalf: Number(team.gear?.openBarrier ?? false),
    ...(nushiCheer === "hp" ? { cheerBarrier: true } : {}),
    skillsUsed: 0,
    ...(plan.dan === undefined ? {} : { dan: plan.dan }),
    ...(plan.dropMul !== undefined && plan.dropMul !== 1 ? { dropMul: plan.dropMul } : {}),
    ...(plan.gaugeGain !== undefined && plan.gaugeGain !== 1 ? { gaugeGain: plan.gaugeGain } : {}),
  };
}

/** いま 場に出ている てき ぜんいん（リーダー ＋ おとも）。 */
export function activeField(s: Pick<BattleState, 'field' | 'enemies' | 'enemyIndex'>): EnemyState[] {
  const leader = s.enemies[s.enemyIndex];
  if (s.field && s.field.length > 0) {
    if (!leader) return s.field;
    const head = s.field[0];
    if (head.attack !== leader.attack || head.hp !== leader.hp || head.maxHp !== leader.maxHp) {
      return [{ ...head, attack: leader.attack, hp: leader.hp, maxHp: leader.maxHp }, ...s.field.slice(1)];
    }
    return s.field;
  }
  return leader ? [leader] : [];
}

function firstAliveIndex(field: readonly EnemyState[]): number {
  const idx = field.findIndex((e) => e.hp > 0);
  return idx >= 0 ? idx : 0;
}

/** いま ターゲット中の てき（field の インデックス）。倒れていたら 生きている さいしょの子。 */
export function targetEnemyIndex(s: Pick<BattleState, 'field' | 'enemies' | 'enemyIndex' | 'targetIndex'>): number {
  const f = activeField(s);
  if (s.targetIndex !== undefined && s.targetIndex >= 0 && s.targetIndex < f.length && f[s.targetIndex].hp > 0) {
    return s.targetIndex;
  }
  return firstAliveIndex(f);
}

/** いまの てきに たいする パーティの あいしょう（3すくみ）。ぞくせいを わたしていない時は ぜんぶ ふつう。 */
export function currentMatchup(s: BattleState) {
  return teamMatchup(s.team.partnerType, s.team.allyTypes ?? [], currentEnemy(s).type);
}

export function currentEnemy(s: BattleState): EnemyState {
  return activeField(s)[targetEnemyIndex(s)];
}

/** 複数敵のとき: 狙う てき（field の インデックス）を切りかえる。 */
export function selectTarget(s: BattleState, index: number): BattleState {
  if (s.finished) return s;
  const f = activeField(s);
  if (index < 0 || index >= f.length || f[index].hp <= 0) return s;
  if (targetEnemyIndex(s) === index) return s;
  return { ...s, targetIndex: index };
}

/** いまの ウェーブ（リーダー＋おとも）の のこりモヤ合計と さいだい合計。 */
export function waveRemainingHp(s: Pick<BattleState, 'field' | 'enemies' | 'enemyIndex'>): { remaining: number; maxHp: number } {
  const f = activeField(s);
  return {
    remaining: f.reduce((n, e) => n + Math.max(0, e.hp), 0),
    maxHp: f.reduce((n, e) => n + Math.max(0, e.maxHp), 0),
  };
}

/** 指定した てき（field の インデックス）の モヤモヤだま点灯数。 */
export function enemyOrbsLit(
  s: Pick<BattleState, 'field' | 'enemies' | 'enemyIndex' | 'results' | 'attackEvery' | 'dizzy' | 'finished' | 'wall' | 'orbCount'>,
  idx = 0,
): number {
  if (s.dizzy || s.finished) return 0;
  const f = activeField(s);
  const e = f[idx];
  if (!e || e.hp <= 0) return 0;
  if (f.length === 1 && idx === 0) return orbsLit(s);
  const every = Math.max(1, e.attackEvery ?? s.attackEvery);
  return Math.min(every, e.orbs ?? 0);
}

export function currentQuestion(s: BattleState): Question {
  return s.questions[s.questionIndex];
}

export function totalQuestions(s: BattleState): number {
  return s.questions.length;
}

export function answeredCount(s: BattleState): number {
  return s.results.length;
}

export function isFever(s: BattleState): boolean {
  return s.feverLeft > 0;
}

/**
 * さいごの問題か（正解すると 自動で「みんなで フィニッシュ」）。
 * ぬしバトルは、1しゅうめの とちゅうで ふらふらに した時の 9問目だけ。
 */
export function isLastQuestion(s: BattleState): boolean {
  if (s.wall?.nushi) return s.dizzy && s.results.length === FIRST_LAP - 1;
  return s.questionIndex === s.questions.length - 1;
}

/** ぬしの いかり: いま 何しゅうめか（0 = 1しゅうめ）。ぬしバトル だけ。 */
export function rageLevel(s: Pick<BattleState, 'wall' | 'results'>): number {
  return isNushiBattle(s) && s.results.length >= FIRST_LAP ? 1 : 0;
}

/** ぬしバトルか。 */
export function isNushiBattle(s: Pick<BattleState, 'wall'>): boolean {
  return s.wall?.nushi === true;
}

/** いま ついている モヤモヤだま（こたえた問題数で 1つずつ つく。ふらふらの ぬしは ためない）。 */
export function orbsLit(s: Pick<BattleState, 'results' | 'attackEvery' | 'dizzy' | 'finished' | 'wall' | 'orbCount'>): number {
  if (s.dizzy || s.finished) return 0;
  return Math.min(s.attackEvery, s.orbCount ?? s.results.length % s.attackEvery);
}

/** かべの スリル: てきが いま ちからを ためられるか（さいごの 問題・ふらふらの 時・まんたんの 時は ためない）。 */
export function canCharge(s: BattleState): boolean {
  return !!s.wall?.thrill && !s.finished && !s.dizzy && !isLastQuestion(s) && (activeField(s)[0]?.hp ?? 0) > 0 && (s.charge ?? 0) < CHARGE_MAX;
}

/** かべの スリル: かんがえこんだ時に 1だんかい ためる（次の こうげきが すこし つよく なる）。ためられない時は そのまま。 */
export function chargeUp(s: BattleState): BattleState {
  return canCharge(s) ? { ...s, charge: (s.charge ?? 0) + 1 } : s;
}

/** ヒントを見た印をつける（おぼえ度2への昇格だけ止まる。コンボやメダルは減らない）。 */
export function markHint(s: BattleState): BattleState {
  return s.hintUsed ? s : { ...s, hintUsed: true };
}

/** ひっさつボタンを おせるか（ゲージ まんたん・まだ かまえていない・さいごの問題ではない）。 */
export function canArm(s: BattleState): boolean {
  return !s.finished && !s.armed && s.gauge >= SPECIAL_GAUGE_MAX && !isLastQuestion(s);
}

/** ひっさつを かまえる（次の正解で 出る）。おせない時は そのまま。 */
export function armSpecial(s: BattleState): BattleState {
  return canArm(s) ? { ...s, armed: true } : s;
}

/** なかまの アクティブスキルが タップで つかえる（または 構えを とりけせる）状態か。 */
export function armPartnerSkill(s: BattleState, id: PartnerSkillId): BattleState {
  const skill = learnedPartnerSkills(s.partnerClears).find((entry) => entry.id === id);
  if (s.finished || s.partnerArmed || !skill || s.partnerGauge < skill.cost) return s;
  return { ...s, partnerGauge: s.partnerGauge - skill.cost, partnerArmed: id };
}

export function canUseAllySkill(s: BattleState, slot: number): boolean {
  if (s.finished) return false;
  const st = s.allySkills?.[slot];
  if (!st) return false;
  return st.armed || st.gauge >= st.maxGauge;
}

/**
 * なかまの アイコンをタップして アクティブスキルを はつどう（構えスキルは もう一度タップで 解除できる）。
 * - ❤ みんなで かいふく: HPが まんたんなら 消費せず noop
 * - 🛡 てっぺきバリア: すでに 同等以上の バリアが あれば 消費せず noop
 * - ⚔ / ✨: かまえて 次の正解で 発動
 */
export function useAllySkill(s: BattleState, slot: number): { state: BattleState; event: SkillUseEvent } | null {
  if (s.finished) return null;
  const list = s.allySkills;
  if (!list || slot < 0 || slot >= list.length) return null;
  const st = list[slot];
  const skill = skillOf(st.id);
  if (!skill) return null;

  if (skill.timing === 'arm' && st.armed) {
    const allySkills = list.map((x, i) => (i === slot ? { ...x, armed: false } : x));
    return {
      state: { ...s, allySkills },
      event: { slot, id: st.id, skill, action: 'unarmed' },
    };
  }
  if (st.gauge < st.maxGauge) return null;

  const unit = s.team.unit ?? BASE_UNIT;
  if (skill.kind === 'hp' || skill.kind === 'kuku') {
    const kuku = skill.kind === 'kuku';
    const barrier = Math.max(s.barrier ?? 0, skill.barrierHits);
    if (s.partyHp >= s.team.maxHp && (!kuku || barrier === (s.barrier ?? 0))) {
      return {
        state: s,
        event: { slot, id: st.id, skill, action: 'noop', reason: 'げんき まんたんだよ！' },
      };
    }
    const heal = skillHealValue(skill, unit);
    const nextHp = Math.min(s.team.maxHp, s.partyHp + heal);
    const healed = nextHp - s.partyHp;
    const allySkills = list.map((x, i) => (i === slot ? { ...x, gauge: 0, armed: false } : x));
    return {
      state: { ...s, partyHp: nextHp, ...(kuku ? { barrier } : {}), allySkills, skillsUsed: (s.skillsUsed ?? 0) + 1 },
      event: { slot, id: st.id, skill, action: 'triggered', healed, ...(kuku ? { barrier } : {}) },
    };
  }
  if (skill.kind === 'def') {
    const curBarrier = s.barrier ?? 0;
    const curHalf = s.barrierHalf ?? 0;
    if (curBarrier >= skill.barrierHits && curHalf >= skill.barrierHalfHits) {
      return {
        state: s,
        event: { slot, id: st.id, skill, action: 'noop', reason: 'バリアちゅうだよ！' },
      };
    }
    const nextBarrier = Math.max(curBarrier, skill.barrierHits);
    const nextHalf = Math.max(curHalf, skill.barrierHalfHits);
    const allySkills = list.map((x, i) => (i === slot ? { ...x, gauge: 0, armed: false } : x));
    return {
      state: { ...s, barrier: nextBarrier, barrierHalf: nextHalf, allySkills, skillsUsed: (s.skillsUsed ?? 0) + 1 },
      event: { slot, id: st.id, skill, action: 'triggered', barrier: nextBarrier, barrierHalf: nextHalf },
    };
  }
  const allySkills = list.map((x, i) => (i === slot ? { ...x, armed: true } : x));
  return {
    state: { ...s, allySkills },
    event: { slot, id: st.id, skill, action: 'armed' },
  };
}

/** げんきボーナス: ダウンなしで HP 80%以上 +3 / 50%以上 +2 / それ未満 +1。ダウンした時は 0。 */
export function genkiBonus(hp: number, maxHp: number, downs: number): number {
  if (downs > 0) return 0;
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

export function pickWord(e: { combo: number; fever: boolean; retry: boolean; enemyDefeated: boolean }): Onomatopoeia {
  if (e.enemyDefeated) return 'ドッカーン！';
  if (!e.retry && (e.fever || e.combo >= FEVER_COMBO)) return 'キラーン！';
  if (!e.retry && e.combo >= COMBO_BONUS_FROM) return 'ドドン！';
  return 'ドン！';
}

/** Apply unused damage to the next living enemies in field order. */
export function spilloverHits(hps: readonly number[], target: number, remaining: number): { index: number; damage: number }[] {
  const hits: { index: number; damage: number }[] = [];
  for (let offset = 1; offset < hps.length && remaining > 0; offset++) {
    const index = (target + offset) % hps.length;
    const damage = Math.min(remaining, hps[index]);
    if (damage <= 0) continue;
    hits.push({ index, damage });
    remaining -= damage;
  }
  return hits;
}

export interface AnswerOptions {
  quickThresholdMs?: number;
  elapsedMs?: number;
  usedHint?: boolean;
  encounter?: boolean;
}

/** 九九は 答えの 数、たしひきは しまの たんいで こうげき。 */
export function damageOf(q: Question, dan: number): number {
  if (q.bridge) return Math.round(hpUnitOf(dan) * 10);
  if (q.op === 'div') return Math.round(hpUnitOf(dan) * 6.5);
  if (isOmiyage(q)) return Math.round(hpUnitOf(dan) * 6.5);
  return isMultiplication(q.op) ? Math.round(q.answer * (q.a <= 1 ? 1 : hpUnitOf(q.a) / q.a)) : Math.round(hpUnitOf(dan) * 6 * (q.level === 5 ? 1.3 : 1));
}

function questionResult(q: Question, firstTryCorrect: boolean, usedHint: boolean, elapsedMs?: number): QuestionResult {
  return {
    b: q.b,
    firstTryCorrect,
    usedHint,
    ...(q.op === undefined ? {} : { op: q.op }),
    ...(q.level === undefined ? {} : { level: q.level }),
    ...(elapsedMs === undefined ? {} : { elapsedMs }),
  };
}

function takeEnemyDamage(
  s: Pick<BattleState, 'team' | 'difficulty' | 'partyHp' | 'downs' | 'barrier' | 'barrierHalf' | 'gearCounterUsed' | 'gearReviveUsed'>,
  baseDamage: number,
  counter = false,
  cheer = false,
) {
  const charmBlocked = counter && !!s.team.gear?.counterGuard && !s.gearCounterUsed && baseDamage > 0;
  const barrierBlocked = !charmBlocked && (s.barrier ?? 0) > 0 && baseDamage > 0;
  const barrierHalved = !charmBlocked && !barrierBlocked && !cheer && (s.barrierHalf ?? 0) > 0 && baseDamage > 0;
  const halfDamage = counter ? Math.ceil(baseDamage / 2) : toUnit(baseDamage / 2, s.team.unit ?? BASE_UNIT);
  const damage = charmBlocked || barrierBlocked ? 0 : cheer ? Math.ceil(baseDamage / 2) : barrierHalved ? halfDamage : baseDamage;
  const hpAfter = Math.max(0, s.partyHp - damage);
  const down = hpAfter === 0;
  const wouldRetreat = down && (s.difficulty === 'hard' || (s.difficulty === 'normal' && s.downs >= 1));
  const featherRevived = wouldRetreat && !!s.team.gear?.revive && !s.gearReviveUsed;
  const retreat = wouldRetreat && !featherRevived;
  const hpRevived = featherRevived ? s.team.maxHp : down && !retreat ? Math.ceil(s.team.maxHp / 2) : hpAfter;
  return {
    attack: {
      damage,
      hpAfter,
      down,
      hpRevived,
      retreat,
      ...(barrierBlocked || charmBlocked ? { barrierBlocked: true } : {}),
      ...(featherRevived ? { featherRevived: true } : {}),
      ...(barrierHalved ? { barrierHalved: true } : {}),
      ...(cheer ? { cheerBarrierUsed: true } : {}),
    },
    barrier: (s.barrier ?? 0) - Number(barrierBlocked),
    barrierHalf: (s.barrierHalf ?? 0) - Number(barrierHalved),
    downs: s.downs + Number(down),
    gearCounterUsed: s.gearCounterUsed || charmBlocked,
    gearReviveUsed: s.gearReviveUsed || featherRevived,
  };
}

function wallRegen(s: BattleState, field: EnemyState[], attackerIndex: number, down: boolean, retreat: boolean) {
  const targetIndex = field[0].hp > 0 ? 0 : attackerIndex;
  const target = field[targetIndex];
  const regen = down && !retreat && s.wall && !isNushiBattle(s)
    ? Math.max(0, Math.min(target.maxHp - target.hp, Math.round(target.maxHp * s.wall.regen)))
    : 0;
  if (regen > 0) field[targetIndex] = { ...target, hp: target.hp + regen };
  return { regen, enemyHpAfter: (regen > 0 ? field[targetIndex] : field[attackerIndex]).hp };
}

function answerMiss(s: BattleState, q: Question, chosen: number, opts: AnswerOptions, usedHint: boolean): { state: BattleState; event: MissEvent } {
  const field = activeField(s).slice();
  const leader = field[0];
  const every = Math.max(1, leader.attackEvery ?? s.attackEvery);
  const orbs = enemyOrbsLit(s);
  const orbAdvanced = !s.missOrb && !s.dizzy && leader.hp > 0 && orbs < every;
  if (orbAdvanced) field[0] = { ...leader, orbs: orbs + 1 };
  const state: BattleState = {
    ...s,
    field,
    misses: s.misses + 1,
    hintUsed: usedHint,
    combo: 0,
    ...(orbAdvanced ? { orbCount: orbs + 1, missOrb: true } : {}),
  };
  const event: MissEvent = { type: 'miss', chosen, correctAnswer: q.answer, orbAdvanced, orbs: orbsLit(state) };
  if (currentQuestion(s).guest || s.firstAdventure || s.difficulty === 'easy' || opts.encounter || s.dizzy || field.every((e) => e.hp <= 0)) return { state, event };

  const unit = s.team.unit ?? BASE_UNIT;
  const streakMul = Math.min(1 + s.misses * 0.5, s.difficulty === 'hard' ? 2.5 : 2);
  const rushed = opts.elapsedMs !== undefined && opts.elapsedMs >= 0 && opts.elapsedMs <= 1500;
  const raw = Math.round(unit * 2 * streakMul * (rushed ? 1.5 : 1));
  const reduced = damageTaken(raw, s.team.defense, unit, s.wall || s.defenseCap ? raw : undefined);
  const impact = takeEnemyDamage(s, usedHint ? Math.ceil(reduced / 2) : reduced, true);
  const attackerIndex = firstAliveIndex(field);
  const { regen, enemyHpAfter } = wallRegen(s, field, attackerIndex, impact.attack.down && !impact.attack.featherRevived, impact.attack.retreat);
  const counter: AttackEvent = {
    ...impact.attack,
    raw,
    scaled: raw,
    blocked: raw - impact.attack.damage,
    guard: false,
    guardSlot: null,
    exposed: false,
    charge: 0,
    chargeBonus: 0,
    rage: 0,
    regen,
    enemyHpAfter,
    ...(attackerIndex > 0 ? { attackerIndex } : {}),
  };
  return {
    state: {
      ...state,
      partyHp: counter.hpRevived,
      downs: impact.downs,
      barrier: impact.barrier,
      barrierHalf: impact.barrierHalf,
      gearCounterUsed: impact.gearCounterUsed,
      gearReviveUsed: impact.gearReviveUsed,
      ...(regen > 0 ? {
        enemies: s.enemies.map((enemy, i) => i === s.enemyIndex ? { ...enemy, hp: field[0].hp } : enemy),
        regens: (s.regens ?? 0) + 1,
      } : {}),
      ...(counter.retreat ? {
        finished: true,
        won: false,
        results: [...s.results, questionResult(q, false, usedHint, opts.elapsedMs)],
      } : {}),
    },
    event: { ...event, counter, rushed, ...(counter.retreat ? { orbs: 0 } : {}) },
  };
}

/**
 * 答えを1つ受けとって、次の状態と演出用イベントを返す（もとの状態は書きかえない）。
 *
 * - 正解: 大きな数字は 答えの数。最初の1回で正解なら メダル・コンボ・ひっさつゲージ★1・なかまの ついげき。
 * - まちがい: コンボが 0 に もどり、てきが カウンター。てったいしなければ 同じ問題を もう一度。
 * - モヤ（てきの HP）が 0 になったら はれて 次の てき（ぬしは「ふらふら」になり、さいごの問題まで つづく）。
 * - さいごの問題の正解は 自動で「みんなで フィニッシュ」: かならず モヤが はれて おわる。
 * - てきは attackEvery 問ごとに モヤモヤだまを うつ（その正解で モヤを はらしていれば とんでこない）。
 *   げんきが 0 に なったら、むずかしさに あわせて ふっかつ か てったい。
 *
 * おぼえ度は てったいまでの こたえを 記録する。
 */
export function answer(s: BattleState, choice: number, opts: AnswerOptions = {}): { state: BattleState; event: BattleEvent } {
  if (s.finished) throw new Error('battle already finished');
  const q = currentQuestion(s);
  const usedHint = !!q.guest || s.hintUsed || opts.usedHint === true;
  if (choice !== correctChoice(q)) return answerMiss(s, q, choice, opts, usedHint);

  const retry = s.misses > 0;
  const fever = s.feverLeft > 0;
  const combo = retry ? 0 : s.combo + 1;
  const last = isLastQuestion(s);
  const nushi = isNushiBattle(s);
  let finished = last;
  const unit = s.team.unit ?? BASE_UNIT;
  const quick = !q.bridge && opts.quickThresholdMs !== undefined && isQuickAnswer(opts.elapsedMs, opts.quickThresholdMs + (s.team.gear?.quickMs ?? 0), retry, usedHint);
  const preyCleared = !retry && q.prey === true;
  const division = q.op === 'div';
  const calculation = q.op === 'mul' ? undefined : q.op;
  const answerMultiplier = quick ? 1.5 : nushi && !retry && !usedHint ? 1.25 : 1;
  const answerDamage = Math.round(damageOf(q, s.dan ?? unit) * answerMultiplier);
  const wall = s.wall;

  // 構えている 仲間スキル（⚔ ぜんたいアタック / ✨ パワーチャージ）
  const allySkills = s.allySkills ?? [];
  const armedAtkSlots: number[] = [];
  const armedSpSlots: number[] = [];
  allySkills.forEach((sk, idx) => {
    if (!sk.armed) return;
    if (sk.kind === 'atk') armedAtkSlots.push(idx);
    else if (sk.kind === 'sp') armedSpSlots.push(idx);
  });
  const skillsFired = [...armedAtkSlots, ...armedSpSlots];
  const partnerSkill = s.partnerArmed;
  const partnerExtraHits = learnedPartnerSkills(s.partnerClears).find((skill) => skill.id === partnerSkill)?.extraHits ?? 0;
  const isAoE = armedAtkSlots.length > 0 || partnerSkill === 'sweep';
  const aoeBonusSum = retry
    ? 0
    : armedAtkSlots.reduce((sum, idx) => {
        const def = skillOf(allySkills[idx].id);
        return sum + (def ? skillAoeBonusValue(def, unit) : 0);
      }, 0);
  const spExtraHits = armedSpSlots.reduce((sum, idx) => {
    const def = skillOf(allySkills[idx].id);
    return sum + (def ? def.extraHits : 0);
  }, 0);

  const spBonus = retry ? 0 : armedSpSlots.reduce((sum, idx) => sum + scaled(skillOf(allySkills[idx].id)?.hitBonus ?? 0, unit), 0);

  // ひっさつ / パワーチャージ: さいごの問題は 自動フィニッシュ。それ以外は かまえていた時だけ
  const baseHits = last || s.armed ? s.team.specialHits : 1;
  const totalHits = baseHits + spExtraHits + partnerExtraHits;
  const special: HitEvent['special'] = last
    ? { kind: 'finish', hits: totalHits }
    : s.armed
      ? { kind: 'special', hits: totalHits }
      : spExtraHits + partnerExtraHits > 0
        ? { kind: 'skill', hits: totalHits }
        : null;

  const field = activeField(s).map((e) => ({ ...e }));
  const wasAliveBefore = field.map((e) => e.hp > 0);
  const targetIdx = targetEnemyIndex(s);
  const aliveIndices = field.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
  const divisionSplash = division && aliveIndices.length > 1;
  const moyaBreak = division && aliveIndices.length === 1;
  const chargeAfterBreak = Math.max(0, (s.charge ?? 0) - Number(moyaBreak));
  const hitIndices = isAoE || divisionSplash || (last && !wall) ? (aliveIndices.length > 0 ? aliveIndices : [targetIdx]) : [targetIdx];

  const hitDetails: EnemyHitDetail[] = [];
  let overflow = 0;
  for (const idx of hitIndices) {
    const enemy = field[idx];
    // 3すくみ: かわるのは なかまの 小さな ついげき と、てきの こうげきの つよさ だけ（答えの数は そのまま）
    const affinity = teamMatchup(s.team.partnerType, s.team.allyTypes ?? [], enemy.type);
    const getsPursuit = !retry && (!division || idx === targetIdx);
    const pursuitMatchups = getsPursuit ? s.team.pursuits.map((_, i) => affinity.allies[i] ?? 'even') : [];
    const boostPursuit = (value: number) => moyaBreak ? Math.round(value * 1.5) : value;
    const pursuit = getsPursuit ? s.team.pursuits.map((v, i) => boostPursuit(pursuitWith(v, pursuitMatchups[i]))) : [];
    const weaponPursuit = !retry && idx === targetIdx ? (s.team.gear?.pursuit ?? 0) + (quick ? s.team.gear?.quickPursuit ?? 0 : 0) : 0;
    const partnerPursuit = weaponPursuit + (getsPursuit && affinity.partner === 'good' ? scaled(PARTNER_PURSUIT, unit) : 0);
    const pursuitSum = pursuit.reduce((n, v) => n + v, 0) + partnerPursuit;

    const hpBefore = enemy.hp;
    const answerHits = idx === targetIdx ? totalHits : totalHits - partnerExtraHits;
    const skillBonus = aoeBonusSum + (idx === targetIdx ? spBonus : 0);
    if (idx === targetIdx) overflow = answerDamage * answerHits + pursuitSum + skillBonus - hpBefore;
    const damage = answerDamage * answerHits;
    let hpAfterAnswer = Math.max(0, hpBefore - (divisionSplash && idx !== targetIdx ? Math.round(damage / 2) : damage));
    let hpAfter = Math.max(0, hpAfterAnswer - pursuitSum - skillBonus);
    if (last && !wall) {
      // みんなで フィニッシュ: のこりの モヤは ぜんぶ はれる（かべバトルは じぶんの ちからで 0 に する）
      if (pursuitSum === 0 && skillBonus === 0) hpAfterAnswer = 0;
      hpAfter = 0;
    }
    field[idx] = { ...enemy, hp: hpAfter };
    const defeated = hpBefore > 0 && hpAfter === 0;
    hitDetails.push({
      index: idx,
      hpBefore,
      hpAfterAnswer,
      hpAfter,
      pursuit,
      pursuitMatchups,
      partnerPursuit,
      skillBonus,
      answerHits,
      defeated,
      drop: null,
    });
  }

  for (const { index, damage } of spilloverHits(field.map((e) => e.hp), targetIdx, division ? 0 : overflow)) {
    const hpBefore = field[index].hp;
    const hpAfter = hpBefore - damage;
    field[index] = { ...field[index], hp: hpAfter };
    const direct = hitDetails.find((hit) => hit.index === index);
    if (direct) {
      direct.hpAfter = hpAfter;
      direct.defeated = hpAfter === 0;
    } else {
      hitDetails.push({
        index, hpBefore, hpAfterAnswer: hpAfter, hpAfter,
        pursuit: [], pursuitMatchups: [], partnerPursuit: 0, skillBonus: 0, answerHits: 0,
        defeated: hpAfter === 0, drop: null,
      });
    }
  }

  const primaryHit = hitDetails.find((d) => d.index === targetIdx) ?? hitDetails[0];
  const defeatedIndices = hitDetails.filter((d) => d.defeated).map((d) => d.index);
  const allClearedNow = field.every((e) => e.hp === 0);

  const isBoss = s.mode === 'boss' || !!wall;
  // ぬしは HP0 でも たおれず「ふらふら」。モヤが はれるのは さいごの問題
  // おおモヤの かべ: さいごの問題までに モヤを 0 に できていたら かち。できなければ「おしい！」で てったい
  // ぬしの かべ: 1しゅう（9問）が おわった あとは モヤが 0 に なった その場で かち
  const killed = nushi && !s.dizzy && allClearedNow && s.results.length + 1 >= FIRST_LAP;
  if (killed) finished = true;
  const enemyDefeated = wall ? (nushi ? last || killed : last && (s.dizzy || allClearedNow)) : last || (!isBoss && allClearedNow);
  const questionLimitReached = nushi && !enemyDefeated && s.results.length + 1 >= Math.min(NUSHI_MAX_QUESTIONS, s.questions.length);
  const lost = questionLimitReached || (!!wall && !nushi && last && !enemyDefeated);
  if (lost) finished = true;
  const dizzied = isBoss && !finished && !s.dizzy && allClearedNow;
  const dizzy = s.dizzy || dizzied;

  const regular = s.mode === 'adventure' && !wall;
  let medals = 0;
  if (regular) {
    if (!retry && s.results.filter((result) => result.firstTryCorrect).length % 2 === 1) medals += 1;
    if (combo === FEVER_COMBO && s.maxCombo < FEVER_COMBO) medals += 1;
    if (quick && !s.results.some((result) => result.quick)) medals += 1;
    if (preyCleared && !s.results.some((result) => result.preyCleared)) medals += s.team.gear?.preyBoost ? 2 : 1;
  } else {
    const firstTry = s.results.filter((result) => result.firstTryCorrect).length + Number(!retry);
    medals = Math.min(3, 1 + Math.floor(firstTry / 3)) - s.medalsEarned;
  }
  // はらした ごほうび: おともは 1、ウェーブ撃破時は リーダーの ボーナス（やり直しの 正解は いつもの数）
  let defeatReward = 0;
  for (const idx of defeatedIndices) {
    if (idx > 0 && !retry) defeatReward += field[idx].defeatBonus ?? DEFEAT_BONUS.adventure;
  }
  if (enemyDefeated) defeatReward += retry ? DEFEAT_BONUS[s.mode] : (field[0].defeatBonus ?? DEFEAT_BONUS[s.mode]);
  const previousDefeats = s.defeatMedals ?? 0;
  const defeatMedals = regular ? Math.min(2 - previousDefeats, defeatReward) : 0;
  medals += defeatMedals;

  let feverLeft = fever ? s.feverLeft - 1 : 0;
  let feverStarted = false;
  if (!retry && !finished && feverLeft === 0 && combo > 0 && combo % FEVER_COMBO === 0) {
    feverLeft = FEVER_LENGTH;
    feverStarted = true;
  }

  // ひっさつゲージ: 出したら 0 から。そうでなければ いっぱつ せいかいで ★1つ
  const firedSpecial = special?.kind === 'special';
  const gaugeGain = Math.max(1, s.gaugeGain ?? 1);
  const extraGauge = Number(quick) + Number(calculation === 'add');
  const gauge = Math.min(SPECIAL_GAUGE_MAX, (firedSpecial ? 0 : retry ? s.gauge : s.gauge + gaugeGain) + extraGauge);
  const gaugeFilled = gauge === SPECIAL_GAUGE_MAX && s.gauge < SPECIAL_GAUGE_MAX;

  // なかま スキルゲージ更新（発動したら 0・そうでなければ 一発正解で +gaugeGain）
  const skillJustReady: number[] = [];
  const nextAllySkills = allySkills.map((sk, idx) => {
    if (skillsFired.includes(idx)) return { ...sk, gauge: 0, armed: false };
    if (retry) return sk;
    const nextG = Math.min(sk.maxGauge, sk.gauge + gaugeGain);
    if (nextG >= sk.maxGauge && sk.gauge < sk.maxGauge) skillJustReady.push(idx);
    return { ...sk, gauge: nextG };
  });

  // てきの こうげき: 生きている てきごとに カウント。モヤを はらした・ふらふらにした・おわった時は とんでこない
  let barrier = s.barrier ?? 0;
  let barrierHalf = s.barrierHalf ?? 0;
  let cheerBarrier = s.cheerBarrier;
  let partyHp = s.partyHp;
  let downs = s.downs;
  let gearReviveUsed = s.gearReviveUsed;
  let regensAdded = 0;
  let prevented = false;
  const attacks: AttackEvent[] = [];

  const fireEnemyAttack = (idx: number) => {
    const e = field[idx];
    const af = teamMatchup(s.team.partnerType, s.team.allyTypes ?? [], e.type);
    const charge = wall && idx === 0 ? Math.max(0, Math.min(CHARGE_MAX, chargeAfterBreak)) : 0;
    const chargeBonus = charge * scaled(CHARGE_STEP, unit);
    const rage = idx === 0 ? rageLevel(s) : 0;
    const raw = e.attack + chargeBonus + rage * (wall?.rage ?? 0);
    const scaledAttack = enemyAttackWith(raw, af.guard, af.exposed, unit);
    const cheer = idx === 0 && cheerBarrier === true;
    if (cheer) cheerBarrier = false;
    const { attack, ...impact } = takeEnemyDamage(
      { ...s, barrier, barrierHalf, partyHp, downs, gearReviveUsed },
      damageTaken(scaledAttack, s.team.defense, unit, wall || s.defenseCap ? raw : undefined),
      false, cheer,
    );
    ({ barrier, barrierHalf, downs, gearReviveUsed } = impact);
    const { regen, enemyHpAfter } = wallRegen(s, field, idx, attack.down && !attack.featherRevived, attack.retreat);
    if (regen > 0) regensAdded += 1;
    if (attack.retreat) finished = true;
    attacks.push({
      ...attack,
      raw,
      scaled: scaledAttack,
      guard: af.guard,
      guardSlot: af.guardSlot,
      exposed: af.exposed,
      blocked: scaledAttack - attack.damage,
      rage,
      charge,
      chargeBonus,
      regen,
      enemyHpAfter,
      ...(idx > 0 ? { attackerIndex: idx } : {}),
    });
    partyHp = attack.hpRevived;
    return attack.retreat;
  };

  if (field.length === 1) {
    const orbsNow = calculation === 'sub' ? Math.max(0, orbsLit(s) - 1) : orbsLit(s) + 1;
    const every = field[0].attackEvery ?? s.attackEvery;
    const attackDue = !finished && !s.dizzy && orbsNow >= every;
    prevented = attackDue && (enemyDefeated || dizzied);
    if (attackDue && !prevented) fireEnemyAttack(0);
    field[0] = { ...field[0], orbs: dizzy || finished ? 0 : attackDue ? orbsNow - every : orbsNow };
  } else {
    for (let idx = 0; idx < field.length; idx++) {
      const e = field[idx];
      if (!wasAliveBefore[idx]) {
        field[idx] = { ...e, orbs: 0 };
        continue;
      }
      const every = Math.max(1, e.attackEvery ?? s.attackEvery);
      const orbsNow = calculation === 'sub' && idx === targetIdx ? Math.max(0, (e.orbs ?? 0) - 1) : (e.orbs ?? 0) + 1;
      const due = orbsNow >= every;
      if (finished || s.dizzy || dizzied || enemyDefeated || e.hp <= 0) {
        if (due && !finished && !s.dizzy) prevented = true;
        field[idx] = { ...e, orbs: 0 };
        continue;
      }
      if (!due) {
        field[idx] = { ...e, orbs: orbsNow };
        continue;
      }
      const retreated = fireEnemyAttack(idx);
      field[idx] = { ...field[idx], orbs: dizzy || finished ? 0 : orbsNow - every };
      if (retreated) break;
    }
  }

  const attack = attacks[0] ?? null;
  const retreated = attacks.some((a) => a.retreat);
  const leaderFired = attacks.some((a) => !a.attackerIndex);
  const leaderOrbsAfter = field[0]?.orbs ?? 0;
  const wallState: Partial<BattleState> = wall
    ? {
        charge: leaderFired || dizzy || finished ? 0 : chargeAfterBreak,
        regens: (s.regens ?? 0) + regensAdded,
        ...(finished ? { won: enemyDefeated } : {}),
      }
    : {};

  // ドロップ: ぼうけんで はらした子が ときどき なかまに なる（やり直しの正解でも 同じ・ぬしは なし）。
  // 12問 やりきって まだ 0ひきなら、さいごに はらした子が かならず なかまに なる。
  let drops = s.drops;
  let firstDrop: string | null = null;
  if (!isBoss) {
    const defeatedDetails = hitDetails.filter((d) => d.defeated);
    for (let k = 0; k < defeatedDetails.length; k++) {
      const detail = defeatedDetails[k];
      const eDef = field[detail.index];
      if (eDef.id === undefined) continue;
      const lucky = rollsDrop(eDef.dropRoll ?? 1, eDef.rarity ?? 1, fever, drops.length, (s.dropMul ?? 1) * STAR_DROP_MULT[eDef.stars ?? 1] * (preyCleared ? 2 : 1));
      const guaranteeLast = finished && !retreated && k === defeatedDetails.length - 1 && drops.length === 0;
      if ((lucky || guaranteeLast) && drops.length < 3) {
        detail.drop = eDef.id;
        drops = [...drops, eDef.id];
        if (firstDrop === null) firstDrop = eDef.id;
      }
    }
  }

  const healthReward = finished && !lost && !retreated ? genkiBonus(partyHp, s.team.maxHp, downs) : 0;
  const bonus = regular ? Math.min(1, healthReward) : 0;
  if (regular && finished && !retreated) medals += 4;
  const previousGearBonus = s.gearMedalBonus ?? 0;
  const gearMedalBonus = regular && s.team.gear?.lucky ? luckyMedals(s.medalsEarned - previousGearBonus + medals + bonus) : 0;
  medals += gearMedalBonus - previousGearBonus;
  const enemies = s.enemies.map((e, i) => (i === s.enemyIndex ? { ...e, hp: field[0].hp } : e));
  const cleared = s.cleared + (enemyDefeated ? 1 : 0);
  const nextEnemy = enemyDefeated && !finished;
  if (nextEnemy && s.enemyIndex + 1 >= s.enemies.length) throw new Error('battle plan ran out of enemies');

  const nextEnemyIdx = nextEnemy ? s.enemyIndex + 1 : s.enemyIndex;
  const deepQuestion = nextEnemy ? s.deepQuestions?.[nextEnemyIdx + 1] : undefined;
  const questions = deepQuestion ? s.questions.map((q, i) => i === s.questionIndex + 1 ? deepQuestion : q) : s.questions;
  const nextField = nextEnemy ? makeWaveField(enemies[nextEnemyIdx], s.attackEvery) : field;
  const nextTarget = nextEnemy ? 0 : field[targetIdx].hp > 0 ? targetIdx : firstAliveIndex(field);
  const totalPursuitDamage = hitDetails.reduce(
    (sum, d) => sum + d.pursuit.reduce((a, b) => a + b, 0) + d.partnerPursuit,
    0,
  );
  const totalDrained = hitDetails.reduce((sum, d) => sum + (d.hpBefore - d.hpAfter), 0);

  const state: BattleState = {
    ...s,
    enemies,
    enemyIndex: nextEnemyIdx,
    questions,
    field: nextField,
    targetIndex: nextTarget,
    questionIndex: finished ? s.questionIndex : s.questionIndex + 1,
    ...(questionLimitReached ? { questionLimitReached: true } : {}),
    misses: 0,
    hintUsed: false,
    combo,
    maxCombo: Math.max(s.maxCombo, combo),
    feverLeft,
    medalsEarned: s.medalsEarned + medals + bonus,
    gearMedalBonus,
    ...(regular ? { defeatMedals: previousDefeats + defeatMedals } : {}),
    results: [...s.results, {
      ...questionResult(q, !retry, usedHint, opts.elapsedMs),
      ...(quick ? { quick: true } : {}),
      ...(preyCleared ? { preyCleared: true } : {}),
    }],
    finished,
    partyHp,
    downs,
    gauge,
    armed: special ? false : s.armed,
    specials: s.specials + (firedSpecial ? 1 : 0),
    cleared,
    dizzy,
    pursuitDamage: s.pursuitDamage + totalPursuitDamage,
    genkiBonus: bonus,
    drops,
    allySkills: nextAllySkills,
    partnerArmed: null,
    burstUsed: s.burstUsed || partnerSkill === 'burst',
    partnerGauge: retry ? s.partnerGauge : Math.min(PARTNER_GAUGE_MAX, s.partnerGauge + gaugeGain + Number(q.remainder !== undefined)),
    barrier,
    barrierHalf,
    cheerBarrier,
    gearReviveUsed,
    skillsUsed: (s.skillsUsed ?? 0) + skillsFired.length + Number(!!partnerSkill),
    ...wallState,
    ...(!wall && s.charge !== undefined && moyaBreak ? { charge: chargeAfterBreak } : {}),
    orbCount: nextEnemy && (field.length > 1 || (nextField[0].stars ?? 1) >= 4)
      ? nextField[0].orbs ?? 0 : leaderOrbsAfter,
    missOrb: false,
    ...(retreated ? { won: false } : {}),
  };

  const event: HitEvent = {
    type: 'hit',
    ...(q.bridge ? { bridge: true as const } : {}),
    ...(quick ? { quick: true } : {}),
    ...(preyCleared ? { preyCleared: true } : {}),
    ...(calculation ? { calculation } : {}),
    ...(division ? { quotient: q.answer, moyaBreak } : {}),
    damage: !q.bridge && isMultiplication(q.op) ? Math.round(q.answer * answerMultiplier) : answerDamage,
    retry,
    medals,
    combo,
    fever,
    feverStarted,
    special,
    pursuit: primaryHit.pursuit,
    pursuitMatchups: primaryHit.pursuitMatchups,
    partnerPursuit: primaryHit.partnerPursuit,
    drop: firstDrop,
    total: totalDrained,
    hpBefore: primaryHit.hpBefore,
    hpAfterAnswer: primaryHit.hpAfterAnswer,
    hpAfter: primaryHit.hpAfter,
    enemyDefeated,
    dizzied,
    finished,
    gauge,
    gaugeFilled,
    attack,
    ...(attacks.length > 0 ? { attacks } : {}),
    attackPrevented: prevented,
    orbs: orbsLit(state),
    cleared,
    genkiBonus: bonus,
    lost,
    word: pickWord({ combo, fever, retry, enemyDefeated }),
    hits: hitDetails,
    ...(isAoE || divisionSplash ? { aoe: true } : {}),
    ...(partnerSkill ? { partnerSkill } : {}),
    ...(skillsFired.length > 0 ? { skillsFired } : {}),
    ...(skillJustReady.length > 0 ? { skillJustReady } : {}),
    ...(defeatedIndices.length > 0 ? { defeatedIndices } : {}),
  };
  return { state, event };
}
