import type { MonType } from '../data/monsters';
import { enemyAttackWith, PARTNER_PURSUIT, pursuitWith, teamMatchup, type Matchup } from './affinity';
import { rollsDrop } from './drops';
import { BASE_UNIT, scaled } from './scale';
import { damageTaken, SOLO_TEAM, type TeamStats } from './party';
import type { BattlePlan, WallRules } from './session';
import type { Question, QuestionResult } from './types';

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
export const CHARGE_SECONDS = 10;
/** ぬしバトル（たおせるまで つづく）の さいしょの 1しゅう（×1〜×9 を 1回ずつ）。ここまでは かならず 出る。 */
export const FIRST_LAP = 9;

export interface EnemyState {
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
}

export interface BattleState {
  mode: BattleMode;
  /** 出る問題（ぼうけん12問・ぬし9問）。てきの HP に よらず かならず ぜんぶ 出る */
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
  results: QuestionResult[];
  finished: boolean;
  /** パーティの つよさ（HP・ついげき・ぼうぎょ・ひっさつ）。出題と おぼえ度には 関係しない */
  team: TeamStats;
  /** みんなの げんき（HP）。まちがえても へらない。へるのは モヤモヤだまの 時だけ */
  partyHp: number;
  /** げんきが 0 になって わけてもらった回数（負けには ならない） */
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
  /** かべバトル: おわった時に かったか（モヤを 0 に できたか）。おわるまで・ふつうの バトルは ない */
  won?: boolean;
  /** かべバトル: いま ついている モヤモヤだま（こたえるたびに 1つ・スリルで まちがえると もう 1つ） */
  orbCount?: number;
  /** かべの スリル: いまの 問題で もう モヤモヤだまが すすんだ（1問に 1回まで） */
  missOrb?: boolean;
  /** かべの スリル: てきが ためた ちから（0〜CHARGE_MAX）。次の こうげきで つかって 0 に もどる */
  charge?: number;
  /** かべバトル: げんきが 0 に なって モヤが もどった 回数 */
  regens?: number;
}

export type Onomatopoeia = 'ドン！' | 'ドドン！' | 'キラーン！' | 'ドッカーン！';

/** てきの こうげき（モヤモヤだま）。 */
export interface AttackEvent {
  /** てきの もとの つよさ */
  raw: number;
  /** 3すくみを かけた あとの つよさ（ガード: はんぶん / あいぼうが にがて: 1.5ばい / ふつうは raw と 同じ） */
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
  /** げんきが 0 になった → みんなで わけて はんぶん ふっかつ（負けなし） */
  down: boolean;
  /** ふっかつ後の げんき（down の時だけ hpAfter と ちがう） */
  hpRevived: number;
  /** ぬしバトル: げんきが 0 に なって てったい（ふっかつしない。バトルは ここで おわる） */
  retreat: boolean;
  /** ぬしの いかり（0 = 1しゅうめ・1 = 2しゅうめ …）。その ぶん こうげきが つよい（raw に ふくまれる） */
  rage: number;
  /** かべの スリル: つかった「ためた ちから」の だんかい と、その ぶん ふえた こうげき（raw に ふくまれる） */
  charge: number;
  chargeBonus: number;
  /** かべバトル: げんきが 0 に なって もどった モヤ（ふつうの バトル・ダウンなしは 0） */
  regen: number;
  /** かべバトル: モヤが もどった あとの てきの モヤ（regen が 0 の時は こうげき前と 同じ） */
  enemyHpAfter: number;
}

export interface HitEvent {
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
   * ひっさつ: special = かまえてから 出した / finish = さいごの問題の「みんなで フィニッシュ」。
   * 答えの数が hits 回 れんぞくで 当たる。
   */
  special: null | { kind: 'special' | 'finish'; hits: number };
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
  /** モヤが はれた（ぼうけん: 次の てきへ / さいごの問題: かならず） */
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
  /** こうげきの番だったが、モヤを はらして（ふらふらにして）ふせいだ */
  attackPrevented: boolean;
  /** この問題の あとの モヤモヤだま（点灯数 0〜attackEvery−1。こうげき・はらした後は 0） */
  orbs: number;
  /** はらした かず（この正解まで） */
  cleared: number;
  /** おわった時だけ: げんきボーナス（HP 80%以上 +3 / 50%以上 +2 / ダウンなし +1 / ダウンあり 0） */
  genkiBonus: number;
  /** かべバトルが おわって、モヤを 0 に できなかった（「おしい！」で てったい。ごほうびは ぜんぶ もちかえる） */
  lost: boolean;
  word: Onomatopoeia;
}

