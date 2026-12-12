import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BlockDiagram } from '../components/BlockDiagram';
import { Backdrop, BagIcon, HeartIcon, MedalCounter, ShieldIcon, SparkIcon, TypeBadge } from '../components/ui';
import { BOSS_ID, MONS, PARTNERS, partnerMonId, rarityOf, TYPE_COLOR, typeOf } from '../data/monsters';
import { prevDan, stageOf } from '../data/stages';
import { MATCHUP_MARK, teamMatchup, type Matchup } from '../engine/affinity';
import {
  answer,
  armSpecial,
  canArm,
  canCharge,
  CHARGE_SECONDS,
  CHARGE_STEP,
  chargeUp,
  createBattle,
  currentQuestion,
  FIRST_LAP,
  markHint,
  rageLevel,
  SPECIAL_GAUGE_MAX,
  totalQuestions,
  type AttackEvent,
  type BattleState,
  type HitEvent,
  type MissEvent,
} from '../engine/battle';
import { DUNGEON_THEME_DEFS, DUNGEON_TIERS, dungeonFloor } from '../engine/dungeon';
import { needsAutoHint } from '../engine/mastery';
import { adventureLineup, CHEERS, ENEMY_WEIGHT, PARTY_SIZE, RARE_ENEMY_WEIGHT, roleOwners, teamStats } from '../engine/party';
import { buildWall, NUSHI_TILE, wallEnemyId, wallName, type WallTile } from '../engine/wall';
import { tileTier } from '../engine/quest';
import { ANSWER_LOCK_MS, isAnswerLocked, reshuffleChoices } from '../engine/questions';
import { pick } from '../engine/rng';
import { buildAdventure, isFirstEver, planScaleDan, type BattlePlan, type PlanOptions } from '../engine/session';
import type { Question, QuestionResult } from '../engine/types';
import { fx } from '../fx/particles';
import { battleLayout, orbsWidth } from '../layout/battleLayout';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame, wallOutlook } from '../store/gameStore';
import { scaled, unitOf } from '../engine/scale';
import { masteryOf, openDans, stageProgress } from '../store/saveData';

/** enter: てきの登場 / ask: 出題中 / anim: 演出中 / teach: おしい！の あと / leave: モヤが はれる・てったい */
type Phase = 'enter' | 'ask' | 'anim' | 'teach' | 'leave';

/** 演出の長さ（秒）。正解の演出は 1.2 秒ちょうどで終わる。 */
const HIT_SECONDS = 1.2;
const HITSTOP = 0.08;
const IMPACT_AT = 0.14;
const RELEASE_AT = IMPACT_AT + HITSTOP;
/** ひっさつわざ（カットイン → 答えの連続ヒット → フィニッシュ）は 2.0 秒。 */
const SPECIAL_SECONDS = 2.0;
/** てきの こうげき（モヤモヤだま）は 0.9 秒、げんきを わける ふっかつは 1.2 秒。 */
const ATTACK_SECONDS = 0.9;
/** なかまに なった子が バッグに とびこむ（0.4秒だけ。モヤが はれる 1.3秒の中）。 */
const BAG_FLY_AT = 0.84;
const BAG_FLY_SECONDS = 0.4;
const REVIVE_SECONDS = 1.2;
/** かべバトルで 負けた時の「おしい！ あと ○○！」（てったい）。 */
const RETREAT_SECONDS = 1.9;
/** ぬしの いかり（1しゅうごと）の ひとこと。 */
const RAGE_SECONDS = 1.1;
/** 答えたタップで演出を飛ばしてしまわないための猶予（ミリ秒）。 */
const SKIP_GRACE_MS = 160;
/** ★3 スーパーレアの こうげきに まざる にじ色。 */
const RAINBOW = ['#ff7aa8', '#ffb347', '#ffe066', '#7bd86a', '#6ac6ff', '#c9a7ff'];
/** ひっさつの 連続ヒットで 出す 数字の 最大数（3〜9ヒット）。 */
const MAX_MULTI = 10;
/** 連続ヒットの 数字が 出る場所（てきの まん中からの ずれ。てきの大きさに かける）。 */
const MULTI_SPOTS: [number, number][] = [
  [-0.62, -0.42],
  [0.22, -0.6],
  [-0.3, 0.04],
  [0.4, -0.14],
  [-0.7, -0.12],
  [0.0, -0.66],
  [0.3, 0.1],
  [-0.5, -0.58],
  [0.1, -0.3],
  [-0.4, -0.26],
];

/** なかまの ふきだし（まちがえた時の おうえん）。 */
interface Callout {
  key: number;
  slot: number;
  text: string;
}

/** 開発中だけ: ?atk=60 で てきの こうげきを かえて、ふっかつの演出を たしかめる（本番ビルドには 入らない）。 */
function devAttack(plan: BattlePlan): BattlePlan {
  if (!import.meta.env.DEV) return plan;
  const raw = new URLSearchParams(window.location.search).get('atk');
  const attack = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(attack) ? { ...plan, enemies: plan.enemies.map((e) => ({ ...e, attack })) } : plan;
}

export function BattleScreen() {
  const mode = useGame((s) => s.battleMode);
  const completeBattle = useGame((s) => s.completeBattle);
  const go = useGame((s) => s.go);
  const [save] = useState(() => useGame.getState().save); // はじまった時点のセーブ
  const reduced = save.reducedFx;
  const isBoss = mode === 'boss';
  const stage = useStage();

  // なかま（あいぼうの足もとに ならぶ2体）。ロールで パーティを 強くする
  const [allies] = useState<string[]>(() => (save.party ?? []).filter((id) => MONS[id]).slice(0, PARTY_SIZE));
  // いまの しま（だん）。出題・おぼえ度は この だんの もの
  const dan = save.currentDan;
  const island = stageOf(dan);
  const mastery = masteryOf(save, dan);
  const bossId = island.bossId ?? BOSS_ID;
  // バトルの ばしょ: ぼうけんマップの マス（おくほど てきが つよい）か、きょうの ダンジョン
  const [venue] = useState(() => useGame.getState().battleVenue);
  const [powerUp] = useState(() => useGame.getState().battlePowerUp);
  // かべバトル（おおモヤ③⑥・ぬし）: 9問（ぬしは たおせるまで）で モヤを 0 に できたら かち。負けても ぜんぶ もちかえる
  const wallTile: WallTile | null = isBoss ? (venue.kind === 'wall' ? venue.tile : NUSHI_TILE) : null;
  const isNushi = wallTile === NUSHI_TILE;
  const dungeon = !isBoss && venue.kind === 'dungeon' ? venue : null;
  const dungeonDef = dungeon ? DUNGEON_THEME_DEFS[dungeon.theme] : null;
  // テーマの ごほうび（なかまに なりやすい・レアが 出やすい）は その日の さいしょの 1回だけ。れんしゅうでは つかない
  const themeBonus = !!dungeon && !dungeon.practice;
  const strongMoya = !isBoss && venue.kind === 'quest' && venue.strong === true;
  const tier = tileTier(venue.kind === 'quest' ? venue.tile : 1);
  // おさらい: 2つめの しまからは、まえの しま（ひらいている時）の 3問が まざる
  const reviewDan = prevDan(dan);
  const review = !isBoss && reviewDan !== null && stageOf(reviewDan).playable && stageProgress(save, reviewDan).unlocked ? { dan: reviewDan, mastery: masteryOf(save, reviewDan) } : undefined;
  // 3すくみ: あいぼうと なかまの ぞくせいを わたす（かわるのは 小さな ついげき と てきの こうげき だけ）
  // つよさの 数字は しまの たんい（だん × ○。1のしまは 2）に そろう。ミックス出題の時は 問題の だんの 平均に そろえる
  const [{ enemyIds, team, initial }] = useState(() => {
    // おさらいデー: もう あそんだ ことの ある しま（ひらいている しま）の 問題を まぜる
    const mixSources = dungeonDef?.mix
      ? openDans(save)
          .filter((d) => !isFirstEver(masteryOf(save, d)))
          .map((d) => ({ dan: d, mastery: masteryOf(save, d) }))
      : [];
    const mixed = mixSources.length > 1;
    // パーティにいる子も てきに 出る（はらすと なかまに なる ことが ある）。はじめての ぼうけんは ★1 の子だけ
    const pool = mixed ? mixSources.flatMap((s) => stageOf(s.dan).wildIds) : island.wildIds;
    const rareUp = dungeon ? themeBonus && !!dungeonDef?.rareUp : tier.big || strongMoya;
    const ids = wallTile !== null ? [wallEnemyId(dan, wallTile)] : adventureLineup(Math.random, pool, !mixed && isFirstEver(mastery), 12, rarityOf, rareUp ? RARE_ENEMY_WEIGHT : ENEMY_WEIGHT);
    const opts: PlanOptions = {
      difficulty: save.difficulty,
      dan,
      enemyInfo: ids.map((id) => ({ id, type: typeOf(id), rarity: rarityOf(id) })),
      review,
      // ダンジョンは はらすたびに 1かい おりて つよく なる。ぼうけんマップは マスの つよさ
      tier: dungeon ? DUNGEON_TIERS : tier,
      ...(mixed ? { mix: mixSources } : {}),
      ...(dungeonDef ? { dropMul: themeBonus ? dungeonDef.dropMul : 1, gaugeGain: dungeonDef.gaugeGain, gaugeStart: dungeonDef.gaugeStart } : {}),
      ...(powerUp ? { gaugeStart: SPECIAL_GAUGE_MAX } : {}),
    };
    // かべは リベンジ（負けた 回数ぶん モヤが うすい）と「かべの スリル」を のせる。出題は かわらない
    const rawWallPlan =
      wallTile !== null
        ? buildWall(Math.random, { dan, tile: wallTile, difficulty: save.difficulty, losses: wallOutlook(save, wallTile, dan).losses, thrill: save.wallThrill })
        : null;
    const plan = rawWallPlan
      ? powerUp
        ? { ...rawWallPlan, gaugeStart: SPECIAL_GAUGE_MAX }
        : rawWallPlan
      : buildAdventure(mastery, Math.random, opts);
    const stats = teamStats(allies, save.partnerStage === 2, undefined, PARTNERS[save.partner ?? 'fire'].type, unitOf(planScaleDan(plan.questions, dan, mixed)));
    return { enemyIds: ids, team: stats, initial: createBattle(mode, devAttack(plan), stats) };
  });
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  // ぬしを なかまに して ぬしに いどむ時は、モヤが つくった かげ（いろちがい）が あいて
  const shadowBoss = isNushi && allies.includes(bossId);
  const endless = initial.wall?.endless === true;
  const thrill = initial.wall?.thrill === true;
  const unit = team.unit ?? 5;

  const battleRef = useRef<BattleState>(initial);
  const phaseRef = useRef<Phase>('enter');
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const animStartRef = useRef(0);
  const shownAtRef = useRef(0);
  const startedAtRef = useRef(performance.now());
  const finishedRef = useRef(false);
  const rageRef = useRef(0);
  const timers = useRef<number[]>([]);
  const hpProxy = useRef({ v: initial.enemies[0].hp });
  const teamProxy = useRef({ v: initial.partyHp });

  const shakeRef = useRef<HTMLDivElement>(null);
  const partnerRef = useRef<HTMLDivElement>(null);
  const enemyRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const dmgRef = useRef<HTMLDivElement>(null);
  const dodgeRef = useRef<HTMLDivElement>(null);
  const missRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const allyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pursuitRefs = useRef<(HTMLDivElement | null)[]>([]);
  const multiRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ghostAnswerRef = useRef<HTMLSpanElement>(null);
  const ghostAllyRef = useRef<HTMLSpanElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const shieldRef = useRef<HTMLDivElement>(null);
  const kakinRef = useRef<HTMLDivElement>(null);
  const lossRef = useRef<HTMLDivElement>(null);
  const regenRef = useRef<HTMLDivElement>(null);
  const partnerPursuitRef = useRef<HTMLDivElement>(null);
  const batsugunRef = useRef<HTMLDivElement>(null);
  const bagRef = useRef<HTMLDivElement>(null);
  const cutinRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const calloutKey = useRef(0);

  const [phase, setPhaseState] = useState<Phase>('enter');
  const [enemyIdx, setEnemyIdx] = useState(0);
  const [hp, setHp] = useState(initial.enemies[0].hp);
  /** ゲージの むらさきの帯（こうげきの しゅんかんに へり、白・なかま色の帯が あとから ちぢむ） */
  const [hpFill, setHpFill] = useState(initial.enemies[0].hp);
  const [teamHp, setTeamHp] = useState(initial.partyHp);
  const [teamHit, setTeamHit] = useState(0);
  const [loss, setLoss] = useState(0);
  const [orbs, setOrbs] = useState(0);
  const [orbFire, setOrbFire] = useState(false);
  const [gauge, setGauge] = useState(initial.gauge);
  const [armed, setArmed] = useState(false);
  const [cutin, setCutin] = useState<'special' | 'finish'>('special');
  const [dizzy, setDizzy] = useState(false);
  const [q, setQ] = useState<Question>(() => currentQuestion(initial));
  const [qKey, setQKey] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [labels, setLabels] = useState(false);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [pop, setPop] = useState({ word: '', damage: 0, pursuit: [] as number[], matchups: [] as Matchup[], partnerPursuit: 0, hits: 0 });
  /** バッグの中（この ぼうけんで なかまに なった数） */
  const [bag, setBag] = useState(0);
  /** てきの こうげきを はじいた時の ことば（🛡ロール: カキン！ / 3すくみの とくい: ガード！） */
  const [guardWord, setGuardWord] = useState<'カキン！' | 'ガード！'>('カキン！');
  const [combo, setCombo] = useState(0);
  const [medals, setMedals] = useState(0);
  const [medalPulse, setMedalPulse] = useState(0);
  const [fever, setFever] = useState(false);
  const [feverKey, setFeverKey] = useState(0);
  const [banner, setBanner] = useState('');
  const [happy, setHappy] = useState(false);
  const [answered, setAnswered] = useState<QuestionResult[]>([]);
  const [paused, setPaused] = useState(false);
  const [callout, setCallout] = useState<Callout | null>(null);
  /** かべの スリル: てきが ためた ちから（0〜2）と、まちがいで だまが すすんだ 合図 */
  const [charge, setCharge] = useState(0);
  const [orbJump, setOrbJump] = useState(0);
  /** おおモヤの かべで もどった モヤ（ふっかつの時に 見せる） */
  const [regen, setRegen] = useState(0);
  /** ぬしの いかり（0 = 1しゅうめ） */
  const [rage, setRage] = useState(0);
  const [retreating, setRetreating] = useState(false);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const enemyId = enemyIds[enemyIdx];
  const enemyMon = MONS[enemyId];
  const enemyName = shadowBoss ? `モヤ${enemyMon.name}` : enemyMon.name;
  // ばしょの ふだ: ダンジョンは「ちか ○かい」、おおモヤの マスは「おおモヤ」、つよいモヤマスは「つよいモヤ」
  const venueTag = wallTile !== null ? (isNushi ? null : wallName(wallTile)) : dungeon ? `ちか ${dungeonFloor(enemyIdx)}かい` : strongMoya ? 'つよいモヤ' : tier.big ? 'おおモヤ' : null;
  // 向き（よこ・たて）ごとの配置。よこむきは これまでの固定値そのまま
  const L = battleLayout(stage, isNushi, q.choices.length);
  const { enemySize, enemyBox } = L;
  const enemyCenter: [number, number] = [enemyBox.left + enemySize / 2, enemyBox.top + enemySize / 2];
  const partnerCenter: [number, number] = [L.partnerBox.left + L.partnerSize / 2, L.partnerBox.top + L.partnerSize / 2];
  const maxHp = initial.enemies[enemyIdx].maxHp;
  // ぬし（たおせるまで つづく）は 1しゅう 9問ずつ かぞえる
  const total = endless ? FIRST_LAP : totalQuestions(initial);
  const lap = endless ? Math.floor(answered.length / FIRST_LAP) : 0;
  const lapAnswered = endless ? answered.slice(lap * FIRST_LAP) : answered;
  const attackEvery = initial.attackEvery;
  const lastQuestion = endless ? dizzy && answered.length === FIRST_LAP - 1 : answered.length === total - 1;

  // いまの てきに たいする あいしょう（◎ とくい / △ にがて）
  const affinity = teamMatchup(team.partnerType, team.allyTypes ?? [], typeOf(enemyId));
  const bagCenter: [number, number] = [L.bag.left + L.bag.width / 2, L.bag.top + L.bag.height / 2];

  const allyEls = () => allies.map((_, i) => allyRefs.current[i]).filter((el): el is HTMLDivElement => !!el);
  const allyCenter = (slot: number): [number, number] => [L.allyBoxes[slot].left + L.allySize / 2, L.allyBoxes[slot].top + L.allySize / 2];
  /** なかまが てきに とびかかる きょり。 */
  const allyRush = (slot: number) => ({
    x: enemyBox.left + enemySize * 0.22 - (L.allyBoxes[slot].left + L.allySize),
    y: enemyBox.top + enemySize * (0.5 + 0.22 * slot) - (L.allyBoxes[slot].top + L.allySize / 2),
  });
  /** ついげきの 小さな数字が 出る場所。 */
  const pursuitSpot = (slot: number): [number, number] => [
    enemyCenter[0] + enemySize * (slot === 0 ? -0.6 : -0.18),
    enemyCenter[1] + enemySize * (slot === 0 ? 0.26 : 0.44),
  ];

  const say = (slot: number, text: string) => {
    calloutKey.current += 1;
    setCallout({ key: calloutKey.current, slot, text });
  };

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const run = (tl: gsap.core.Timeline) => {
    tlRef.current?.kill();
    tlRef.current = tl;
    animStartRef.current = performance.now();
  };

  /* ───── 出題 ───── */
  const startQuestion = (state: BattleState, retryQuestion?: Question) => {
    let s = state;
    const question = retryQuestion ?? currentQuestion(s);
    if (!retryQuestion) {
      // であい: おぼえ度0の問題は、ブロック図を最初から見せる
      // （おさらいの 問題は その だんの おぼえ度で 見る）
      const auto = !isNushi && needsAutoHint((question.a === dan ? mastery : masteryOf(save, question.a))[question.b]);
      if (auto) s = markHint(s);
      battleRef.current = s;
      setHintOpen(auto);
      setLabels(false);
    }
    setCallout(null);
    setQ(question);
    setQKey((k) => k + 1);
    setRevealed(false);
    setPicked(null);
    setFever(s.feverLeft > 0);
    setReady(false);
    shownAtRef.current = performance.now();
    later(() => setReady(true), ANSWER_LOCK_MS);
    setPhase('ask');
  };

  /* ───── 敵の登場 ───── */
  const playEnter = (state: BattleState) => {
    const id = enemyIds[state.enemyIndex];
    const name = shadowBoss ? `モヤ${MONS[id].name}` : MONS[id].name;
    setPhase('enter');
    const rarity = rarityOf(id);
    const kind = rarity >= 3 ? 'まぼろしの' : rarity === 2 ? 'レアな' : 'やせいの';
    // ダンジョン: はじめに テーマ、そのあとは「ちか ○かい」。おおモヤの マス: おおモヤに つつまれて 出てくる
    const where = dungeon ? (state.enemyIndex === 0 ? `${dungeonDef?.name ?? 'ダンジョン'}！ ` : `ちか ${dungeonFloor(state.enemyIndex)}かい！ `) : '';
    setBanner(
      isNushi
        ? `${island.name}の ぬし ${name}！`
        : wallTile !== null
          ? `${wallName(wallTile)}の かべ！ ${name}！`
          : strongMoya && !dungeon
            ? `つよいモヤの ${name}が あらわれた！`
            : tier.big && !dungeon
              ? `おおモヤの ${name}が あらわれた！`
              : `${where}${kind} ${name}が あらわれた！`,
    );
    const E = enemyRef.current;
    const Bn = bannerRef.current;
    const tl = gsap.timeline({ onComplete: () => startQuestion(state) });
    tl.set(E, { x: L.enterX, y: 0, opacity: 0, rotation: 0, scale: 1, scaleX: 1, scaleY: 1 }, 0)
      .to(E, { x: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' }, 0.05)
      .fromTo(Bn, { opacity: 0, y: 18, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.1)
      .to(Bn, { opacity: 0, duration: 0.15 }, isBoss ? 1.4 : 0.95);
    run(tl);
  };

  /** モヤゲージが 2色で へる: 答えの ぶん（白い帯）→ なかまの ついげき（なかまの色の帯）。 */
  const drainGauge = (tl: gsap.core.Timeline, event: HitEvent, enemyMax: number, at: number, answerSpan: number) => {
    const pct = (v: number) => `${(Math.max(0, v) / enemyMax) * 100}%`;
    const allyAt = at + answerSpan + 0.1;
    tl.call(() => setHpFill(event.hpAfter), [], at)
      .set(ghostAllyRef.current, { left: pct(event.hpAfter), width: pct(event.hpAfterAnswer - event.hpAfter), opacity: 1 }, at)
      .set(ghostAnswerRef.current, { left: pct(event.hpAfterAnswer), width: pct(event.hpBefore - event.hpAfterAnswer), opacity: 1 }, at)
      .to(ghostAnswerRef.current, { width: 0, duration: answerSpan, ease: 'power2.out' }, at + 0.06)
      .to(ghostAllyRef.current, { width: 0, duration: 0.26, ease: 'power2.out' }, allyAt)
      // 数字も 答えの ぶん → ついげきの ぶん の じゅんに へる
      .to(hpProxy.current, { v: event.hpAfterAnswer, duration: answerSpan, ease: 'power2.out', onUpdate: () => setHp(Math.round(hpProxy.current.v)) }, at + 0.06);
    if (event.hpAfter !== event.hpAfterAnswer) {
      tl.to(hpProxy.current, { v: event.hpAfter, duration: 0.26, ease: 'power2.out', onUpdate: () => setHp(Math.round(hpProxy.current.v)) }, allyAt);
    }
  };

  /** なかまの ついげき: 全員が とびかかり、小さな数字（+5 / +15）が 出る。時間は 足さない。 */
  const playPursuit = (tl: gsap.core.Timeline, event: HitEvent, at: number) => {
    const [ex, ey] = enemyCenter;
    // 3すくみ: とくいな子が いる時は「ばつぐん！」。あいぼうが とくいなら 小さな ついげき（+5）
    const good = event.partnerPursuit > 0 || event.pursuitMatchups.includes('good');
    if (good) {
      const Bt = batsugunRef.current;
      tl.fromTo(Bt, { opacity: 0, scale: 0.4, y: 8 }, { opacity: 1, scale: 1.08, y: 0, duration: 0.14, ease: 'back.out(3)' }, at + 0.1)
        .to(Bt, { scale: 1, duration: 0.3, ease: 'none' }, at + 0.24)
        .to(Bt, { opacity: 0, y: -10, duration: 0.12 }, at + 0.56);
    }
    if (event.partnerPursuit > 0) {
      const num = partnerPursuitRef.current;
      tl.call(() => fx()?.stars(ex + enemySize * 0.1, ey + enemySize * 0.2, 6, 0.7, [TYPE_COLOR[MONS[partnerId].type], '#ffffff']), [], at + 0.1)
        .fromTo(num, { opacity: 0, scale: 0.3, y: 10 }, { opacity: 1, scale: 1.15, y: -8, duration: 0.12, ease: 'back.out(2.5)' }, at + 0.1)
        .to(num, { scale: 1, y: -34, duration: 0.42, ease: 'power1.out' }, at + 0.22)
        .to(num, { opacity: 0, duration: 0.12 }, at + 0.55);
    }
    allies.forEach((id, i) => {
      const el = allyRefs.current[i];
      if (!el || event.pursuit[i] === undefined) return;
      const color = TYPE_COLOR[MONS[id].type];
      const legend = rarityOf(id) >= 3;
      const start = at + i * 0.05;
      const rush = allyRush(i);
      const num = pursuitRefs.current[i];
      tl.to(el, { x: rush.x, y: rush.y, scaleX: 1.12, scaleY: 0.9, duration: 0.13, ease: 'power2.in' }, start)
        .call(
          () => {
            const hx = ex - enemySize * 0.18;
            const hy = ey + enemySize * (0.22 * i - 0.05);
            fx()?.stars(hx, hy, legend ? 10 : 6, legend ? 0.9 : 0.7, legend ? RAINBOW : [color, '#ffffff']);
            if (legend) fx()?.ring(hx, hy, RAINBOW[(event.combo + i) % RAINBOW.length], 90);
          },
          [],
          start + 0.13,
        )
        .to(el, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.28, ease: 'back.out(1.8)' }, start + 0.2)
        .fromTo(num, { opacity: 0, scale: 0.3, y: 10 }, { opacity: 1, scale: event.pursuitMatchups[i] === 'good' ? 1.5 : 1.15, y: -8, duration: 0.12, ease: 'back.out(2.5)' }, start + 0.13)
        .to(num, { scale: event.pursuitMatchups[i] === 'good' ? 1.25 : 1, y: -34, duration: 0.42, ease: 'power1.out' }, start + 0.25)
        .to(num, { opacity: 0, duration: 0.12 }, start + 0.58);
    });
  };

  /** メダルが カウンターへ すいこまれる。 */
  const flyMedals = (tl: gsap.core.Timeline, event: HitEvent, state: BattleState, at: number, landAt: number) => {
    if (event.medals <= 0) return;
    const [ex, ey] = enemyCenter;
    tl.call(() => fx()?.medals(ex, ey, event.medals, L.medalTarget[0], L.medalTarget[1]), [], at).call(
      () => {
        // げんきボーナスは リザルトで 見せる
        setMedals(state.medalsEarned - state.genkiBonus);
        setMedalPulse((n) => n + 1);
      },
      [],
      landAt,
    );
  };

  /* ───── 正解: 無音の「気持ちいい」演出（1.2秒・タップでスキップ） ───── */
  const playHit = (event: HitEvent, state: BattleState, enemyMax: number) => {
    if (event.special) {
      playSpecial(event, state, enemyMax);
      return;
    }
    setPop({ word: event.word, damage: event.damage, pursuit: event.pursuit, matchups: event.pursuitMatchups, partnerPursuit: event.partnerPursuit, hits: 0 });
    const P = partnerRef.current;
    const E = enemyRef.current;
    const S = shakeRef.current;
    const W = wordRef.current;
    const Dm = dmgRef.current;
    const [ex, ey] = enemyCenter;
    const power = event.enemyDefeated ? 1.5 : event.fever || event.combo >= 5 ? 1.25 : event.combo >= 3 ? 1.1 : 1;
    const starCount = event.enemyDefeated ? 20 : event.combo >= 3 ? 16 : 12;
    const wordScale = Math.min(power, L.wordScaleMax);

    const tl = gsap.timeline({ onComplete: () => afterHit(event, state) });
    if (event.pursuit.length > 0 || event.partnerPursuit > 0) {
      // いっぱつ せいかい: なかま全員が ついげき（あいぼうの すぐ あとに 着弾）
      playPursuit(tl, event, RELEASE_AT + 0.1);
    } else {
      // やり直しの正解・なかまの ついげきなし: その場で 小ジャンプ
      allies.forEach((id, i) => {
        const el = allyRefs.current[i];
        if (!el) return;
        const [ax, ay] = allyCenter(i);
        tl.to(el, { y: -L.allySize * 0.24, duration: 0.11, ease: 'power2.out', yoyo: true, repeat: 1 }, RELEASE_AT + i * 0.05).call(
          () => fx()?.stars(ax, ay - L.allySize * 0.2, 4, 0.4, [TYPE_COLOR[MONS[id].type], '#ffffff']),
          [],
          RELEASE_AT + 0.02 + i * 0.05,
        );
      });
    }
    // 突進
    tl.to(P, { x: L.rushX, y: L.rushY, scaleX: 1.1, scaleY: 0.92, duration: IMPACT_AT, ease: 'power2.in' }, 0);
    // インパクト → ヒットストップ 80ms（全員ぴたっと止まる）
    tl.call(
      () => {
        setRevealed(true);
        if (!reduced) E?.classList.add('hit-flash');
      },
      [],
      IMPACT_AT,
    );
    tl.set(E, { scaleX: 0.86, scaleY: 1.1 }, IMPACT_AT);
    if (!reduced) tl.set(S, { scale: 1.03 }, IMPACT_AT);
    // 解放: のけぞり・画面シェイク・擬音・粒子・ダメージ数字
    tl.call(
      () => {
        E?.classList.remove('hit-flash');
        fx()?.ring(ex, ey, event.fever ? '#ffe066' : '#ffffff', 130 * power);
        fx()?.stars(ex, ey, starCount, power);
        setCombo(event.combo);
        setGauge(event.gauge);
      },
      [],
      RELEASE_AT,
    );
    tl.set(S, { scale: 1 }, RELEASE_AT);
    tl.to(E, { x: L.knockX * power, rotation: 9, scaleX: 1, scaleY: 1, duration: 0.1, ease: 'power3.out' }, RELEASE_AT)
      .to(E, { x: 0, rotation: 0, duration: 0.38, ease: 'elastic.out(1, 0.45)' }, RELEASE_AT + 0.1)
      .to(P, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.26, ease: 'back.out(2)' }, RELEASE_AT);
    if (!reduced) {
      const a = 13 * power;
      tl.to(
        S,
        {
          keyframes: { x: [0, -a, a * 0.85, -a * 0.6, a * 0.4, -a * 0.2, 0], y: [0, a * 0.55, -a * 0.5, a * 0.35, -a * 0.2, a * 0.1, 0], easeEach: 'none' },
          duration: 0.32,
          ease: 'none',
        },
        RELEASE_AT,
      );
    }
    tl.fromTo(W, { opacity: 0, scale: 0.2, rotation: -20, y: 0 }, { opacity: 1, scale: wordScale, rotation: -8, duration: 0.16, ease: 'back.out(3)' }, RELEASE_AT)
      .to(W, { scale: wordScale * 1.06, duration: 0.6, ease: 'none' }, RELEASE_AT + 0.16)
      .to(W, { opacity: 0, y: -22, duration: 0.14, ease: 'power1.in' }, 1.04);
    // 大きな数字は いつも 答え
    tl.fromTo(Dm, { opacity: 0, scale: 0.3, y: 24 }, { opacity: 1, scale: 1.4, y: -26, duration: 0.14, ease: 'back.out(2.5)' }, RELEASE_AT + 0.02)
      .to(Dm, { scale: 1, duration: 0.12, ease: 'power1.out' }, RELEASE_AT + 0.16)
      .to(Dm, { y: -84, duration: 0.62, ease: 'power1.out' }, RELEASE_AT + 0.18)
      .to(Dm, { opacity: 0, duration: 0.14 }, 1.04);
    // モヤが へる（白 → なかまの色）
    drainGauge(tl, event, enemyMax, RELEASE_AT, 0.3);
    // よこくの たま: 次が こうげきなら ぜんぶ つく
    tl.call(() => setOrbs(event.attack ? attackEvery : event.orbs), [], 0.6);
    flyMedals(tl, event, state, 0.46, 1.02);
    tl.to({}, { duration: 0.01 }, HIT_SECONDS - 0.01);
    run(tl);
  };

  /* ───── ひっさつわざ: カットイン → 答えの連続ヒット「45！45！45！」→ フィニッシュ（2.0秒・タップでスキップ） ───── */
  const playSpecial = (event: HitEvent, state: BattleState, enemyMax: number) => {
    const special = event.special!;
    const hits = Math.min(special.hits, MAX_MULTI);
    setCutin(special.kind);
    setPop({ word: 'ドッカーン！', damage: event.damage, pursuit: event.pursuit, matchups: event.pursuitMatchups, partnerPursuit: event.partnerPursuit, hits });
    setArmed(false);
    if (special.kind === 'special') setGauge(0); // つかった ゲージは すぐ からに
    const P = partnerRef.current;
    const E = enemyRef.current;
    const S = shakeRef.current;
    const W = wordRef.current;
    const C = cutinRef.current;
    const D = dimRef.current;
    const [ex, ey] = enemyCenter;
    const first = 0.64;
    const step = Math.min(0.2, 0.95 / hits);
    const lastHit = first + (hits - 1) * step;
    const wordScale = Math.min(1.5, L.wordScaleMax);

    const tl = gsap.timeline({ onComplete: () => afterHit(event, state) });
    // カットイン（あいぼうが よこから すべりこむ）
    tl.fromTo(D, { opacity: 0 }, { opacity: reduced ? 0.25 : 0.5, duration: 0.12 }, 0)
      .fromTo(C, { x: -stage.w, opacity: 1 }, { x: 0, duration: 0.18, ease: 'back.out(1.2)' }, 0)
      .to(C, { x: stage.w, duration: 0.14, ease: 'power2.in' }, 0.44)
      .set(C, { opacity: 0 }, 0.58)
      .to(D, { opacity: 0, duration: 0.2 }, 0.44);
    // あいぼうが とびこみ、答えの数が れんぞくで 当たる
    tl.to(P, { x: L.rushX, y: L.rushY, scaleX: 1.1, scaleY: 0.92, duration: 0.12, ease: 'power2.in' }, first - 0.12);
    for (let h = 0; h < hits; h++) {
      const t = first + h * step;
      const num = multiRefs.current[h];
      const side = h % 2 === 0 ? 1 : -1;
      tl.call(
        () => {
          if (h === 0) setRevealed(true);
          const [sx, sy] = MULTI_SPOTS[h % MULTI_SPOTS.length];
          fx()?.stars(ex + sx * enemySize, ey + sy * enemySize, 8, 0.9, h % 2 === 0 ? ['#ffe066', '#ffffff'] : RAINBOW);
          if (h % 2 === 0) fx()?.ring(ex, ey, RAINBOW[h % RAINBOW.length], 110);
        },
        [],
        t,
      )
        .to(E, { x: L.knockX * 0.7, rotation: 6 * side, scaleX: 0.94, scaleY: 1.05, duration: 0.04, ease: 'power3.out' }, t)
        .to(E, { x: 0, rotation: 0, scaleX: 1, scaleY: 1, duration: Math.max(0.04, step - 0.05), ease: 'power2.out' }, t + 0.04)
        .to(P, { x: L.rushX - 14 * side, duration: step / 2, ease: 'power1.inOut' }, t)
        .fromTo(num, { opacity: 0, scale: 0.3, rotation: -10 * side }, { opacity: 1, scale: 1.2, rotation: 4 * side, duration: 0.09, ease: 'back.out(2.5)' }, t)
        .to(num, { scale: 1, y: -16, duration: 0.3, ease: 'power1.out' }, t + 0.09)
        .to(num, { opacity: 0, duration: 0.14 }, Math.min(SPECIAL_SECONDS - 0.2, t + 0.5));
      if (!reduced) tl.to(S, { x: 7 * side, y: -4 * side, duration: 0.03, ease: 'none' }, t).to(S, { x: 0, y: 0, duration: 0.05, ease: 'none' }, t + 0.03);
    }
    // みんなで フィニッシュ: なかまも 1体ずつ とびこむ / ひっさつ: いっぱつ せいかいなら ついげき
    if (event.pursuit.length > 0 || event.partnerPursuit > 0) playPursuit(tl, event, lastHit + 0.08);
    else if (special.kind === 'finish') {
      allyEls().forEach((el, i) => {
        tl.to(el, { y: -L.allySize * 0.3, duration: 0.11, ease: 'power2.out', yoyo: true, repeat: 3 }, first + i * 0.06);
      });
    }
    drainGauge(tl, event, enemyMax, first, Math.max(0.2, lastHit - first + 0.16));
    // フィニッシュの 一撃
    const end = Math.min(SPECIAL_SECONDS - 0.42, lastHit + 0.16);
    tl.call(
      () => {
        fx()?.ring(ex, ey, '#ffe066', 220);
        fx()?.stars(ex, ey, 22, 1.4);
        setCombo(event.combo);
        setGauge(event.gauge);
      },
      [],
      end,
    )
      .to(P, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.26, ease: 'back.out(2)' }, end)
      .fromTo(W, { opacity: 0, scale: 0.2, rotation: -20, y: 0 }, { opacity: 1, scale: wordScale, rotation: -8, duration: 0.16, ease: 'back.out(3)' }, end)
      .to(W, { opacity: 0, y: -22, duration: 0.14, ease: 'power1.in' }, SPECIAL_SECONDS - 0.16);
    if (!reduced) {
      tl.to(
        S,
        { keyframes: { x: [0, -16, 13, -9, 6, -3, 0], y: [0, 9, -8, 5, -3, 2, 0], easeEach: 'none' }, duration: 0.32, ease: 'none' },
        end,
      );
    }
    tl.call(() => setOrbs(event.attack ? attackEvery : event.orbs), [], end);
    flyMedals(tl, event, state, end + 0.06, SPECIAL_SECONDS - 0.1);
    tl.to({}, { duration: 0.01 }, SPECIAL_SECONDS - 0.01);
    run(tl);
  };

  const afterHit = (event: HitEvent, state: BattleState) => {
    setAnswered(state.results);
    setHp(event.hpAfter);
    setHpFill(event.hpAfter);
    hpProxy.current.v = event.hpAfter;
    setGauge(event.gauge);
    setCombo(event.combo);
    if (event.enemyDefeated) {
      setOrbs(0);
      playDefeat(event, state);
      return;
    }
    if (event.lost) {
      // おおモヤの かべ: 9問で モヤが のこった →「おしい！ あと ○○！」
      playRetreat(state);
      return;
    }
    if (event.dizzied) {
      playDizzy(event, state);
      return;
    }
    if (event.attack) {
      playAttack(event.attack, event, state);
      return;
    }
    resume(event, state);
  };

  /** 演出が ぜんぶ おわって、次の問題へ。 */
  const resume = (event: HitEvent, state: BattleState) => {
    setOrbs(event.orbs);
    setOrbFire(false);
    setCharge(state.charge ?? 0);
    if (event.feverStarted) setFeverKey((k) => k + 1);
    // ぬし: 1しゅう（9問）ごとに おこって こうげきが つよく なる
    const nextRage = rageLevel(state);
    if (nextRage > rageRef.current && !state.dizzy) {
      rageRef.current = nextRage;
      playRage(nextRage, state);
      return;
    }
    startQuestion(state);
  };

  /* ───── ぬしの いかり: 1しゅう おわるごとに こうげきが つよく なる（1.1秒・タップでスキップ） ───── */
  const playRage = (level: number, state: BattleState) => {
    setPhase('anim');
    setRage(level);
    setBanner(`${enemyName}が おこった！ こうげきUP！`);
    const E = enemyRef.current;
    const Bn = bannerRef.current;
    const [ex, ey] = enemyCenter;
    const tl = gsap.timeline({ onComplete: () => startQuestion(state) });
    tl.call(() => fx()?.ring(ex, ey, '#ff5d5d', 200), [], 0.05)
      .fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.02)
      .to(E, { scaleX: 1.12, scaleY: 1.12, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.05)
      .to(Bn, { opacity: 0, duration: 0.15 }, RAGE_SECONDS - 0.16)
      .to({}, { duration: 0.01 }, RAGE_SECONDS - 0.01);
    if (!reduced) tl.to(shakeRef.current, { keyframes: { x: [0, -8, 7, -5, 3, 0], easeEach: 'none' }, duration: 0.3, ease: 'none' }, 0.1);
    run(tl);
  };

  /* ───── てきの こうげき「モヤモヤだま」（0.9秒・タップでスキップ）。まちがいとは 関係なく、よこくどおりに とんでくる ───── */
  const playAttack = (attack: AttackEvent, event: HitEvent, state: BattleState) => {
    setPhase('anim');
    setOrbs(attackEvery);
    setOrbFire(true);
    setLoss(attack.damage);
    setCharge(attack.charge);
    const P = partnerRef.current;
    const E = enemyRef.current;
    const B = ballRef.current;
    const Sh = shieldRef.current;
    const K = kakinRef.current;
    const Ls = lossRef.current;
    const [ex, ey] = enemyCenter;
    const [px, py] = partnerCenter;
    // 3すくみで とくいな子が いれば「ガード！」（なかまが 前に出る。あいぼう自身が とくいなら その場で はじく）。
    // いなければ 🛡の なかまが 前に出て うけとめる「カキン！」
    const roleGuard = attack.blocked > 0 ? roleOwners(allies, 'def')[0] : undefined;
    const guardSlot = attack.guard ? (attack.guardSlot ?? -1) : roleGuard ? allies.indexOf(roleGuard) : -1;
    const guardEl = guardSlot >= 0 ? allyRefs.current[guardSlot] : null;
    const shielded = attack.guard || !!guardEl;
    setGuardWord(attack.guard ? 'ガード！' : 'カキン！');
    // たまが 当たる場所: 盾が あれば あいぼうの 手前
    const hitX = px + L.partnerSize * (shielded ? 0.52 : 0.18);
    const hitY = py + (shielded ? L.partnerSize * 0.08 : 0);
    const impact = 0.5;

    const tl = gsap.timeline({
      onComplete: () => {
        setTeamHp(attack.hpAfter);
        teamProxy.current.v = attack.hpAfter;
        setCharge(0);
        // ぬしの かべ: みんなの げんきが 0 →「おしい！」で てったい（ふっかつしない）
        if (attack.retreat) playRetreat(state);
        else if (attack.down) playRevive(attack, event, state);
        else resume(event, state);
      },
    });
    // てきが ためて、モヤモヤだまを うつ
    tl.to(E, { scaleX: 1.08, scaleY: 0.94, duration: 0.12, ease: 'power2.out' }, 0)
      .to(E, { scaleX: 1, scaleY: 1, x: -L.knockX * 0.5, duration: 0.08, ease: 'power2.in' }, 0.14)
      .to(E, { x: 0, duration: 0.2, ease: 'power2.out' }, 0.22)
      .set(B, { x: ex - px, y: ey - py, opacity: 1, scale: 0.4 }, 0.16)
      .to(B, { x: hitX - px, y: hitY - py, scale: 1, duration: impact - 0.18, ease: 'power1.in' }, 0.18);
    if (shielded) {
      // 「カキン！／ガード！」: なかまが あいぼうの 前に とびだして はじく（あいぼうが とくいな時は 盾だけ）
      if (guardEl) {
        const [ax, ay] = allyCenter(guardSlot);
        tl.to(guardEl, { x: hitX - L.allySize * 0.5 - ax, y: hitY - ay, duration: 0.2, ease: 'power2.out' }, 0.2).to(
          guardEl,
          { x: 0, y: 0, duration: 0.2, ease: 'back.out(1.6)' },
          ATTACK_SECONDS - 0.22,
        );
      }
      tl.set(Sh, { opacity: 1, scale: 0.4 }, 0.34)
        .to(Sh, { scale: 1.15, duration: 0.12, ease: 'back.out(3)' }, 0.34)
        .call(
          () => {
            fx()?.ring(hitX, hitY, '#9be7ff', 120);
            fx()?.stars(hitX, hitY, 10, 0.8, ['#9be7ff', '#ffffff', '#ffe066']);
          },
          [],
          impact,
        )
        .to(B, { x: hitX - px + 70, y: hitY - py - 90, scale: 0.3, opacity: 0, duration: 0.2, ease: 'power2.out' }, impact)
        .fromTo(K, { opacity: 0, scale: 0.3, rotation: -14 }, { opacity: 1, scale: 1.1, rotation: -6, duration: 0.12, ease: 'back.out(3)' }, impact)
        .to(K, { opacity: 0, y: -14, duration: 0.12 }, ATTACK_SECONDS - 0.14)
        .to(Sh, { opacity: 0, duration: 0.12 }, ATTACK_SECONDS - 0.16);
    } else {
      tl.call(() => fx()?.ring(hitX, hitY, '#c9a7ff', 110), [], impact).to(B, { opacity: 0, scale: 1.6, duration: 0.1 }, impact);
    }
    // あいぼうが のけぞる（盾が あれば すこしだけ）
    const recoil = shielded ? 0.35 : 1;
    tl.to(P, { x: -18 * recoil, rotation: -9 * recoil, duration: 0.08, ease: 'power3.out' }, impact).to(P, { x: 0, rotation: 0, duration: 0.26, ease: 'elastic.out(1, 0.5)' }, impact + 0.08);
    // げんきが へる（小さな数字）
    tl.call(() => setTeamHit((n) => n + 1), [], impact)
      .to(teamProxy.current, { v: attack.hpAfter, duration: 0.3, ease: 'power2.out', onUpdate: () => setTeamHp(Math.round(teamProxy.current.v)) }, impact)
      .fromTo(Ls, { opacity: 0, y: 6, scale: 0.6 }, { opacity: 1, y: -10, scale: 1, duration: 0.14, ease: 'back.out(2)' }, impact)
      .to(Ls, { opacity: 0, y: -22, duration: 0.14 }, ATTACK_SECONDS - 0.14);
    tl.to({}, { duration: 0.01 }, ATTACK_SECONDS - 0.01);
    run(tl);
  };

  /* ───── げんきが 0: 負けない。「みんなの げんきを わけた！」で はんぶん ふっかつ（1.2秒・タップでスキップ） ───── */
  const playRevive = (attack: AttackEvent, event: HitEvent, state: BattleState) => {
    setBanner('みんなの げんきを わけた！');
    setRegen(attack.regen);
    const P = partnerRef.current;
    const Bn = bannerRef.current;
    const Rg = regenRef.current;
    const [px, py] = partnerCenter;
    const tl = gsap.timeline({
      onComplete: () => {
        setTeamHp(attack.hpRevived);
        teamProxy.current.v = attack.hpRevived;
        setHp(attack.enemyHpAfter);
        setHpFill(attack.enemyHpAfter);
        hpProxy.current.v = attack.enemyHpAfter;
        resume(event, state);
      },
    });
    // おおモヤの かべ: そのあいだに てきの モヤが すこし もどる
    if (attack.regen > 0) {
      tl.call(() => setHpFill(attack.enemyHpAfter), [], 0.5)
        .to(hpProxy.current, { v: attack.enemyHpAfter, duration: 0.4, ease: 'power1.out', onUpdate: () => setHp(Math.round(hpProxy.current.v)) }, 0.5)
        .fromTo(Rg, { opacity: 0, y: 8, scale: 0.7 }, { opacity: 1, y: 0, scale: 1, duration: 0.16, ease: 'back.out(2)' }, 0.5)
        .to(Rg, { opacity: 0, duration: 0.14 }, REVIVE_SECONDS - 0.16);
    }
    // へたり → なかまが かけよる → げんきが もどって ぴょん
    tl.to(P, { scaleY: 0.82, scaleX: 1.08, rotation: -6, duration: 0.16, ease: 'power2.out' }, 0)
      .fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.12);
    allyEls().forEach((el, i) => {
      const [ax, ay] = allyCenter(i);
      tl.to(el, { y: -L.allySize * 0.3, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.2 + i * 0.08).call(
        () => fx()?.stars(ax, ay - L.allySize * 0.3, 6, 0.6, ['#ff8fb4', '#ffd0e4', '#ffffff']),
        [],
        0.26 + i * 0.08,
      );
    });
    tl.call(
      () => {
        fx()?.ring(px, py, '#ff8fb4', 150);
        fx()?.stars(px, py - L.partnerSize * 0.2, 14, 0.9, ['#ff8fb4', '#ffe066', '#ffffff']);
      },
      [],
      0.5,
    )
      .to(teamProxy.current, { v: attack.hpRevived, duration: 0.4, ease: 'power2.out', onUpdate: () => setTeamHp(Math.round(teamProxy.current.v)) }, 0.5)
      .to(P, { scaleY: 1, scaleX: 1, rotation: 0, duration: 0.2, ease: 'back.out(2.5)' }, 0.5)
      .to(P, { y: -24, duration: 0.13, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.72)
      .to(Bn, { opacity: 0, duration: 0.15 }, REVIVE_SECONDS - 0.15);
    tl.to({}, { duration: 0.01 }, REVIVE_SECONDS - 0.01);
    run(tl);
  };

  /* ───── ぬしの モヤが 0:「ふらふら」になって こうげきを やめる（さいごの問題で フィニッシュ） ───── */
  const playDizzy = (event: HitEvent, state: BattleState) => {
    setPhase('anim');
    setDizzy(true);
    setOrbs(0);
    setOrbFire(false);
    setCharge(0);
    setBanner(`${enemyName}は ふらふらだ！`);
    const Bn = bannerRef.current;
    const [ex, ey] = enemyCenter;
    const tl = gsap.timeline({ onComplete: () => resume(event, state) });
    tl.call(() => fx()?.stars(ex, ey - enemySize * 0.3, 14, 0.9, ['#ffe066', '#ffffff']), [], 0)
      .fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.02)
      .to(Bn, { opacity: 0, duration: 0.15 }, 0.85)
      .to({}, { duration: 0.01 }, 0.99);
    run(tl);
  };

  /* ───── モヤが はれる ───── */
  const playDefeat = (event: HitEvent, state: BattleState) => {
    setPhase('leave');
    setHintOpen(false);
    setHappy(true);
    setDizzy(false);
    setCharge(0);
    setBanner(
      isBoss
        ? isNushi
          ? `${enemyName}の モヤが はれた！`
          : `${wallTile !== null ? wallName(wallTile) : 'おおモヤ'}を はらした！`
        : event.drop
          ? `${enemyName}が なかまに なった！`
          : event.attackPrevented
            ? 'こうげきの まえに モヤが はれた！'
            : 'モヤが はれた！',
    );
    const E = enemyRef.current;
    const Bn = bannerRef.current;
    const [ex, ey] = enemyCenter;
    const end = isBoss ? 1.9 : event.drop ? BAG_FLY_AT + BAG_FLY_SECONDS + 0.16 : 1.3;
    const tl = gsap.timeline({ onComplete: () => (event.finished ? finish(state) : nextEnemy(state)) });
    tl.call(
      () => {
        fx()?.ring(ex, ey, '#ffe066', 220);
        fx()?.stars(ex, ey, isBoss ? 30 : 18, 1.3);
        if (event.finished) fx()?.confetti(isBoss ? 110 : 70);
      },
      [],
      0,
    )
      .fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.05)
      .to(E, { y: -46, duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.12);
    // みんなで バンザイ（もとからある 1.3秒の中で）
    tl.to(partnerRef.current, { y: -26, duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.16);
    allyEls().forEach((el, i) => {
      tl.to(el, { y: -L.allySize * 0.34, duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.2 + i * 0.05);
    });
    if (isBoss) {
      tl.call(() => fx()?.fountain(ex, ey + 80, 36), [], 0.7).call(() => fx()?.stars(ex - 60, ey - 40, 18, 1.2), [], 1.1);
    } else if (event.drop) {
      // なかまに なった: 0.4秒だけ バッグに とびこむ（あけるのは リザルト）
      const [bx, by] = bagCenter;
      tl.to(E, { x: bx - ex, y: by - ey, scale: 0.14, rotation: -24, duration: BAG_FLY_SECONDS, ease: 'power2.in' }, BAG_FLY_AT)
        .set(E, { opacity: 0 }, BAG_FLY_AT + BAG_FLY_SECONDS)
        .call(
          () => {
            setBag(state.drops.length);
            fx()?.ring(bx, by, '#ffe066', 70);
            fx()?.stars(bx, by, 8, 0.6, ['#ffe066', '#ffffff', '#ff8fb4']);
          },
          [],
          BAG_FLY_AT + BAG_FLY_SECONDS,
        )
        .fromTo(bagRef.current, { scale: 1 }, { scale: 1.3, duration: 0.07, ease: 'power2.out', yoyo: true, repeat: 1 }, BAG_FLY_AT + BAG_FLY_SECONDS);
    } else {
      tl.to(E, { x: L.leaveX, opacity: 0, duration: 0.36, ease: 'power2.in' }, 0.84);
    }
    tl.to(Bn, { opacity: 0, duration: 0.15 }, end - 0.15).to({}, { duration: 0.01 }, end - 0.01);
    run(tl);
  };

  const nextEnemy = (state: BattleState) => {
    const idx = state.enemyIndex;
    setEnemyIdx(idx);
    setHp(state.enemies[idx].hp);
    setHpFill(state.enemies[idx].hp);
    hpProxy.current.v = state.enemies[idx].hp;
    // よこくの たまは てきが かわっても つづく（3問ごと）
    setOrbs(state.results.length % attackEvery);
    setOrbFire(false);
    setHappy(false);
    setRevealed(false);
    playEnter(state);
  };

  /* ───── かべバトルで 負けた:「おしい！ あと ○○！」で てったい（メダル・おぼえ度・チケット・スタンプは ぜんぶ もちかえる） ───── */
  const playRetreat = (state: BattleState) => {
    setPhase('leave');
    setHintOpen(false);
    setRetreating(true);
    setOrbs(0);
    setOrbFire(false);
    setCharge(0);
    const left = state.enemies[state.enemyIndex].hp;
    setBanner(`おしい！ あと ${left}！`);
    const P = partnerRef.current;
    const Bn = bannerRef.current;
    const tl = gsap.timeline({ onComplete: () => finish(state) });
    tl.fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' }, 0.05)
      // しょんぼり しない: ぴょんと はねて「つぎは かつぞ」→ いったん ひきあげる
      .to(P, { y: -22, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.3)
      .to(P, { x: -L.partnerSize * 1.6, opacity: 0, duration: 0.4, ease: 'power2.in' }, RETREAT_SECONDS - 0.62);
    allyEls().forEach((el, i) => {
      tl.to(el, { y: -L.allySize * 0.3, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.36 + i * 0.06).to(
        el,
        { x: -L.partnerSize * 1.6, opacity: 0, duration: 0.4, ease: 'power2.in' },
        RETREAT_SECONDS - 0.56 + i * 0.05,
      );
    });
    tl.to(Bn, { opacity: 0, duration: 0.15 }, RETREAT_SECONDS - 0.16).to({}, { duration: 0.01 }, RETREAT_SECONDS - 0.01);
    run(tl);
  };

  const finish = (state: BattleState) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    completeBattle(state, (performance.now() - startedAtRef.current) / 1000);
  };

  /* ───── まちがい: 責めない。「ひらり」→「おしい！」→ ブロック図 → もういちど（げんきも ひっさつゲージも へらない） ───── */
  const playMiss = (event: MissEvent, state: BattleState) => {
    const P = partnerRef.current;
    const E = enemyRef.current;
    const Dg = dodgeRef.current;
    const Ms = missRef.current;
    setCombo(0);
    // かべの スリル: まちがえると モヤモヤだまが 1つ すすむ（げんきは へらない）
    if (event.orbAdvanced) {
      later(() => {
        setOrbs(event.orbs);
        setOrbJump((n) => n + 1);
      }, 380);
    }
    const tl = gsap.timeline({
      onComplete: () => {
        setPicked(null);
        setHintOpen(true);
        setLabels(true);
        setRevealed(true);
        setPhase('teach');
      },
    });
    tl.to(P, { x: L.missRushX, y: L.missRushY, duration: 0.14, ease: 'power2.in' }, 0)
      .to(E, { x: L.dodgeX, y: L.dodgeY, rotation: 12, duration: 0.16, ease: 'power2.out' }, 0.1)
      .fromTo(Dg, { opacity: 0, y: 10 }, { opacity: 1, y: -12, duration: 0.15 }, 0.14)
      .to(P, { x: 0, y: 0, duration: 0.22, ease: 'power2.out' }, 0.2)
      .to(E, { x: 0, y: 0, rotation: 0, duration: 0.26, ease: 'power2.inOut' }, 0.34)
      .to(Dg, { opacity: 0, duration: 0.12 }, 0.5)
      .fromTo(Ms, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2.2)' }, 0.3)
      .to(Ms, { opacity: 0, duration: 0.15 }, 0.95);
    // なかまは こうげきしない。うなずいて おうえんする（おしい！の 0.95秒の中で）
    if (allies.length > 0) {
      const slot = state.misses % allies.length;
      const el = allyRefs.current[slot];
      tl.to(el, { rotation: 9, duration: 0.11, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 0.34).call(() => say(slot, pick(Math.random, CHEERS)), [], 0.34);
    }
    run(tl);
  };

  /* ───── 入力 ───── */
  const onAnswer = (choice: number) => {
    if (phaseRef.current !== 'ask' || paused) return;
    if (isAnswerLocked(shownAtRef.current, performance.now())) return; // 出題直後0.4秒ロック
    const before = battleRef.current;
    const enemyMax = before.enemies[before.enemyIndex].maxHp;
    const { state, event } = answer(before, choice);
    battleRef.current = state;
    setPicked(choice);
    setPhase('anim'); // 連打防止: 演出が終わるまで次の答えは受けつけない
    if (event.type === 'hit') playHit(event, state, enemyMax);
    else playMiss(event, state);
  };

  const onHint = () => {
    if (phaseRef.current !== 'ask') return;
    battleRef.current = markHint(battleRef.current);
    setHintOpen(true);
  };

  const onRetry = () => {
    if (phaseRef.current !== 'teach') return;
    startQuestion(battleRef.current, reshuffleChoices(q, Math.random));
  };

  /** ひっさつボタン: ★5つ たまっていたら「かまえる」。次の正解で 出る。 */
  const onArm = () => {
    const p = phaseRef.current;
    if (paused || (p !== 'ask' && p !== 'teach') || !canArm(battleRef.current)) return;
    battleRef.current = armSpecial(battleRef.current);
    setArmed(true);
    const cx = L.special.left + L.special.width / 2;
    const cy = L.special.top + L.special.height / 2;
    fx()?.ring(cx, cy, '#ffe066', 120);
    fx()?.stars(cx, cy, 12, 0.8, RAINBOW);
    gsap.fromTo(partnerRef.current, { y: 0 }, { y: -22, duration: 0.13, ease: 'power2.out', yoyo: true, repeat: 1 });
  };

  const onSkip = () => {
    const p = phaseRef.current;
    if (paused || (p !== 'anim' && p !== 'enter' && p !== 'leave')) return;
    if (performance.now() - animStartRef.current < SKIP_GRACE_MS) return;
    tlRef.current?.progress(1);
  };

  const onPause = () => {
    tlRef.current?.pause();
    setPaused(true);
  };
  const onResume = () => {
    setPaused(false);
    tlRef.current?.resume();
    shownAtRef.current = performance.now();
  };

  const enemyCenterRef = useRef(enemyCenter);
  enemyCenterRef.current = enemyCenter;

  useEffect(() => {
    playEnter(initial);
    const pending = timers.current;
    return () => {
      tlRef.current?.kill();
      tlRef.current = null;
      pending.forEach((t) => window.clearTimeout(t));
      fx()?.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // かべの スリル: かんがえこむと 10びょうごとに てきが ちからを ためる（さいだい 2だんかい・カウントダウンの 数字は 出さない）
  useEffect(() => {
    if (!thrill || phase !== 'ask' || paused) return;
    const id = window.setInterval(() => {
      const cur = battleRef.current;
      if (!canCharge(cur)) return;
      const next = chargeUp(cur);
      if (next !== cur) {
        battleRef.current = next;
        setCharge(next.charge ?? 0);
        const [ex, ey] = enemyCenterRef.current;
        fx()?.ring(ex, ey, '#b98bff', 140);
      }
    }, CHARGE_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [thrill, phase, paused, qKey]);

  const showQuestion = phase === 'ask' || phase === 'anim' || phase === 'teach';
  const gems = isNushi ? Array.from({ length: 9 }, (_, i) => answered.some((r) => r.b === i + 1)) : undefined;
  const hazeOpacity = happy ? 0 : dizzy ? 0.12 : Math.min(1, 0.25 + 0.65 * (hpFill / maxHp) + charge * 0.14);

  // たてむきの寸法は CSS変数で わたす（styles-portrait.css が使う）
  const pv = L.portrait;
  const rootVars = pv
    ? ({
        '--q-top': `${pv.questionTop}px`,
        '--q-h': `${pv.questionHeight}px`,
        '--hint-top': `${pv.hintTop}px`,
        '--ans-h': `${pv.answerHeight}px`,
        '--choice-h': `${pv.choiceHeight}px`,
      } as CSSProperties)
    : undefined;
  const [cx, cy] = enemyCenter;
  const wordPos = pv ? { left: Math.max(8, cx - enemySize / 2 - 250), top: cy - 110 } : { left: cx - 390, top: cy - 150 };
  const dodgePos = pv ? { left: cx - 50, top: enemyBox.top - 44 } : { left: cx - 40, top: cy - 170 };
  const multiW = pv ? 220 : 300;

  // ひっさつボタンの ようす
  const full = gauge >= SPECIAL_GAUGE_MAX;
  const specialState = lastQuestion ? 'finish' : armed ? 'armed' : full ? 'ready' : 'charging';
  const specialLabel = lastQuestion ? 'フィニッシュ' : armed ? 'かまえ！' : 'ひっさつ';
  const orbW = orbsWidth(attackEvery, L.orbSize, L.orbGap);
  // 次の正解の あとに こうげきが くる
  const orbWarn = !dizzy && !orbFire && orbs >= attackEvery - 1 && !lastQuestion;
  const allyColors = allies.map((id) => TYPE_COLOR[MONS[id].type]);
  const ghostAllyBg = allyColors.length > 1 ? `linear-gradient(90deg, ${allyColors[0]}, ${allyColors[1]})` : (allyColors[0] ?? '#ffd23f');

  return (
    <div
      className={`screen battle-screen${fever ? ' is-fever' : ''}${isBoss ? ' is-boss' : ''}${retreating ? ' is-retreating' : ''}`}
      style={rootVars}
      onPointerDown={onSkip}
    >
      <div className="battle-shake" ref={shakeRef}>
        <Backdrop variant={isBoss ? 'boss' : dungeon ? 'night' : 'battle'} theme={dungeon ? undefined : island.theme} />
        <div className="fever-bg" aria-hidden="true" />

        <header className="battle-hud">
          <button className="btn-pause" onClick={onPause} aria-label="ひとやすみ">
            <span />
            <span />
          </button>
          <div className="pips">
            {endless && <span className={`pips-lap${rage > 0 ? ' pips-lap-rage' : ''}`}>{lap + 1}しゅうめ</span>}
            {Array.from({ length: total }, (_, i) => {
              const r = lapAnswered[i];
              const cls = r ? (r.firstTryCorrect ? ' pip-star' : ' pip-ok') : i === lapAnswered.length ? ' pip-now' : '';
              // てきの こうげきの 間かく（3問ごと・ぬしは 2問ごと）で くぎる
              const gap = i > 0 && i % attackEvery === 0 ? ' pip-gap' : '';
              return <span key={i} className={`pip${cls}${gap}`} />;
            })}
          </div>
          <div key={medalPulse} className={medalPulse > 0 ? 'medal-pulse' : undefined}>
            <MedalCounter value={medals} />
          </div>
        </header>

        <div className="fighter-info fighter-left">
          <span className="fighter-name">{MONS[partnerId].name}</span>
        </div>

        {/* みんなの げんき（HP）。へるのは モヤモヤだまの 時だけ */}
        <div className="team-hp" style={L.teamHp} aria-label={`げんき ${teamHp}`}>
          <span key={teamHit} className={`team-hp-bar${teamHit > 0 ? ' team-hp-hit' : ''}`}>
            <span className={`team-hp-fill${teamHp / team.maxHp < 0.3 ? ' team-hp-low' : ''}`} style={{ width: `${(teamHp / team.maxHp) * 100}%` }} />
            <span className="team-hp-text">
              <HeartIcon size={pv ? 17 : 21} />
              げんき {teamHp}
            </span>
          </span>
        </div>
        <div className="pop-loss" ref={lossRef} style={{ left: L.teamHp.left + L.teamHp.width - 46, top: L.teamHp.top - 4 }}>
          −{loss}
        </div>

        {combo >= 2 && (
          <span key={combo} className="combo-badge" style={L.combo}>
            <b>{combo}</b>コンボ！
          </span>
        )}

        <div className="fighter-info fighter-right">
          <span className="fighter-name">
            {venueTag && <span className={`venue-tag${dungeon ? ' venue-tag-dungeon' : ''}`}>{venueTag}</span>}
            {enemyName} <TypeBadge type={enemyMon.type} />
          </span>
        </div>

        {/* てきの ぎょう: モヤモヤだま（こうげきの よこく）＋ モヤ（HP）ゲージ */}
        <div className="moya-row" style={L.enemyRow}>
          <span
            className={`orbs${orbWarn ? ' orbs-warn' : ''}${orbFire ? ' orbs-fire' : ''}${dizzy ? ' orbs-off' : ''}`}
            style={{ width: orbW, gap: L.orbGap }}
            aria-label={`モヤモヤだま ${orbs} / ${attackEvery}`}
          >
            {Array.from({ length: attackEvery }, (_, i) => (
              <span key={`${i}-${i < orbs}`} className={`orb${i < orbs ? ' orb-on' : ''}`} style={{ width: L.orbSize, height: L.orbSize }} />
            ))}
          </span>
          {orbJump > 0 && (
            <span key={orbJump} className="orb-jump-note">
              たまが すすんだ！
            </span>
          )}
          <span className="hp-bar">
            <span className="hp-fill" style={{ width: `${(hpFill / maxHp) * 100}%` }} />
            <span className="hp-ghost hp-ghost-ally" ref={ghostAllyRef} style={{ background: ghostAllyBg }} />
            <span className="hp-ghost hp-ghost-answer" ref={ghostAnswerRef} />
            <span className="hp-text">{dizzy ? 'ふらふら' : `モヤ ${hp}`}</span>
          </span>
        </div>
        {(rage > 0 || charge > 0) && !dizzy && !happy && !retreating && (
          <div className="enemy-status-tags" style={{ left: L.enemyRow.left, top: L.enemyRow.top + L.enemyRow.height + 4, width: L.enemyRow.width }}>
            {rage > 0 && <span className="rage-badge">おこってる！{rage > 1 ? ` ×${rage}` : ''}</span>}
            {charge > 0 && (
              <span key={charge} className={`charge-badge charge-badge-${charge}`}>
                {charge >= 2 ? 'ちから まんたん…！' : 'ちからを ためてる…！'} +{charge * scaled(CHARGE_STEP, unit)}
              </span>
            )}
          </div>
        )}
        <div className="pop-regen" ref={regenRef} style={{ left: L.enemyRow.left + L.enemyRow.width - 130, top: L.enemyRow.top + L.enemyRow.height + 2 }}>
          モヤ +{regen}
        </div>

        <div className={`question-panel${showQuestion ? '' : ' question-hidden'}`}>
          {q.a !== dan && <span className="q-review">{q.a}のだんの おさらい</span>}
          <span key={qKey} className="question-inner">
            <span className="q-num">{q.a}</span>
            <span className="q-op">×</span>
            <span className="q-num">{q.b}</span>
            <span className="q-op">=</span>
            <span className={revealed ? 'q-num q-answer' : 'q-num q-blank'}>{revealed ? q.answer : '？'}</span>
          </span>
        </div>

        <div className={`battle-partner${armed ? ' is-armed' : ''}`} ref={partnerRef} style={L.partnerBox}>
          <Mon id={partnerId} size={L.partnerSize} bob={phase === 'ask'} />
          {showQuestion && affinity.partner !== 'even' && (
            <span className={`affinity-mark affinity-${affinity.partner} affinity-partner`} aria-label={affinity.partner === 'good' ? 'とくい' : 'にがて'}>
              {MATCHUP_MARK[affinity.partner]}
            </span>
          )}
        </div>

        {allies.map((id, i) => (
          <div
            key={id}
            className="battle-ally"
            ref={(el) => {
              allyRefs.current[i] = el;
            }}
            style={{ ...L.allyBoxes[i], width: L.allySize, height: L.allySize }}
          >
            <Mon
              id={id}
              size={L.allySize}
              shiny={!!save.collection[id]?.shiny}
              gems={9}
              aura
              bob={phase === 'ask'}
              className="ally-in"
              style={{ animationDelay: `${0.15 + i * 0.12}s` }}
            />
            {showQuestion && affinity.allies[i] !== 'even' && (
              <span className={`affinity-mark affinity-${affinity.allies[i]}`} aria-label={affinity.allies[i] === 'good' ? 'とくい' : 'にがて'}>
                {MATCHUP_MARK[affinity.allies[i]]}
              </span>
            )}
          </div>
        ))}

        {/* バッグ: この ぼうけんで なかまに なった子が 入る（あけるのは リザルト）。ぬしバトルには ない */}
        {!isBoss && (
          <div className={`drop-bag${bag > 0 ? ' drop-bag-on' : ''}`} ref={bagRef} style={L.bag} aria-label={`バッグ ${bag}ひき`}>
            <BagIcon size={L.bag.height} />
            {bag > 0 && (
              <b key={bag} className="drop-bag-count">
                {bag}
              </b>
            )}
          </div>
        )}

        <div
          className={`battle-enemy${dizzy ? ' is-dizzy' : ''}${charge > 0 && !dizzy && !happy && !retreating ? ` battle-enemy-charge-${charge}` : ''}${rage > 0 && !dizzy && !happy ? ' is-raging' : ''}`}
          ref={enemyRef}
          style={{ ...enemyBox, width: enemySize, height: enemySize }}
        >
          <div className="haze" style={{ opacity: hazeOpacity }} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <Mon id={enemyId} size={enemySize} gems={gems} shiny={shadowBoss} bob={phase === 'ask'} />
          {dizzy && (
            <span className="dizzy-stars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          )}
        </div>

        {hintOpen && showQuestion && (
          <div className={`hint-card${phase === 'teach' ? ' hint-teach' : ''}`}>
            {/* ブロックは「だんの 数」この れつ。10この れつは 小さく ならべる（とびかぞえの 字は そのまま） */}
            <BlockDiagram
              key={`${qKey}-${labels}`}
              rows={q.b}
              cols={q.a}
              size={q.a > 5 ? Math.round(L.hintBlock(q.b) * 0.6) : L.hintBlock(q.b)}
              labelSize={q.a > 5 ? Math.round(L.hintBlock(q.b) * 0.9) : undefined}
              labels={labels}
            />
            {phase === 'teach' ? (
              <p className="hint-caption">
                {q.a}が {q.b}こで <b>{q.answer}</b> だよ！
              </p>
            ) : (
              <p className="hint-caption">
                {q.a}が {q.b}こ
              </p>
            )}
          </div>
        )}

        {/* ひっさつ: ★5つの ゲージ と まるい ボタン（式・ヒント・選択肢・かけモンの どれとも 重ならない あき領域） */}
        <div className={`special-gauge${full ? ' special-gauge-full' : ''}`} style={L.specialGauge} aria-label={`ひっさつゲージ ${gauge} / ${SPECIAL_GAUGE_MAX}`}>
          {Array.from({ length: SPECIAL_GAUGE_MAX }, (_, i) => (
            <svg key={`${i}-${i < gauge}`} viewBox="0 0 24 24" className={`special-star${i < gauge ? ' special-star-on' : ''}`} aria-hidden="true">
              <path d="M12 2 L15 8.800 L22.300 9.600 L16.800 14.500 L18.400 21.700 L12 18 L5.600 21.700 L7.200 14.500 L1.700 9.600 L9 8.800 Z" strokeWidth={2.2} strokeLinejoin="round" />
            </svg>
          ))}
        </div>
        <button
          className={`btn-special btn-special-${specialState}`}
          style={L.special}
          onClick={onArm}
          disabled={specialState === 'charging'}
          aria-label={specialState === 'ready' ? 'ひっさつわざを かまえる' : specialLabel}
        >
          <SparkIcon size={pv ? 30 : 32} />
          <span className="btn-special-text">{specialLabel}</span>
          {specialState === 'ready' && <span className="btn-special-tag">おして！</span>}
        </button>

        <div className="pop-word" ref={wordRef} style={wordPos}>
          {pop.word}
        </div>
        <div className="pop-damage" ref={dmgRef} style={{ left: cx - 150, top: cy - 80 }}>
          {pop.damage}
        </div>
        {/* ひっさつの 連続ヒット: 出る数字は ぜんぶ 答え（45！45！45！） */}
        {Array.from({ length: MAX_MULTI }, (_, i) => {
          const [sx, sy] = MULTI_SPOTS[i];
          const left = Math.min(stage.w - multiW, Math.max(0, cx + sx * enemySize - multiW / 2));
          return (
            <div
              key={i}
              className="pop-multi"
              ref={(el) => {
                multiRefs.current[i] = el;
              }}
              style={{ left, top: Math.max(pv ? 136 : 172, cy + sy * enemySize - (pv ? 44 : 60)), width: multiW }}
            >
              {i < pop.hits ? `${pop.damage}！` : ''}
            </div>
          );
        })}
        {/* なかまの ついげき: 小さな べつの数字（なかまの色） */}
        {allies.map((id, i) => {
          const [sx, sy] = pursuitSpot(i);
          return (
            <div
              key={id}
              className="pop-pursuit"
              ref={(el) => {
                pursuitRefs.current[i] = el;
              }}
              style={{ left: sx - 60, top: sy - 22, color: TYPE_COLOR[MONS[id].type] }}
            >
              +{pop.pursuit[i] ?? team.pursuits[i]}
            </div>
          );
        })}
        {/* 3すくみ: あいぼうが とくいな時の 小さな ついげき と「ばつぐん！」（大きな数字は いつも 答え） */}
        <div className="pop-pursuit" ref={partnerPursuitRef} style={{ left: cx + enemySize * 0.1 - 60, top: cy + enemySize * 0.2 - 22, color: TYPE_COLOR[MONS[partnerId].type] }}>
          +{pop.partnerPursuit}
        </div>
        <div className="pop-batsugun" ref={batsugunRef} style={{ left: cx - enemySize * 0.42 - 90, top: cy + enemySize * 0.6 - 20 }}>
          ばつぐん！
        </div>
        <div className="pop-dodge" ref={dodgeRef} style={dodgePos}>
          ひらり
        </div>
        <div className="pop-miss" ref={missRef}>
          おしい！
        </div>

        {/* てきの こうげき: モヤモヤだま・盾・「カキン！」 */}
        <div className={`moya-ball${charge > 0 ? ' moya-ball-charged' : ''}`} ref={ballRef} style={{ left: partnerCenter[0] - 27, top: partnerCenter[1] - 27 }} aria-hidden="true" />
        <div className="guard-shield" ref={shieldRef} style={{ left: partnerCenter[0] + L.partnerSize * 0.52 - 32, top: partnerCenter[1] + L.partnerSize * 0.08 - 34 }} aria-hidden="true">
          <ShieldIcon size={68} />
        </div>
        <div className="pop-kakin" ref={kakinRef} style={{ left: partnerCenter[0] + L.partnerSize * 0.3, top: partnerCenter[1] - L.partnerSize * 0.42 }}>
          {guardWord}
        </div>

        {/* ひっさつの カットイン */}
        <div className="special-dim" ref={dimRef} aria-hidden="true" />
        <div className={`special-cutin special-cutin-${cutin}`} ref={cutinRef} style={{ top: pv ? Math.max(150, L.partnerBox.top - 20) : 236 }}>
          <Mon id={partnerId} size={pv ? 120 : 160} />
          <span className="special-cutin-text">
            {cutin === 'finish' ? (
              <>
                みんなで <span>フィニッシュ！</span>
              </>
            ) : (
              'ひっさつ！'
            )}
          </span>
          {cutin === 'finish' &&
            allies.map((id) => <Mon key={id} id={id} size={pv ? 64 : 90} gems={9} shiny={!!save.collection[id]?.shiny} />)}
        </div>

        <div className="battle-banner" ref={bannerRef}>
          {banner}
        </div>
        {callout && allies[callout.slot] && (
          <div
            key={callout.key}
            className="ally-callout ally-callout-cheer"
            style={{ left: L.cheer.left, bottom: stage.h - L.cheer.bottom, maxWidth: L.cheer.maxWidth }}
          >
            <span className="ally-callout-text">{callout.text}</span>
          </div>
        )}
        {feverKey > 0 && (
          <div key={feverKey} className="fever-burst">
            フィーバー！
            <small>メダル 2ばい</small>
          </div>
        )}

        <div className="answer-area">
          {phase === 'teach' ? (
            <button className="btn btn-primary btn-big" onClick={onRetry}>
              もういちど！
            </button>
          ) : (
            showQuestion && (
              <>
                {!hintOpen && phase === 'ask' && (
                  <button className="btn btn-hint" onClick={onHint}>
                    <svg viewBox="0 0 24 24" width={30} height={30} aria-hidden="true">
                      <path d="M12 2.500 a7 7 0 0 0 -4 12.700 V17.500 h8 V15.200 A7 7 0 0 0 12 2.500 Z" fill="#fff7ae" stroke="#241445" strokeWidth={2} strokeLinejoin="round" />
                      <path d="M9 20.500 h6" stroke="#241445" strokeWidth={2.2} strokeLinecap="round" />
                    </svg>
                    ヒント
                  </button>
                )}
                <div className={`choices choices-${q.choices.length}${L.choiceGrid ? ' choices-grid' : ''}`}>
                  {q.choices.map((c, i) => (
                    <button
                      key={`${qKey}-${c}`}
                      className={`choice${c >= 100 ? ' choice-long' : ''}${picked === c ? ' choice-picked' : ''}${picked !== null && picked !== c ? ' choice-rest' : ''}${ready ? '' : ' choice-wait'}`}
                      style={{ animationDelay: `${i * 0.05}s` }}
                      onClick={() => onAnswer(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </>
            )
          )}
        </div>
      </div>

      {paused && (
        <div className="overlay">
          <div className="dialog">
            <p className="dialog-title">ひとやすみ</p>
            <div className="dialog-buttons">
              <button className="btn btn-primary btn-big" onClick={onResume}>
                つづける
              </button>
              <button className="btn" onClick={() => go('home')}>
                ホームへ もどる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