export interface MissEvent {
  type: 'miss';
  chosen: number;
  correctAnswer: number;
  /** かべの スリル: この まちがいで モヤモヤだまが 1つ すすんだ */
  orbAdvanced: boolean;
  /** まちがいの あとの モヤモヤだま（点灯数） */
  orbs: number;
}

export type BattleEvent = HitEvent | MissEvent;

export function createBattle(mode: BattleMode, plan: BattlePlan, team: TeamStats = SOLO_TEAM): BattleState {
  if (plan.questions.length === 0 || plan.enemies.length === 0) throw new Error('empty battle plan');
  return {
    mode,
    ...(plan.wall ? { wall: { ...plan.wall }, orbCount: 0, missOrb: false, charge: 0, regens: 0 } : {}),
    questions: plan.questions,
    questionIndex: 0,
    enemies: plan.enemies.map((e) => ({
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
    })),
    enemyIndex: 0,
    attackEvery: Math.max(1, plan.attackEvery),
    misses: 0,
    hintUsed: false,
    combo: 0,
    maxCombo: 0,
    feverLeft: 0,
    medalsEarned: 0,
    results: [],
    finished: false,
    team: { ...team, pursuits: team.pursuits.slice(), allyTypes: team.allyTypes?.slice() },
    partyHp: team.maxHp,
    downs: 0,
    gauge: Math.max(0, Math.min(SPECIAL_GAUGE_MAX, Math.floor(plan.gaugeStart ?? 0))),
    armed: false,
    specials: 0,
    cleared: 0,
    dizzy: false,
    pursuitDamage: 0,
    genkiBonus: 0,
    drops: [],
    ...(plan.dropMul !== undefined && plan.dropMul !== 1 ? { dropMul: plan.dropMul } : {}),
    ...(plan.gaugeGain !== undefined && plan.gaugeGain !== 1 ? { gaugeGain: plan.gaugeGain } : {}),
  };
}

/** いまの てきに たいする パーティの あいしょう（3すくみ）。ぞくせいを わたしていない時は ぜんぶ ふつう。 */
export function currentMatchup(s: BattleState) {
  return teamMatchup(s.team.partnerType, s.team.allyTypes ?? [], currentEnemy(s).type);
}

export function currentEnemy(s: BattleState): EnemyState {
  return s.enemies[s.enemyIndex];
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
 * ぬしバトル（たおせるまで つづく）は、1しゅうめの とちゅうで ふらふらに した時の 9問目だけ。
 */
export function isLastQuestion(s: BattleState): boolean {
  if (s.wall?.endless) return s.dizzy && s.results.length === FIRST_LAP - 1;
  return s.questionIndex === s.questions.length - 1;
}

/** ぬしの いかり: いま 何しゅうめか（0 = 1しゅうめ）。たおせるまで つづく ぬしバトル だけ。 */
export function rageLevel(s: Pick<BattleState, 'wall' | 'results'>): number {
  return s.wall?.endless && s.wall.rage ? Math.floor(s.results.length / FIRST_LAP) : 0;
}

/** ぬしバトル（たおせるまで つづく）か。 */
export function isEndless(s: Pick<BattleState, 'wall'>): boolean {
  return s.wall?.endless === true;
}

/** いま ついている モヤモヤだま（こたえた問題数で 1つずつ つく。ふらふらの ぬしは ためない）。 */
export function orbsLit(s: Pick<BattleState, 'results' | 'attackEvery' | 'dizzy' | 'finished' | 'wall' | 'orbCount'>): number {
  if (s.dizzy || s.finished) return 0;
  if (s.wall) return Math.min(s.attackEvery, s.orbCount ?? 0);
  return s.results.length % s.attackEvery;
}

/** かべの スリル: てきが いま ちからを ためられるか（さいごの 問題・ふらふらの 時・まんたんの 時は ためない）。 */
export function canCharge(s: BattleState): boolean {
  return !!s.wall?.thrill && !s.finished && !s.dizzy && !isLastQuestion(s) && (s.charge ?? 0) < CHARGE_MAX;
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

/**
 * 答えを1つ受けとって、次の状態と演出用イベントを返す（もとの状態は書きかえない）。
 *
 * - 正解: 大きな数字は 答えの数。最初の1回で正解なら メダル・コンボ・ひっさつゲージ★1・なかまの ついげき。
 * - まちがい: 減点なし。コンボだけ静かに0にもどり、同じ問題をもう一度。げんき（HP）は へらない。
 * - モヤ（てきの HP）が 0 になったら はれて 次の てき（ぬしは「ふらふら」になり、さいごの問題まで つづく）。
 * - さいごの問題の正解は 自動で「みんなで フィニッシュ」: かならず モヤが はれて おわる。
 * - てきは attackEvery 問ごとに モヤモヤだまを うつ（その正解で モヤを はらしていれば とんでこない）。
 *   げんきが 0 に なっても その場で はんぶん ふっかつ（負けなし。おうかんと げんきボーナスだけ のがす）。
 *
 * 出る問題・問題数・おぼえ度の記録（results）は、パーティが だれでも まったく同じ。
 */
export function answer(s: BattleState, choice: number): { state: BattleState; event: BattleEvent } {
  if (s.finished) throw new Error('battle already finished');
  const q = currentQuestion(s);

  if (choice !== q.answer) {
    // かべの スリル: まちがえると モヤモヤだまが 1つ すすむ（1問に 1回まで・げんきは へらない）
    const orbAdvanced = !!s.wall?.thrill && !s.dizzy && !s.missOrb && !isLastQuestion(s) && (s.orbCount ?? 0) < s.attackEvery;
    const next: BattleState = { ...s, misses: s.misses + 1, combo: 0, ...(orbAdvanced ? { orbCount: (s.orbCount ?? 0) + 1, missOrb: true } : {}) };
    return {
      state: next,
      event: { type: 'miss', chosen: choice, correctAnswer: q.answer, orbAdvanced, orbs: orbsLit(next) },
    };
  }

  const retry = s.misses > 0;
  const fever = s.feverLeft > 0;
  const combo = retry ? 0 : s.combo + 1;
  const last = isLastQuestion(s);
  const endless = isEndless(s);
  let finished = last;

  // ひっさつ: さいごの問題は 自動フィニッシュ。それ以外は かまえていた時だけ
  const special: HitEvent['special'] = last
    ? { kind: 'finish', hits: s.team.specialHits }
    : s.armed
      ? { kind: 'special', hits: s.team.specialHits }
      : null;
  const enemy = currentEnemy(s);
  // 3すくみ: かわるのは なかまの 小さな ついげき と、てきの こうげきの つよさ だけ（答えの数は そのまま）
  const affinity = teamMatchup(s.team.partnerType, s.team.allyTypes ?? [], enemy.type);
  const pursuitMatchups = retry ? [] : s.team.pursuits.map((_, i) => affinity.allies[i] ?? 'even');
  const pursuit = retry ? [] : s.team.pursuits.map((v, i) => pursuitWith(v, pursuitMatchups[i]));
  // しまの「つよさの たんい」（5のしま = 5）。小さな数字は ぜんぶ これに そろう
  const unit = s.team.unit ?? BASE_UNIT;
  const partnerPursuit = !retry && affinity.partner === 'good' ? scaled(PARTNER_PURSUIT, unit) : 0;
  const pursuitSum = pursuit.reduce((n, v) => n + v, 0) + partnerPursuit;

  const hpBefore = enemy.hp;
  const answerDamage = q.answer * (special ? special.hits : 1);
  let hpAfterAnswer = Math.max(0, hpBefore - answerDamage);
  let hpAfter = Math.max(0, hpAfterAnswer - pursuitSum);
  const wall = s.wall;
  if (last && !wall) {
    // みんなで フィニッシュ: のこりの モヤは ぜんぶ はれる（かべバトルは じぶんの ちからで 0 に する）
    if (pursuitSum === 0) hpAfterAnswer = 0;
    hpAfter = 0;
  }

  const isBoss = s.mode === 'boss' || !!wall;
  // ぬしは HP0 でも たおれず「ふらふら」。モヤが はれるのは さいごの問題
  // おおモヤの かべ: さいごの問題までに モヤを 0 に できていたら かち。できなければ「おしい！」で てったい
  // ぬしの かべ（たおせるまで つづく）: 1しゅう（9問）が おわった あとは モヤが 0 に なった その場で かち
  const killed = endless && !s.dizzy && hpAfter === 0 && s.results.length + 1 >= FIRST_LAP;
  if (killed) finished = true;
  const enemyDefeated = wall ? (endless ? last || killed : last && (s.dizzy || hpAfter === 0)) : last || (!isBoss && hpAfter === 0);
  const lost = !!wall && !endless && last && !enemyDefeated;
  const dizzied = isBoss && !finished && !s.dizzy && hpAfter === 0;
  const dizzy = s.dizzy || dizzied;

  let medals = 0;
  if (!retry) {
    medals = 1 + (combo >= COMBO_BONUS_FROM ? 1 : 0);
    if (fever) medals *= 2;
  }
  // はらした ごほうび: マスの つよさで ふえる（わたしていない時は いつもの数）。
  // やり直しの 正解で はらした時は、おくの マスでも いままでと 同じ数（やり直しで メダルが ふえない）
  if (enemyDefeated) medals += retry ? DEFEAT_BONUS[s.mode] : (enemy.defeatBonus ?? DEFEAT_BONUS[s.mode]);

  let feverLeft = fever ? s.feverLeft - 1 : 0;
  let feverStarted = false;
  if (!retry && !finished && feverLeft === 0 && combo > 0 && combo % FEVER_COMBO === 0) {
    feverLeft = FEVER_LENGTH;
    feverStarted = true;
  }

  // ひっさつゲージ: 出したら 0 から。そうでなければ いっぱつ せいかいで ★1つ
  const firedSpecial = special?.kind === 'special';
  const gauge = firedSpecial ? 0 : retry ? s.gauge : Math.min(SPECIAL_GAUGE_MAX, s.gauge + Math.max(1, s.gaugeGain ?? 1));
  const gaugeFilled = gauge === SPECIAL_GAUGE_MAX && s.gauge < SPECIAL_GAUGE_MAX;

  // てきの こうげき: attackEvery 問ごと。モヤを はらした・ふらふらにした・おわった時は とんでこない
  const answered = s.results.length + 1;
  // かべバトルは モヤモヤだまの カウントで うつ（スリルで まちがえると 1つ 早まる。あまりは 次に もちこす）
  const orbsNow = (s.orbCount ?? 0) + 1;
  const attackDue = !finished && !s.dizzy && (wall ? orbsNow >= s.attackEvery : answered % s.attackEvery === 0);
  const prevented = attackDue && (enemyDefeated || dizzied);
  let attack: AttackEvent | null = null;
  let partyHp = s.partyHp;
  let downs = s.downs;
  let regen = 0;
  if (attackDue && !prevented) {
    // かべの スリル: ためた ちからの ぶん こうげきが つよく なる（+5 / +10。ほかの しまは たんい ぶん）
    const charge = wall ? Math.max(0, Math.min(CHARGE_MAX, s.charge ?? 0)) : 0;
    const chargeBonus = charge * scaled(CHARGE_STEP, unit);
    // ぬしの いかり: 1しゅう（9問）ごとに こうげきが つよく なる
    const rage = rageLevel(s);
    const raw = enemy.attack + chargeBonus + rage * (wall?.rage ?? 0);
    const scaledAttack = enemyAttackWith(raw, affinity.guard, affinity.exposed, unit);
    const damage = damageTaken(scaledAttack, s.team.defense, unit);
    const hpLeft = Math.max(0, partyHp - damage);
    const down = hpLeft === 0;
    // ぬしの かべ: げんきが 0 に なったら てったい（ふっかつしない）
    const retreat = down && endless;
    const hpRevived = retreat ? 0 : down ? Math.ceil(s.team.maxHp / 2) : hpLeft;
    // おおモヤの かべ: げんきが 0 に なると てきの モヤが すこし もどる（さいだいの モヤは こえない）
    if (down && wall && !endless) regen = Math.max(0, Math.min(enemy.maxHp - hpAfter, Math.round(enemy.maxHp * wall.regen)));
    if (retreat) finished = true;
    attack = {
      raw,
      scaled: scaledAttack,
      guard: affinity.guard,
      guardSlot: affinity.guardSlot,
      exposed: affinity.exposed,
      damage,
      blocked: scaledAttack - damage,
      hpAfter: hpLeft,
      down,
      hpRevived,
      retreat,
      rage,
      charge,
      chargeBonus,
      regen,
      enemyHpAfter: hpAfter + regen,
    };
    partyHp = hpRevived;
    if (down) downs += 1;
  }
  const fired = attack !== null;
  const wallState: Partial<BattleState> = wall
    ? {
        orbCount: dizzy || finished ? 0 : attackDue ? orbsNow - s.attackEvery : orbsNow,
        missOrb: false,
        charge: fired || dizzy || finished ? 0 : (s.charge ?? 0),
        regens: (s.regens ?? 0) + (regen > 0 ? 1 : 0),
        ...(finished ? { won: enemyDefeated } : {}),
      }
    : {};

  // ドロップ: ぼうけんで はらした子が ときどき なかまに なる（やり直しの正解でも 同じ・ぬしは なし）。
  // 12問 やりきって まだ 0ひきなら、さいごに はらした子が かならず なかまに なる。
  let drop: string | null = null;
  if (enemyDefeated && !isBoss && enemy.id !== undefined) {
    const lucky = rollsDrop(enemy.dropRoll ?? 1, enemy.rarity ?? 1, fever, s.drops.length, s.dropMul ?? 1);
    if (lucky || (finished && s.drops.length === 0)) drop = enemy.id;
  }
  const drops = drop ? [...s.drops, drop] : s.drops;

  const bonus = finished ? genkiBonus(partyHp, s.team.maxHp, downs) : 0;
  const enemies = s.enemies.map((e, i) => (i === s.enemyIndex ? { ...e, hp: hpAfter + regen } : e));
  const cleared = s.cleared + (enemyDefeated ? 1 : 0);
  const nextEnemy = enemyDefeated && !finished;
  if (nextEnemy && s.enemyIndex + 1 >= s.enemies.length) throw new Error('battle plan ran out of enemies');

  const state: BattleState = {
    ...s,
    enemies,
    enemyIndex: nextEnemy ? s.enemyIndex + 1 : s.enemyIndex,
    // ぬしバトルは 問題が なくなったら あたまに もどって つづく（かぎりなし）
    questionIndex: finished ? s.questionIndex : endless ? (s.questionIndex + 1) % s.questions.length : s.questionIndex + 1,
    misses: 0,
    hintUsed: false,
    combo,
    maxCombo: Math.max(s.maxCombo, combo),
    feverLeft,
    medalsEarned: s.medalsEarned + medals + bonus,
    results: [...s.results, { b: q.b, firstTryCorrect: !retry, usedHint: s.hintUsed }],
    finished,
    partyHp,
    downs,
    gauge,
    armed: special ? false : s.armed,
    specials: s.specials + (firedSpecial ? 1 : 0),
    cleared,
    dizzy,
    pursuitDamage: s.pursuitDamage + pursuitSum,
    genkiBonus: bonus,
    drops,
    ...wallState,
  };

  const event: HitEvent = {
    type: 'hit',
    damage: q.answer,
    retry,
    medals,
    combo,
    fever,
    feverStarted,
    special,
    pursuit,
    pursuitMatchups,
    partnerPursuit,
    drop,
    total: hpBefore - hpAfter,
    hpBefore,
    hpAfterAnswer,
    hpAfter,
    enemyDefeated,
    dizzied,
    finished,
    gauge,
    gaugeFilled,
    attack,
    attackPrevented: prevented,
    orbs: orbsLit(state),
    cleared,
    genkiBonus: bonus,
    lost,
    word: pickWord({ combo, fever, retry, enemyDefeated }),
  };
  return { state, event };
}
