import { bridgeChoice } from '../engine/structureBridge';
import { inverseDiv, inverseMul, shownChoice, promptCue } from '../engine/zpd';
import { sfx as sound } from '../audio/sfx';
import { HapticButton } from '../components/HapticButton';
import { useSceneBgm, useThinkingBgm } from '../audio/useBgm';
import { advancedFact, answerLabel, correctChoice, isOmiyage, remainderChoice, remainderUnlocked, templeUnlocked } from '../engine/advanced';
import {observeBattleAnswer} from '../festival/reportQueue';
import { OmiyageDiagram } from '../components/OmiyageDiagram';
import { EnemyStarBadge } from '../components/ChallengeBadges';
import { dungeonDans, frontierDan, guestFor, isGraduated } from '../engine/challenge';
import { questRank } from '../engine/enemyStars';
import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ShareDiagram } from '../components/ShareDiagram';
import { playHaptic, specialHaptic } from '../fx/haptics';
import { dueDans, isDue, sosDans } from '../engine/reviewCare';
import { divisionDans, divisionEncounter } from '../engine/division';
import { TenBundleDiagram } from '../components/TenBundleDiagram';
import { equipmentEffects } from '../engine/shop';
import { quickThreshold } from '../engine/battleBonuses';
import { questionSymbol } from '../engine/sansu';
import { isMultiplication } from '../engine/types';
import { BlockDiagram } from '../components/BlockDiagram';
import { Backdrop, BagIcon, HeartIcon, ShieldIcon, SparkIcon, TypeBadge } from '../components/ui';
import { BOSS_ID, MONS, PARTNERS, partnerMonId, rarityOf, TYPE_COLOR, typeOf } from '../data/monsters';
import { prevDan, stageOf } from '../data/stages';
import { MATCHUP_MARK, teamMatchup, type Matchup } from '../engine/affinity';
import {
  activeField,
  answer,
  armSpecial,
  canArm,
  canCharge,
  CHARGE_SECONDS,
  CHARGE_STEP,
  chargeUp,
  createBattle,
  armPartnerSkill,
  currentQuestion,
  enemyOrbsLit,
  FIRST_LAP,
  NUSHI_MAX_QUESTIONS,
  markHint,
  rageLevel,
  selectTarget,
  SPECIAL_GAUGE_MAX,
  targetEnemyIndex,
  totalQuestions,
  useAllySkill,
  waveRemainingHp,
  type AllySkillState,
  type AttackEvent,
  type BattleState,
  type EnemyState,
  type HitEvent,
  type MissEvent,
} from '../engine/battle';
import { deepDungeonQuestions, DUNGEON_MULTI_FLOOR, DUNGEON_THEME_DEFS, DUNGEON_TIERS, dungeonFloor } from '../engine/dungeon';
import { learnedPartnerSkills, PARTNER_GAUGE_MAX, PARTNER_SKILLS, type PartnerSkillId } from '../engine/partnerSkills';
import { SKILL_BADGE_LABEL, skillOf } from '../engine/skills';
import { needsAutoHint } from '../engine/mastery';
import { adventureLineup, CHEERS, ENEMY_WEIGHT, PARTY_SIZE, RARE_ENEMY_WEIGHT, roleOwners, teamPower, teamStats } from '../engine/party';
import { PlusBadge } from '../components/PowerUpStats';
import { buildWall, NUSHI_TILE, wallEnemyId, wallName, type WallTile } from '../engine/wall';
import { tileTier } from '../engine/quest';
import { ANSWER_LOCK_MS, isAnswerLocked, reshuffleChoices } from '../engine/questions';
import { pick } from '../engine/rng';
import { buildAdventure, buildTemple, planScaleDan, scaleEnemyForIsland, withAdventureRevenge, type BattlePlan, type PlanOptions } from '../engine/session';
import type { Question, QuestionResult } from '../engine/types';
import { fx } from '../fx/particles';
import { battleLayout, damagePopCenter, orbsWidth } from '../layout/battleLayout';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame, wallOutlook } from '../store/gameStore';
import { scaled, unitOf } from '../engine/scale';
import { defeatedBossIds, masteryOf, stageProgress } from '../store/saveData';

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
const MAX_MULTI = 22;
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
function hitWord(event: HitEvent, fallback: string = event.word): string {
  if (event.bridge) return 'ひらめき アタック！';
  if (event.calculation === 'div') return 'わる！';
  if (event.quick) return '⚡キラーン！はやうち！';
  if (event.preyCleared) return '🎯にがてこくふく！';
  if (event.calculation === 'add') return 'たす！';
  if (event.calculation === 'sub') return 'ひく！';
  return fallback;
}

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
  const reduced = save.reducedFx || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const partnerClears = defeatedBossIds(save).length;
  const partnerSkills = learnedPartnerSkills(partnerClears);
  const isBoss = mode === 'boss';
  const stage = useStage();

  // なかま（あいぼうの足もとに ならぶ2体）。ロールで パーティを 強くする
  const [allies] = useState<string[]>(() => (save.party ?? []).filter((id) => MONS[id]).slice(0, PARTY_SIZE));
  const mythParty = allies.some((id) => rarityOf(id) === 5);
  const [venue] = useState(() => useGame.getState().battleVenue);
  const [powerUp] = useState(() => useGame.getState().battlePowerUp);
  const [revenge] = useState(() => useGame.getState().battleRevenge);
  const wallTile: WallTile | null = isBoss ? (venue.kind === 'wall' ? venue.tile : NUSHI_TILE) : null;
  const isNushi = wallTile === NUSHI_TILE;
  const dungeon = !isBoss && venue.kind === 'dungeon' ? venue : null;
  const temple = venue.kind === 'temple';
  const dans = dungeon ? dungeonDans(save) : [temple ? 19 : save.currentDan];
  const dan = dans[0];
  const island = stageOf(dan);
  const mastery = masteryOf(save, dan);
  const bossId = island.bossId ?? BOSS_ID;
  const firstAdventure = !temple && !isBoss && !dungeon && !stageProgress(save, dan).adventureStarted && !stageProgress(save, dan).bossDefeated;
  const dungeonDef = dungeon ? DUNGEON_THEME_DEFS[dungeon.theme] : null;
  // テーマの ごほうび（なかまに なりやすい・レアが 出やすい）は その日の さいしょの 1回だけ。れんしゅうでは つかない
  const themeBonus = !!dungeon && !dungeon.practice;
  const strongMoya = !isBoss && venue.kind === 'quest' && venue.strong === true;
  const tier = tileTier(temple ? 6 : venue.kind === 'quest' ? venue.tile : 1);
  // おさらい: 2つめの しまからは、まえの しま（ひらいている時）の 3問が まざる
  const sos = !isBoss && !dungeon && sosDans(save).includes(dan);
  const careDan = sos ? dan : !isBoss && !firstAdventure ? dueDans(save)[0] : undefined;
  const reviewDan = prevDan(dan);
  const review = !isBoss && reviewDan !== null && stageOf(reviewDan).playable && stageProgress(save, reviewDan).unlocked &&
    (!isGraduated(save, reviewDan) || isDue(save, reviewDan)) ? { dan: reviewDan, mastery: masteryOf(save, reviewDan) } : undefined;
  // 3すくみ: あいぼうと なかまの ぞくせいを わたす（かわるのは 小さな ついげき と てきの こうげき だけ）
  // つよさの 数字は しまの たんい（だん × ○。1のしまは 2）に そろう。ミックス出題の時は 問題の だんの 平均に そろえる
  const [equipment] = useState(() => save.shop.equipment);
  const [{ enemyIds, team, initial }] = useState(() => {
    const reviewDans = dungeon && careDan !== undefined ? [...new Set([...dans, careDan])] : dans;
    const mixSources = dungeon ? reviewDans.map((d) => ({ dan: d, mastery: masteryOf(save, d) })) : [];
    const mixed = mixSources.length > 1;
    // パーティにいる子も てきに 出る（はらすと なかまに なる ことが ある）。はじめての ぼうけんは ★1 の子だけ
    const pool = mixed ? mixSources.flatMap((s) => stageOf(s.dan).wildIds) : island.wildIds;
    const rareUp = dungeon ? themeBonus && !!dungeonDef?.rareUp : tier.big || strongMoya;
    const ids = wallTile !== null ? [wallEnemyId(dan, wallTile)] : adventureLineup(Math.random, pool, firstAdventure, 12, rarityOf, rareUp ? RARE_ENEMY_WEIGHT : ENEMY_WEIGHT);
    const opts: PlanOptions = {
      difficulty: save.difficulty,
      dan,
      enemyInfo: ids.map((id) => ({ id, type: typeOf(id), rarity: rarityOf(id) })),
      review: dungeon ? undefined : review,
      zpd:save.zpd,
      bridgeRound: dan >= 6 && dan !== 10 ? save.sessionCount : undefined,
      sansu: { mode: save.sansuMode, progress: save.sansu, fixed: save.fixedSansuLevel, mix: save.mathMix },
      care: careDan === undefined ? undefined
        : { dan: careDan, mastery: masteryOf(save, careDan), setbacks: save.reviewCare.setbacks[careDan], sos },
      guest: !isBoss && !dungeon && !sos && !firstAdventure && save.upwardInvites ? guestFor(save, dan, Math.random) : undefined,
      division: { dans: divisionDans(save.stages), mastery: save.divMasteryByDan },
      firstAdventure,
      advanced: { ...(remainderUnlocked(save) ? { d3: save.advanced.d3 } : {}),
        ...(templeUnlocked(save) ? { m3: save.advanced.m3, m3Full: save.advanced.m3Full } : {}) },
      encounter: temple ? { stars: 5, size: 3 } : dungeon ? undefined : questRank(dan, tier.level, strongMoya, firstAdventure),
      dropMul: dungeon ? (themeBonus ? dungeonDef?.dropMul : 1) : frontierDan(save) === dan ? 1.5 : 1,
      minionPool: pool.map((id) => ({ id, type: typeOf(id), rarity: rarityOf(id) })),
      ...(dungeon ? { arithmeticVenue: dungeon.theme === 'calculation' ? 'calculation' : 'dungeon' } : {}),
      prey: { history: save.missedFacts, limit: (dungeon ? 3 : 2) + Number(equipmentEffects(equipment).preyBoost ?? false) },
      // ダンジョンは はらすたびに 1かい おりて つよく なる。ぼうけんマップは マスの つよさ
      tier: dungeon ? DUNGEON_TIERS : tier,
      ...(mixed ? { mix: mixSources } : {}),
      ...(dungeonDef ? { gaugeGain: dungeonDef.gaugeGain, gaugeStart: dungeonDef.gaugeStart } : {}),
      ...(dungeon ? { multiFloorFrom: DUNGEON_MULTI_FLOOR } : {}),
      ...(powerUp ? { gaugeStart: SPECIAL_GAUGE_MAX } : {}),
    };
    // かべは リベンジ（負けた 回数ぶん モヤが うすい）と「かべの スリル」を のせる。出題は かわらない
    const outlook = wallTile !== null ? wallOutlook(save, wallTile, dan) : null;
    const rawWallPlan =
      wallTile !== null
        ? buildWall(Math.random, { dan, tile: wallTile, difficulty: save.difficulty, losses: outlook?.losses, thrill: save.wallThrill })
        : null;
    const plan = rawWallPlan
      ? { ...rawWallPlan, nushiCheer: outlook?.cheer, ...(powerUp ? { gaugeStart: SPECIAL_GAUGE_MAX } : {}) }
      : temple ? buildTemple(mastery, Math.random, opts) : buildAdventure(mastery, Math.random, opts);
    if (dungeon && templeUnlocked(save)) plan.deepQuestions = deepDungeonQuestions(save.advanced, remainderUnlocked(save), Math.random);
    const stats = teamStats(allies, save.partnerStage, undefined, PARTNERS[save.partner ?? 'fire'].type, unitOf(planScaleDan(plan.questions, dan, mixed)), equipment, save.plus);
    const scaledPlan = plan.wall ? plan : { ...plan, enemies: plan.enemies.map((enemy) => scaleEnemyForIsland(enemy, dan)) };
    const readyPlan = revenge ? withAdventureRevenge(scaledPlan) : scaledPlan;
    return { enemyIds: ids, team: stats, initial: createBattle(mode, devAttack(readyPlan), stats, partnerClears) };
  });
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  // ぬしを なかまに して ぬしに いどむ時は、モヤが つくった かげ（いろちがい）が あいて
  const shadowBoss = isNushi && allies.includes(bossId);
  const nushi = initial.wall?.nushi === true;
  const thrill = initial.wall?.thrill === true;
  const unit = team.unit ?? 5;
  const power = teamPower(team);

  const battleRef = useRef<BattleState>(initial);
  const phaseRef = useRef<Phase>('enter');
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const animStartRef = useRef(0);
  const shownAtRef = useRef(0);
  const timingVisible=useRef(false);
  useEffect(()=>{
    const pauseTiming=()=>{if(document.hidden)timingVisible.current=false};
    document.addEventListener('visibilitychange',pauseTiming);
    return ()=>document.removeEventListener('visibilitychange',pauseTiming);
  },[]);
  const inputUnlockedAfterRef = useRef(0);
  const startedAtRef = useRef(performance.now());
  const finishedRef = useRef(false);
  const rageRef = useRef(0);
  const timers = useRef<number[]>([]);
  const hpProxies = useRef<{ v: number }[]>(activeField(initial).map((e) => ({ v: e.hp })));
  const teamProxy = useRef({ v: initial.partyHp });

  const shakeRef = useRef<HTMLDivElement>(null);
  const partnerRef = useRef<HTMLDivElement>(null);
  const enemyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wordRef = useRef<HTMLDivElement>(null);
  const dmgRef = useRef<HTMLDivElement>(null);
  const dodgeRef = useRef<HTMLDivElement>(null);
  const missRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const allyRefs = useRef<(HTMLButtonElement | HTMLLabelElement | null)[]>([]);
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
  const popKey = useRef(0);

  const [phase, setPhaseState] = useState<Phase>('enter');
  const [enemyIdx, setEnemyIdx] = useState(0);
  const [field, setField] = useState<EnemyState[]>(() => activeField(initial));
  const [targetIdx, setTargetIdx] = useState(0);
  const [displayHps, setDisplayHps] = useState<number[]>(() => activeField(initial).map((e) => e.hp));
  /** ゲージの むらさきの帯（こうげきの しゅんかんに へり、白・なかま色の帯が あとから ちぢむ） */
  const [hpFills, setHpFills] = useState<number[]>(() => activeField(initial).map((e) => e.hp));
  const [teamHp, setTeamHp] = useState(initial.partyHp);
  const [teamHit, setTeamHit] = useState(0);
  const [loss, setLoss] = useState(0);
  const [slotOrbs, setSlotOrbs] = useState<number[]>(() => activeField(initial).map((_, i) => enemyOrbsLit(initial, i)));
  const [attackingSlot, setAttackingSlot] = useState<number | null>(null);
  const [gauge, setGauge] = useState(initial.gauge);
  const [armed, setArmed] = useState(false);
  const [partnerSkill, setPartnerSkill] = useState<PartnerSkillId | null>(null);
  const [partnerGauge, setPartnerGauge] = useState(initial.partnerGauge);
  const [allySkills, setAllySkills] = useState<AllySkillState[]>(() => initial.allySkills ?? []);
  const [barrier, setBarrier] = useState(initial.barrier ?? 0);
  const [barrierHalf, setBarrierHalf] = useState(initial.barrierHalf ?? 0);
  const [healPop, setHealPop] = useState<{ key: number; amount: number } | null>(null);
  const [barrierPop, setBarrierPop] = useState<{ key: number; text: string } | null>(null);
  const [aoePop, setAoePop] = useState<{ key: number; hits: { index: number; damage: number; bonus: number }[] } | null>(null);
  const [cutin, setCutin] = useState<'special' | 'finish' | 'skill' | 'quick' | 'burst'>('special');
  const [mythCutin, setMythCutin] = useState<{ id: string; name: string; key: number } | null>(null);
  const [cutinAllyId, setCutinAllyId] = useState<string | null>(null);
  const [dizzy, setDizzy] = useState(false);
  const [q, setQ] = useState<Question>(() => currentQuestion(initial));
  const [qKey, setQKey] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [labels, setLabels] = useState(false);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [pop, setPop] = useState({ word: '', division: false, moyaBreak: false, quick: false, prey: false, damage: 0, pursuit: [] as number[], matchups: [] as Matchup[], partnerPursuit: 0, hits: 0 });
  /** バッグの中（この ぼうけんで なかまに なった数） */
  const [bag, setBag] = useState(0);
  /** てきの こうげきを はじいた時の ことば（🛡スキル: バリア！ / 🛡ロール: カキン！ / 3すくみ: ガード！） */
  const [guardWord, setGuardWord] = useState<'カキン！' | 'ガード！' | 'バリア！' | 'はんげん！' | 'おうえんバリア！'>('カキン！');
  const [combo, setCombo] = useState(0);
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
  const [missStreak, setMissStreak] = useState(0);
  const [counterSlot, setCounterSlot] = useState<number | null>(null);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const syncField = (state: BattleState, syncBarrier = true) => {
    const f = activeField(state);
    setField(f);
    setTargetIdx(targetEnemyIndex(state));
    setDisplayHps(f.map((e) => e.hp));
    setHpFills(f.map((e) => e.hp));
    hpProxies.current = f.map((e) => ({ v: e.hp }));
    setSlotOrbs(f.map((_, i) => enemyOrbsLit(state, i)));
    setAttackingSlot(null);
    setAllySkills(state.allySkills ?? []);
    if (syncBarrier) {
      setBarrier(state.barrier ?? 0);
      setBarrierHalf(state.barrierHalf ?? 0);
    }
  };

  const multi = field.length > 1;
  const activeTarget = Math.max(0, Math.min(field.length - 1, targetIdx));
  const targeted = field[activeTarget] ?? field[0];
  const targetedId = targeted.id ?? enemyIds[enemyIdx];
  const targetedMon = MONS[targetedId] ?? MONS[enemyIds[enemyIdx]];
  const leaderName = shadowBoss ? `モヤ${MONS[field[0]?.id ?? enemyIds[enemyIdx]].name}` : MONS[field[0]?.id ?? enemyIds[enemyIdx]].name;
  const enemyName = shadowBoss && activeTarget === 0 ? `モヤ${targetedMon.name}` : targetedMon.name;
  // ばしょの ふだ: ダンジョンは「ちか ○かい」、おおモヤの マスは「おおモヤ」、つよいモヤマスは「つよいモヤ」
  const venueTag = temple ? 'てっぺんしんでん' : wallTile !== null ? (isNushi ? null : wallName(wallTile)) : dungeon ? `ちか ${dungeonFloor(enemyIdx)}かい` : strongMoya ? 'つよいモヤ' : tier.big ? 'おおモヤ' : null;
  // 向き（よこ・たて）ごとの配置。よこむき単体は これまでの固定値そのまま
  const L = battleLayout(stage, isNushi, q.choices.length, field.length);
  const slotOf = (idx: number) => L.enemySlots[Math.min(idx, L.enemySlots.length - 1)];
  const slotCenter = (idx: number): [number, number] => {
    const s = slotOf(idx);
    return [s.box.left + s.size / 2, s.box.top + s.size / 2];
  };
  const activeSlot = slotOf(activeTarget);
  const enemySize = activeSlot.size;
  const enemyBox = activeSlot.box;
  const enemyCenter = slotCenter(activeTarget);
  const partnerCenter: [number, number] = [L.partnerBox.left + L.partnerSize / 2, L.partnerBox.top + L.partnerSize / 2];
  const maxHp = Math.max(1, targeted.maxHp);
  const hp = displayHps[activeTarget] ?? targeted.hp;
  const hpFill = hpFills[activeTarget] ?? targeted.hp;
  const everyOf = (idx: number) => Math.max(1, field[idx]?.attackEvery ?? initial.attackEvery);
  const activeEvery = everyOf(activeTarget);
  const orbs = slotOrbs[activeTarget] ?? 0;
  const orbFire = attackingSlot === activeTarget;
  // ぬしは 1しゅう 9問ずつ かぞえる
  const total = nushi ? FIRST_LAP : totalQuestions(initial);
  const lap = nushi ? Math.min(1, Math.floor(answered.length / FIRST_LAP)) : 0;
  const lapAnswered = nushi ? answered.slice(lap * FIRST_LAP) : answered;
  const attackEvery = initial.attackEvery;
  const lastQuestion = nushi ? dizzy && answered.length === FIRST_LAP - 1 : answered.length === total - 1;

  // いまの てきに たいする あいしょう（◎ とくい / △ にがて）
  const affinity = teamMatchup(team.partnerType, team.allyTypes ?? [], targeted.type ?? typeOf(targetedId));
  const bagCenter: [number, number] = [L.bag.left + L.bag.width / 2, L.bag.top + L.bag.height / 2];

  const allyEls = () => allies.map((_, i) => allyRefs.current[i]).filter((el): el is HTMLButtonElement | HTMLLabelElement => !!el);
  const allyCenter = (slot: number): [number, number] => [L.allyBoxes[slot].left + L.allySize / 2, L.allyBoxes[slot].top + L.allySize / 2];
  const rushTo = (idx: number) => {
    if (!multi) return { x: L.rushX, y: L.rushY };
    const s = slotOf(idx);
    const [, tcy] = slotCenter(idx);
    return {
      x: Math.max(40, s.box.left - 14 - (L.partnerBox.left + L.partnerSize)),
      y: Math.round(tcy - partnerCenter[1]),
    };
  };
  /** なかまが てきに とびかかる きょり。 */
  const allyRush = (slot: number, target = activeTarget) => {
    const s = slotOf(target);
    return {
      x: s.box.left + s.size * 0.22 - (L.allyBoxes[slot].left + L.allySize),
      y: s.box.top + s.size * (0.5 + 0.22 * slot) - (L.allyBoxes[slot].top + L.allySize / 2),
    };
  };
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
  const isEncounter = (question: Question) => {
    if (question.bridge) return false;
    if (question.remainder !== undefined || isOmiyage(question)) {
      const previous = battleRef.current.results.length;
      return !advancedFact(save.advanced, question)?.seen &&
        !battleRef.current.questions.slice(0, previous).some((q) => q.a === question.a && q.b === question.b && q.op === question.op);
    }
    return question.op === 'div' ? divisionEncounter(save.divMasteryByDan, question)
      : needsAutoHint((question.a === dan ? mastery : masteryOf(save, question.a))[question.b], question.op);
  };

  const startQuestion = (state: BattleState, retryQuestion?: Question) => {
    let s = state;
    const question = retryQuestion ?? currentQuestion(s);
    if (!retryQuestion) {
      // であい: おぼえ度0の問題は、ブロック図を最初から見せる
      // （おさらいの 問題は その だんの おぼえ度で 見る）
      const auto = !isNushi && (!!question.guest || firstAdventure || isEncounter(question));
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
    timingVisible.current=!document.hidden;
    later(() => setReady(true), ANSWER_LOCK_MS);
    setPhase('ask');
  };

  /* ───── 敵の登場 ───── */
  const playEnter = (state: BattleState) => {
    syncField(state);
    const enterField = activeField(state);
    if (enterField[0]?.stars === 4) playHaptic('warning', reduced);
    const id = enterField[0]?.id ?? enemyIds[state.enemyIndex];
    const name = shadowBoss ? `モヤ${MONS[id].name}` : MONS[id].name;
    const extra = enterField.length - 1;
    const withMinions = extra > 0 ? `と おとも${extra > 1 ? `${extra}たい` : ''}` : '';
    setPhase('enter');
    const rarity = rarityOf(id);
    const kind = rarity >= 3 ? 'まぼろしの' : rarity === 2 ? 'レアな' : 'やせいの';
    // ダンジョン: はじめに テーマ、そのあとは「ちか ○かい」。おおモヤの マス: おおモヤに つつまれて 出てくる
    const where = dungeon ? (state.enemyIndex === 0 ? `${dungeonDef?.name ?? 'ダンジョン'}！ ` : `ちか ${dungeonFloor(state.enemyIndex)}かい！ `) : '';
    setBanner(
      revenge && state.enemyIndex === 0
        ? 'リベンジ！ モヤが 10% うすいよ！'
        : sos && state.enemyIndex === 0
        ? '⚡ おたすけ ボーナス！ モヤを はらそう！'
        : isNushi
        ? `${island.name}の ぬし ${name}${withMinions}！`
        : wallTile !== null
          ? `${wallName(wallTile)}の かべ！ ${name}${withMinions}！`
          : strongMoya && !dungeon
            ? `つよいモヤの ${name}が あらわれた！`
            : tier.big && !dungeon
              ? `おおモヤの ${name}が あらわれた！`
              : `${where}${kind} ${name}${withMinions}が あらわれた！`,
    );
    const enemiesEl = enterField.map((_, i) => enemyRefs.current[i]).filter((el): el is HTMLDivElement => !!el);
    const Bn = bannerRef.current;
    const enterDist = battleLayout(stage, isNushi, q.choices.length, enterField.length).enterX;
    const tl = gsap.timeline({ onComplete: () => startQuestion(state) });
    enemiesEl.forEach((el, i) => {
      tl.set(el, { x: enterDist, y: 0, opacity: 0, rotation: 0, scale: 1, scaleX: 1, scaleY: 1 }, 0).to(
        el,
        { x: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' },
        0.05 + i * 0.06,
      );
    });
    tl.fromTo(Bn, { opacity: 0, y: 18, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.1)
      .to(Bn, { opacity: 0, duration: 0.15 }, isBoss ? 1.4 : 0.95);
    run(tl);
  };

  /** モヤゲージが 2色で へる: 答えの ぶん（白い帯）→ なかまの ついげき（なかまの色の帯）。 */
  const drainGauge = (tl: gsap.core.Timeline, event: HitEvent, preField: readonly EnemyState[], primaryTarget: number, at: number, answerSpan: number) => {
    const hits =
      event.hits && event.hits.length > 0
        ? event.hits
        : [{ index: primaryTarget, hpBefore: event.hpBefore, hpAfterAnswer: event.hpAfterAnswer, hpAfter: event.hpAfter }];
    const primary = hits.find((h) => h.index === primaryTarget) ?? hits[0];
    const enemyMax = Math.max(1, preField[primary.index]?.maxHp ?? 1);
    const pct = (v: number) => `${(Math.max(0, v) / enemyMax) * 100}%`;
    const allyAt = at + answerSpan + 0.1;
    tl.call(
      () =>
        setHpFills((prev) => {
          const next = prev.slice();
          for (const h of hits) next[h.index] = h.hpAfter;
          return next;
        }),
      [],
      at,
    )
      .set(ghostAllyRef.current, { left: pct(primary.hpAfter), width: pct(primary.hpAfterAnswer - primary.hpAfter), opacity: 1 }, at)
      .set(ghostAnswerRef.current, { left: pct(primary.hpAfterAnswer), width: pct(primary.hpBefore - primary.hpAfterAnswer), opacity: 1 }, at)
      .to(ghostAnswerRef.current, { width: 0, duration: answerSpan, ease: 'power2.out' }, at + 0.06)
      .to(ghostAllyRef.current, { width: 0, duration: 0.26, ease: 'power2.out' }, allyAt);
    for (const h of hits) {
      const proxy = hpProxies.current[h.index];
      if (!proxy) continue;
      const idx = h.index;
      tl.to(
        proxy,
        {
          v: h.hpAfterAnswer,
          duration: answerSpan,
          ease: 'power2.out',
          onUpdate: () =>
            setDisplayHps((prev) => {
              const next = prev.slice();
              next[idx] = Math.round(proxy.v);
              return next;
            }),
        },
        at + 0.06,
      );
      if (h.hpAfter !== h.hpAfterAnswer) {
        tl.to(
          proxy,
          {
            v: h.hpAfter,
            duration: 0.26,
            ease: 'power2.out',
            onUpdate: () =>
              setDisplayHps((prev) => {
                const next = prev.slice();
                next[idx] = Math.round(proxy.v);
                return next;
              }),
          },
          allyAt,
        );
      }
    }
  };

  /** なかまの ついげき: 全員が とびかかり、小さな数字（+5 / +15）が 出る。時間は 足さない。 */
  const playPursuit = (tl: gsap.core.Timeline, event: HitEvent, at: number, hitTarget: number) => {
    const [ex, ey] = slotCenter(hitTarget);
    const eSize = slotOf(hitTarget).size;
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
      tl.call(() => fx()?.stars(ex + eSize * 0.1, ey + eSize * 0.2, 6, 0.7, [TYPE_COLOR[MONS[partnerId].type], '#ffffff']), [], at + 0.1)
        .fromTo(num, { opacity: 0, scale: 0.3, y: 10 }, { opacity: 1, scale: 1.15, y: -8, duration: 0.12, ease: 'back.out(2.5)' }, at + 0.1)
        .to(num, { scale: 1, y: -34, duration: 0.42, ease: 'power1.out' }, at + 0.22)
        .to(num, { opacity: 0, duration: 0.12 }, at + 0.55);
    }
    allies.forEach((id, i) => {
      const el = allyRefs.current[i];
      if (!el || event.pursuit[i] === undefined) return;
      const color = TYPE_COLOR[MONS[id].type];
      const legend = rarityOf(id) >= 3;
      const prism = mythParty && !reduced;
      const start = at + i * 0.05;
      const rush = allyRush(i, hitTarget);
      const num = pursuitRefs.current[i];
      tl.to(el, { x: rush.x, y: rush.y, scaleX: 1.12, scaleY: 0.9, duration: 0.13, ease: 'power2.in' }, start)
        .call(
          () => {
            const hx = ex - eSize * 0.18;
            const hy = ey + eSize * (0.22 * i - 0.05);
            fx()?.stars(hx, hy, prism ? 16 : legend ? 10 : 6, prism ? 1.1 : legend ? 0.9 : 0.7, prism || legend ? RAINBOW : [color, '#ffffff']);
            if (prism) fx()?.ring(hx, hy, '#e5bdff', 126);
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

  const attackOrbsSnapshot = (event: HitEvent, state: BattleState, preField: readonly EnemyState[]) =>
    preField.map((e, i) =>
      !event.attackPrevented && event.attacks?.some((a) => (a.attackerIndex ?? 0) === i)
        ? Math.max(1, e.attackEvery ?? attackEvery)
        : enemyOrbsLit(state, i),
    );

  /* ───── 正解: 無音の「気持ちいい」演出（1.2秒・タップでスキップ） ───── */
  const playHit = (event: HitEvent, state: BattleState, preField: readonly EnemyState[], hitTarget: number) => {
    if (event.special) {
      playSpecial(event, state, preField, hitTarget);
      return;
    }
    const hitsList = event.hits && event.hits.length > 0 ? event.hits : [{ index: hitTarget, skillBonus: 0, answerHits: 1, hpBefore: event.hpBefore, hpAfterAnswer: event.hpAfterAnswer, defeated: event.enemyDefeated }];
    if (event.aoe || hitsList.some((hit) => hit.skillBonus > 0)) {
      popKey.current += 1;
      setAoePop({
        key: popKey.current,
        hits: hitsList.filter((h) => h.index !== hitTarget || h.skillBonus > 0).map((h) => ({ index: h.index, damage: event.calculation === 'div' ? (h.hpBefore - h.hpAfterAnswer) : event.damage, bonus: h.skillBonus })),
      });
    } else {
      setAoePop(null);
    }
    setPop({ word: hitWord(event), damage: event.quotient ?? event.damage, division: event.calculation === 'div', moyaBreak: !!event.moyaBreak, quick: !!event.quick, prey: !!event.preyCleared, pursuit: event.pursuit, matchups: event.pursuitMatchups, partnerPursuit: event.partnerPursuit, hits: 0 });
    const P = partnerRef.current;
    const hitEls = (event.aoe ? hitsList.map((h) => h.index) : [hitTarget]).map((idx) => enemyRefs.current[idx]).filter((el): el is HTMLDivElement => !!el);
    const S = shakeRef.current;
    const W = wordRef.current;
    const Dm = dmgRef.current;
    const [ex, ey] = slotCenter(hitTarget);
    const rush = rushTo(hitTarget);
    const power = event.enemyDefeated ? 1.5 : event.fever || event.combo >= 5 ? 1.25 : event.combo >= 3 ? 1.1 : 1;
    const starCount = event.enemyDefeated ? 20 : event.combo >= 3 ? 16 : 12;
    const wordScale = Math.min(power, L.wordScaleMax);
    const orbsAtImpact = attackOrbsSnapshot(event, state, preField);

    const tl = gsap.timeline({ onComplete: () => afterHit(event, state) });
    if (event.pursuit.length > 0 || event.partnerPursuit > 0) {
      // いっぱつ せいかい: なかま全員が ついげき（あいぼうの すぐ あとに 着弾）
      playPursuit(tl, event, RELEASE_AT + 0.1, hitTarget);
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
    tl.to(P, { x: rush.x, y: rush.y, scaleX: 1.1, scaleY: 0.92, duration: IMPACT_AT, ease: 'power2.in' }, 0);
    // インパクト → ヒットストップ 80ms（全員ぴたっと止まる）
    tl.call(
      () => {
        setRevealed(true);
        if (!reduced) hitEls.forEach((el) => el.classList.add('hit-flash'));
      },
      [],
      IMPACT_AT,
    );
    hitEls.forEach((el) => tl.set(el, { scaleX: 0.86, scaleY: 1.1 }, IMPACT_AT));
    if (!reduced) tl.set(S, { scale: 1.03 }, IMPACT_AT);
    // 解放: のけぞり・画面シェイク・擬音・粒子・ダメージ数字
    tl.call(
      () => {
        hitEls.forEach((el) => el.classList.remove('hit-flash'));
        if (event.aoe) {
          hitsList.forEach((h) => {
            const [sx, sy] = slotCenter(h.index);
            fx()?.ring(sx, sy, '#ff8f4b', 120 * power);
            fx()?.stars(sx, sy, Math.max(8, starCount - 2), power, ['#ffe066', '#ff8f4b', '#ffffff']);
          });
        } else {
          fx()?.ring(ex, ey, event.fever ? '#ffe066' : '#ffffff', 130 * power);
          fx()?.stars(ex, ey, starCount, power);
        }
        event.skillJustReady?.forEach((slot) => {
          const [ax, ay] = allyCenter(slot);
          fx()?.ring(ax, ay, '#ffe066', 96);
          fx()?.stars(ax, ay, 8, 0.7, ['#ffe066', '#ffffff', '#ff9ae0']);
        });
        if (!event.enemyDefeated && event.defeatedIndices) {
          event.defeatedIndices.forEach((idx) => {
            if (idx === hitTarget && !event.aoe) return;
            const [dx, dy] = slotCenter(idx);
            fx()?.ring(dx, dy, '#ffe066', 130);
          });
        }
        setCombo(event.combo);
        setGauge(event.gauge);
        setAllySkills(state.allySkills ?? []);
      },
      [],
      RELEASE_AT,
    );
    tl.set(S, { scale: 1 }, RELEASE_AT);
    hitEls.forEach((el) => {
      tl.to(el, { x: L.knockX * power, rotation: 9, scaleX: 1, scaleY: 1, duration: 0.1, ease: 'power3.out' }, RELEASE_AT).to(
        el,
        { x: 0, rotation: 0, duration: 0.38, ease: 'elastic.out(1, 0.45)' },
        RELEASE_AT + 0.1,
      );
    });
    tl.to(P, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.26, ease: 'back.out(2)' }, RELEASE_AT);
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
    drainGauge(tl, event, preField, hitTarget, RELEASE_AT, 0.3);
    // よこくの たま: 次が こうげきなら ぜんぶ つく
    tl.call(() => setSlotOrbs(orbsAtImpact), [], 0.6);
    tl.to({}, { duration: 0.01 }, HIT_SECONDS - 0.01);
    run(tl);
  };

  /* ───── ひっさつわざ・パワーチャージ: カットイン → 答えの連続ヒット「45！45！45！」→ フィニッシュ（2.0秒・タップでスキップ） ───── */
  const playSpecial = (event: HitEvent, state: BattleState, preField: readonly EnemyState[], hitTarget: number) => {
    const special = event.special!;
    const hits = Math.min(special.hits, MAX_MULTI);
    const spAllySlot =
      special.kind === 'skill' ? event.skillsFired?.find((slot) => skillOf(allies[slot] ?? '')?.kind === 'sp') : undefined;
    setCutin(event.partnerSkill === 'quick' || event.partnerSkill === 'burst' ? event.partnerSkill : special.kind);
    setCutinAllyId(!event.partnerSkill && spAllySlot !== undefined ? allies[spAllySlot] : null);
    const hitsList = event.hits && event.hits.length > 0 ? event.hits : [{ index: hitTarget, skillBonus: 0, answerHits: hits, hpBefore: event.hpBefore, hpAfterAnswer: event.hpAfterAnswer, defeated: event.enemyDefeated }];
    if (event.aoe || hitsList.some((hit) => hit.skillBonus > 0)) {
      popKey.current += 1;
      setAoePop({
        key: popKey.current,
        hits: hitsList.filter((h) => h.index !== hitTarget || h.skillBonus > 0).map((h) => ({ index: h.index, damage: event.calculation === 'div' ? (h.hpBefore - h.hpAfterAnswer) : event.damage * h.answerHits, bonus: h.skillBonus })),
      });
    } else {
      setAoePop(null);
    }
    setPop({ word: hitWord(event, 'ドッカーン！'), damage: event.quotient ?? event.damage, division: event.calculation === 'div', moyaBreak: !!event.moyaBreak, quick: !!event.quick, prey: !!event.preyCleared, pursuit: event.pursuit, matchups: event.pursuitMatchups, partnerPursuit: event.partnerPursuit, hits });
    setArmed(false);
    if (special.kind === 'special') setGauge(0); // つかった ゲージは すぐ からに
    const P = partnerRef.current;
    const hitEls = (event.aoe ? hitsList.map((h) => h.index) : [hitTarget]).map((idx) => enemyRefs.current[idx]).filter((el): el is HTMLDivElement => !!el);
    const S = shakeRef.current;
    const W = wordRef.current;
    const C = cutinRef.current;
    const D = dimRef.current;
    const [ex, ey] = slotCenter(hitTarget);
    const hitSize = slotOf(hitTarget).size;
    const rush = rushTo(hitTarget);
    const first = 0.64;
    const step = Math.min(0.2, 0.95 / hits);
    const lastHit = first + (hits - 1) * step;
    const wordScale = Math.min(1.5, L.wordScaleMax);
    const orbsAtImpact = attackOrbsSnapshot(event, state, preField);
    const soundKind = event.partnerSkill ?? (special.kind === 'finish' ? 'burst' : special.kind === 'special' ? 'sweep' : null);
    const stopCharge = soundKind ? sound.special(soundKind) : undefined;

    const tl = gsap.timeline({ onComplete: () => afterHit(event, state) });
    // カットイン（あいぼう・または なかまが よこから すべりこむ）
    tl.fromTo(D, { opacity: 0 }, { opacity: reduced ? 0.25 : 0.5, duration: 0.12 }, 0)
      .fromTo(C, { x: -stage.w, opacity: 1 }, { x: 0, duration: 0.18, ease: 'back.out(1.2)' }, 0)
      .to(C, { x: stage.w, duration: 0.14, ease: 'power2.in' }, 0.44)
      .set(C, { opacity: 0 }, 0.58)
      .to(D, { opacity: 0, duration: 0.2 }, 0.44);
    // あいぼうが とびこみ、答えの数が れんぞくで 当たる
    tl.to(P, { x: rush.x, y: rush.y, scaleX: 1.1, scaleY: 0.92, duration: 0.12, ease: 'power2.in' }, first - 0.12);
    for (let h = 0; h < hits; h++) {
      const t = first + h * step;
      const num = multiRefs.current[h];
      const side = h % 2 === 0 ? 1 : -1;
      tl.call(
        () => {
          if (h === 0) {
            setRevealed(true);
            if (soundKind) {
              stopCharge?.();
              sound.specialImpact(soundKind);
            }
          }
          // Fast-forwarding the animation fires all its callbacks together.
          // Keep just the first hit audible when the player skips.
          if (h === 0 || tl.progress() < 1) sound.hit(h);
          const [sx, sy] = MULTI_SPOTS[h % MULTI_SPOTS.length];
          fx()?.stars(ex + sx * hitSize, ey + sy * hitSize, 8, 0.9, h % 2 === 0 && !mythParty ? ['#ffe066', '#ffffff'] : RAINBOW);
          if (h % 2 === 0) fx()?.ring(ex, ey, RAINBOW[h % RAINBOW.length], 110);
        },
        [],
        t,
      );
      hitEls.forEach((el) => {
        tl.to(el, { x: L.knockX * 0.7, rotation: 6 * side, scaleX: 0.94, scaleY: 1.05, duration: 0.04, ease: 'power3.out' }, t).to(
          el,
          { x: 0, rotation: 0, scaleX: 1, scaleY: 1, duration: Math.max(0.04, step - 0.05), ease: 'power2.out' },
          t + 0.04,
        );
      });
      tl.to(P, { x: rush.x - 14 * side, duration: step / 2, ease: 'power1.inOut' }, t)
        .fromTo(num, { opacity: 0, scale: 0.3, rotation: -10 * side }, { opacity: 1, scale: 1.2, rotation: 4 * side, duration: 0.09, ease: 'back.out(2.5)' }, t)
        .to(num, { scale: 1, y: -16, duration: 0.3, ease: 'power1.out' }, t + 0.09)
        .to(num, { opacity: 0, duration: 0.14 }, Math.min(SPECIAL_SECONDS - 0.2, t + 0.5));
      if (!reduced) tl.to(S, { x: 7 * side, y: -4 * side, duration: 0.03, ease: 'none' }, t).to(S, { x: 0, y: 0, duration: 0.05, ease: 'none' }, t + 0.03);
    }
    // みんなで フィニッシュ: なかまも 1体ずつ とびこむ / ひっさつ: いっぱつ せいかいなら ついげき
    if (event.pursuit.length > 0 || event.partnerPursuit > 0) playPursuit(tl, event, lastHit + 0.08, hitTarget);
    else if (special.kind === 'finish') {
      allyEls().forEach((el, i) => {
        tl.to(el, { y: -L.allySize * 0.3, duration: 0.11, ease: 'power2.out', yoyo: true, repeat: 3 }, first + i * 0.06);
      });
    }
    drainGauge(tl, event, preField, hitTarget, first, Math.max(0.2, lastHit - first + 0.16));
    // フィニッシュの 一撃
    const end = Math.min(SPECIAL_SECONDS - 0.42, lastHit + 0.16);
    tl.call(
      () => {
        if (mythParty && !reduced) {
          RAINBOW.forEach((color, index) => fx()?.ring(ex, ey, color, 130 + index * 21));
          fx()?.stars(ex, ey, 34, 1.4, RAINBOW);
        } else {
          fx()?.ring(ex, ey, '#ffe066', 220);
          fx()?.stars(ex, ey, 22, 1.4);
        }
        event.skillJustReady?.forEach((slot) => {
          const [ax, ay] = allyCenter(slot);
          fx()?.ring(ax, ay, '#ffe066', 96);
          fx()?.stars(ax, ay, 8, 0.7, ['#ffe066', '#ffffff', '#ff9ae0']);
        });
        setCombo(event.combo);
        setGauge(event.gauge);
        setAllySkills(state.allySkills ?? []);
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
    tl.call(() => setSlotOrbs(orbsAtImpact), [], end);
    tl.to({}, { duration: 0.01 }, SPECIAL_SECONDS - 0.01);
    run(tl);
  };

  const afterHit = (event: HitEvent, state: BattleState) => {
    setAoePop(null);
    setAnswered(state.results);
    setGauge(event.gauge);
    setCombo(event.combo);
    if (event.enemyDefeated) {
      syncField(state);
      setSlotOrbs(activeField(state).map(() => 0));
      playDefeat(event, state);
      return;
    }
    if (event.lost) {
      syncField(state);
      // さいごの 問題を おえて モヤが のこった
      playRetreat(state);
      return;
    }
    if (event.dizzied) {
      syncField(state);
      playDizzy(event, state);
      return;
    }
    const atkList = event.attacks && event.attacks.length > 0 ? event.attacks : event.attack ? [event.attack] : [];
    if (atkList.length > 0) {
      syncField(state, false);
      playAttackSeq(atkList, 0, event, state);
      return;
    }
    syncField(state);
    resume(event, state);
  };

  /** 演出が ぜんぶ おわって、次の問題へ。 */
  const resume = (event: HitEvent, state: BattleState) => {
    syncField(state);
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
    sound.bossRage();
    setBanner('😡 ぬしが ほんきを だした！');
    const E = enemyRefs.current[0];
    const Bn = bannerRef.current;
    const [ex, ey] = slotCenter(0);
    const tl = gsap.timeline({ onComplete: () => startQuestion(state) });
    tl.call(() => fx()?.ring(ex, ey, '#ff5d5d', 200), [], 0.05)
      .fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.02)
      .to(E, { scaleX: 1.12, scaleY: 1.12, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.05)
      .to(Bn, { opacity: 0, duration: 0.15 }, RAGE_SECONDS - 0.16)
      .to({}, { duration: 0.01 }, RAGE_SECONDS - 0.01);
    if (!reduced) tl.to(shakeRef.current, { keyframes: { x: [0, -8, 7, -5, 3, 0], easeEach: 'none' }, duration: 0.3, ease: 'none' }, 0.1);
    run(tl);
  };

  /* ───── てきの こうげき「モヤモヤだま」（1体ずつ 順番に 0.9秒・タップでスキップ） ───── */
  const playAttackSeq = (attacks: readonly AttackEvent[], idx: number, event: HitEvent, state: BattleState) => {
    const attack = attacks[idx];
    const hasMore = idx + 1 < attacks.length;
    const atkSlot = attack.attackerIndex ?? 0;
    const atkEvery = everyOf(atkSlot);
    const nextOrbsAfter = enemyOrbsLit(state, atkSlot);
    setPhase('anim');
    setSlotOrbs((prev) => prev.map((v, i) => (i === atkSlot ? atkEvery : v)));
    setAttackingSlot(atkSlot);
    setLoss(attack.damage);
    if (atkSlot === 0) setCharge(attack.charge);
    const P = partnerRef.current;
    const E = enemyRefs.current[atkSlot];
    const B = ballRef.current;
    const Sh = shieldRef.current;
    const K = kakinRef.current;
    const Ls = lossRef.current;
    const [ex, ey] = slotCenter(atkSlot);
    const [px, py] = partnerCenter;
    // 🛡スキル「てっぺきバリア！」を 優先。つぎに 3すくみ「ガード！」・🛡ロール「カキン！」
    const barrierFull = !!attack.barrierBlocked;
    const barrierHalfUsed = !!attack.barrierHalved;
    const barrierUsed = barrierFull || barrierHalfUsed || attack.cheerBarrierUsed;
    const roleGuard = !barrierUsed && attack.blocked > 0 ? roleOwners(allies, 'def', undefined, unit, save.plus)[0] : undefined;
    const guardSlot = barrierUsed ? -1 : attack.guard ? (attack.guardSlot ?? -1) : roleGuard ? allies.indexOf(roleGuard) : -1;
    const guardEl = guardSlot >= 0 ? allyRefs.current[guardSlot] : null;
    const shielded = barrierUsed || attack.guard || !!guardEl;
    setGuardWord(attack.cheerBarrierUsed ? 'おうえんバリア！' : barrierFull ? 'バリア！' : barrierHalfUsed ? 'はんげん！' : attack.guard ? 'ガード！' : 'カキン！');
    // たまが 当たる場所: 盾が あれば あいぼうの 手前
    const hitX = px + L.partnerSize * (shielded ? 0.52 : 0.18);
    const hitY = py + (shielded ? L.partnerSize * 0.08 : 0);
    const impact = 0.5;

    const tl = gsap.timeline({
      onComplete: () => {
        setTeamHp(attack.hpAfter);
        teamProxy.current.v = attack.hpAfter;
        setSlotOrbs((prev) => prev.map((v, i) => (i === atkSlot ? nextOrbsAfter : v)));
        setAttackingSlot(null);
        if (atkSlot === 0) setCharge(0);
        sound.counter(shielded);
        if (barrierFull) setBarrier((n) => Math.max(0, n - 1));
        else if (barrierHalfUsed) setBarrierHalf((n) => Math.max(0, n - 1));
        const cont = () => {
          if (hasMore) playAttackSeq(attacks, idx + 1, event, state);
          else resume(event, state);
        };
        if (attack.retreat) playRetreat(state);
        else if (attack.down) playRevive(attack, cont, state);
        else cont();
      },
    });
    // てきが ためて、モヤモヤだまを うつ
    tl.to(E, { scaleX: 1.08, scaleY: 0.94, duration: 0.12, ease: 'power2.out' }, 0)
      .to(E, { scaleX: 1, scaleY: 1, x: -L.knockX * 0.5, duration: 0.08, ease: 'power2.in' }, 0.14)
      .to(E, { x: 0, duration: 0.2, ease: 'power2.out' }, 0.22)
      .set(B, { x: ex - px, y: ey - py, opacity: 1, scale: 0.4 }, 0.16)
      .to(B, { x: hitX - px, y: hitY - py, scale: 1, duration: impact - 0.18, ease: 'power1.in' }, 0.18);
    if (shielded) {
      // 「バリア！／カキン！／ガード！」
      if (guardEl) {
        const [ax, ay] = allyCenter(guardSlot);
        tl.to(guardEl, { x: hitX - L.allySize * 0.5 - ax, y: hitY - ay, duration: 0.2, ease: 'power2.out' }, 0.2).to(
          guardEl,
          { x: 0, y: 0, duration: 0.2, ease: 'back.out(1.6)' },
          ATTACK_SECONDS - 0.22,
        );
      }
      const shieldColor = barrierUsed ? '#56e3ff' : '#9be7ff';
      tl.set(Sh, { opacity: 1, scale: 0.4 }, 0.34)
        .to(Sh, { scale: barrierFull ? 1.3 : 1.15, duration: 0.12, ease: 'back.out(3)' }, 0.34)
        .call(
          () => {
            fx()?.ring(hitX, hitY, shieldColor, barrierFull ? 150 : 120);
            fx()?.stars(hitX, hitY, barrierFull ? 14 : 10, 0.85, [shieldColor, '#ffffff', '#ffe066']);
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
    // あいぼうが のけぞる（完全バリアは 0・盾ありは すこしだけ）
    const recoil = barrierFull ? 0 : shielded ? 0.35 : 1;
    if (recoil > 0) {
      tl.to(P, { x: -18 * recoil, rotation: -9 * recoil, duration: 0.08, ease: 'power3.out' }, impact).to(P, { x: 0, rotation: 0, duration: 0.26, ease: 'elastic.out(1, 0.5)' }, impact + 0.08);
    }
    // げんきが へる（0の時は 数字を 出さない）
    if (attack.damage > 0) {
      tl.call(() => {
        setTeamHit((n) => n + 1);
        playHaptic('enemy', reduced);
      }, [], impact)
        .to(teamProxy.current, { v: attack.hpAfter, duration: 0.3, ease: 'power2.out', onUpdate: () => setTeamHp(Math.round(teamProxy.current.v)) }, impact)
        .fromTo(Ls, { opacity: 0, y: 6, scale: 0.6 }, { opacity: 1, y: -10, scale: 1, duration: 0.14, ease: 'back.out(2)' }, impact)
        .to(Ls, { opacity: 0, y: -22, duration: 0.14 }, ATTACK_SECONDS - 0.14);
    }
    tl.to({}, { duration: 0.01 }, ATTACK_SECONDS - 0.01);
    run(tl);
  };

  /* ───── げんきが 0:「みんなの げんきを わけた！」で はんぶん ふっかつ ───── */
  const playRevive = (attack: AttackEvent, onDone: () => void, state: BattleState) => {
    setBanner(attack.featherRevived ? 'ふっかつの はねで げんき まんたん！' : 'みんなの げんきを わけた！');
    setRegen(attack.regen);
    const P = partnerRef.current;
    const Bn = bannerRef.current;
    const Rg = regenRef.current;
    const [px, py] = partnerCenter;
    const regenProxy = hpProxies.current[0];
    const tl = gsap.timeline({
      onComplete: () => {
        setTeamHp(attack.hpRevived);
        teamProxy.current.v = attack.hpRevived;
        if (attack.regen > 0) {
          const f = activeField(state);
          setDisplayHps(f.map((e) => e.hp));
          setHpFills(f.map((e) => e.hp));
          hpProxies.current = f.map((e) => ({ v: e.hp }));
        }
        onDone();
      },
    });
    // おおモヤの かべ: そのあいだに てきの モヤが すこし もどる
    if (attack.regen > 0 && regenProxy) {
      tl.call(
        () =>
          setHpFills((prev) => {
            const next = prev.slice();
            next[0] = attack.enemyHpAfter;
            return next;
          }),
        [],
        0.5,
      )
        .to(
          regenProxy,
          {
            v: attack.enemyHpAfter,
            duration: 0.4,
            ease: 'power1.out',
            onUpdate: () =>
              setDisplayHps((prev) => {
                const next = prev.slice();
                next[0] = Math.round(regenProxy.v);
                return next;
              }),
          },
          0.5,
        )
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
    setSlotOrbs(activeField(state).map(() => 0));
    setAttackingSlot(null);
    setCharge(0);
    setBanner(`${leaderName}は ふらふらだ！`);
    const Bn = bannerRef.current;
    const [ex, ey] = slotCenter(0);
    const tl = gsap.timeline({ onComplete: () => resume(event, state) });
    tl.call(() => fx()?.stars(ex, ey - slotOf(0).size * 0.3, 14, 0.9, ['#ffe066', '#ffffff']), [], 0)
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
          ? `${leaderName}の モヤが はれた！`
          : `${wallTile !== null ? wallName(wallTile) : 'おおモヤ'}を はらした！`
        : event.drop
          ? `${leaderName}が なかまに なった！`
          : event.attackPrevented
            ? 'こうげきの まえに モヤが はれた！'
            : 'モヤが はれた！',
    );
    const enemiesEl = field.map((_, i) => enemyRefs.current[i]).filter((el): el is HTMLDivElement => !!el);
    const Bn = bannerRef.current;
    const [ex, ey] = slotCenter(0);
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
    ).fromTo(Bn, { opacity: 0, scale: 0.6, y: 0 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.05);
    enemiesEl.forEach((el, i) => {
      tl.to(el, { y: -46, duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.12 + i * 0.04);
    });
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
      const flySlot = Math.max(0, event.hits?.findIndex((h) => h.drop === event.drop) ?? 0);
      const flyIndex = event.hits?.[flySlot]?.index ?? 0;
      const [fx0, fy0] = slotCenter(flyIndex);
      enemiesEl.forEach((el, i) => {
        if (i === flyIndex) {
          tl.to(el, { x: bx - fx0, y: by - fy0, scale: 0.14, rotation: -24, duration: BAG_FLY_SECONDS, ease: 'power2.in' }, BAG_FLY_AT).set(
            el,
            { opacity: 0 },
            BAG_FLY_AT + BAG_FLY_SECONDS,
          );
        } else {
          tl.to(el, { x: L.leaveX, opacity: 0, duration: 0.36, ease: 'power2.in' }, 0.84);
        }
      });
      tl.call(
        () => {
          setBag(state.drops.length);
          fx()?.ring(bx, by, '#ffe066', 70);
          fx()?.stars(bx, by, 8, 0.6, ['#ffe066', '#ffffff', '#ff8fb4']);
        },
        [],
        BAG_FLY_AT + BAG_FLY_SECONDS,
      ).fromTo(bagRef.current, { scale: 1 }, { scale: 1.3, duration: 0.07, ease: 'power2.out', yoyo: true, repeat: 1 }, BAG_FLY_AT + BAG_FLY_SECONDS);
    } else {
      enemiesEl.forEach((el) => tl.to(el, { x: L.leaveX, opacity: 0, duration: 0.36, ease: 'power2.in' }, 0.84));
    }
    tl.to(Bn, { opacity: 0, duration: 0.15 }, end - 0.15).to({}, { duration: 0.01 }, end - 0.01);
    run(tl);
  };

  const nextEnemy = (state: BattleState) => {
    setEnemyIdx(state.enemyIndex);
    syncField(state);
    setHappy(false);
    setRevealed(false);
    // 新しいウェーブの敵スロットが DOM にそろってから 登場アニメを はじめる
    later(() => playEnter(state), 20);
  };

  /* ───── てったい: かべでは のこりの モヤも 見せる ───── */
  const playRetreat = (state: BattleState) => {
    setPhase('leave');
    setHintOpen(false);
    setRetreating(true);
    setSlotOrbs(activeField(state).map(() => 0));
    setAttackingSlot(null);
    setCharge(0);
    const left = waveRemainingHp(state).remaining;
    const stars = activeField(state)[0]?.stars ?? 1;
    setBanner(state.questionLimitReached ? `ぬしが モヤの おくへ かくれた！ おしい！ のこりHP ${left}！` : stars >= 3 ? `★${stars}の きょうてき！ そだてて リベンジ！` :
      wallTile !== null ? `おしい！ あと ${left}！` : 'てったい！ つぎは いけるよ！');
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

  /* ───── まちがい: カウンターの あとは、ブロック図で もういちど ───── */
  const playMiss = (event: MissEvent, state: BattleState) => {
    const P = partnerRef.current;
    const E = enemyRefs.current[targetEnemyIndex(state)];
    const Dg = dodgeRef.current;
    const Ms = missRef.current;
    setCombo(0);
    const counter = event.counter;
    if (counter) setCounterSlot(counter.attackerIndex ?? 0);
    const teach = () => {
      battleRef.current = markHint(state);
      syncField(state);
      setPicked(null);
      setHintOpen(true);
      setLabels(true);
      setRevealed(true);
      setPhase('teach');
    };
    const tl = gsap.timeline({
      onComplete: () => {
        if (counter?.retreat) {
          setAnswered(state.results);
          playRetreat(state);
        } else if (counter?.down) playRevive(counter, teach, state);
        else teach();
      },
    });
    if (event.orbAdvanced) tl.call(() => {
      setSlotOrbs(activeField(state).map((_, i) => enemyOrbsLit(state, i)));
      setOrbJump((n) => n + 1);
    }, [], 0.38);
    if (!reduced) tl.to(P, { x: L.missRushX, y: L.missRushY, duration: 0.14, ease: 'power2.in' }, 0)
      .to(E, { x: L.dodgeX, y: L.dodgeY, rotation: 12, duration: 0.16, ease: 'power2.out' }, 0.1)
      .fromTo(Dg, { opacity: 0, y: 10 }, { opacity: 1, y: -12, duration: 0.15 }, 0.14)
      .to(P, { x: 0, y: 0, duration: 0.22, ease: 'power2.out' }, 0.2)
      .to(E, { x: 0, y: 0, rotation: 0, duration: 0.26, ease: 'power2.inOut' }, 0.34)
      .to(Dg, { opacity: 0, duration: 0.12 }, 0.5);
    if (counter) {
      const text = counter.barrierBlocked ? 'バリア！' : `−${counter.damage}`;
      setBanner(`カウンター！ ${text}`);
      const attacker = counter.attackerIndex ?? 0;
      const attackerEl = enemyRefs.current[attacker];
      const [ex, ey] = slotCenter(attacker);
      const [px, py] = partnerCenter;
      const impactAt = 0.66;
      if (!reduced && attackerEl) {
        tl.to(attackerEl, { x: (px - ex) * 0.75, y: (py - ey) * 0.75, duration: 0.14, ease: 'power2.in' }, 0.52)
          .to(attackerEl, { x: 0, y: 0, duration: 0.23, ease: 'power2.out' }, impactAt);
        if (counter.damage > 0) tl.to(shakeRef.current, { keyframes: { x: [0, -5, 4, -3, 0] }, duration: 0.18 }, impactAt);
      }
      const bannerEl = bannerRef.current;
      tl.call(() => {
        sound.counter(!!(counter.barrierBlocked || counter.barrierHalved));
        setTeamHp(counter.hpAfter);
        teamProxy.current.v = counter.hpAfter;
        setBarrier(state.barrier ?? 0);
        setBarrierHalf(state.barrierHalf ?? 0);
      }, [], impactAt)
        .fromTo(bannerEl, { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0.5)
        .to(bannerEl, { opacity: 0, duration: 0.15 }, 1.05);
    } else {
      tl.fromTo(Ms, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'back.out(2.2)' }, 0.3)
        .to(Ms, { opacity: 0, duration: 0.15 }, 0.95);
    }
    // なかまは こうげきしない。うなずいて おうえんする（おしい！の 0.95秒の中で）
    if (!counter && allies.length > 0) {
      const slot = state.misses % allies.length;
      const el = allyRefs.current[slot];
      tl.to(el, { rotation: 9, duration: 0.11, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 0.34).call(() => say(slot, pick(Math.random, CHEERS)), [], 0.34);
    }
    run(tl);
  };

  /* ───── 入力 ───── */
  const onAnswer = (choice: number) => {
    if (phaseRef.current !== 'ask' || paused) return;
    const now = performance.now();
    if (now < inputUnlockedAfterRef.current || isAnswerLocked(shownAtRef.current, now)) return;
    setHealPop(null);
    setBarrierPop(null);
    const before = battleRef.current;
    const answered=currentQuestion(before);
    const preField = activeField(before);
    const hitTarget = targetEnemyIndex(before);
    const { state, event } = answer(before, choice, {
      elapsedMs: now - shownAtRef.current,
      usedHint: hintOpen,
      encounter: isEncounter(currentQuestion(before)),
      quickThresholdMs: quickThreshold(currentQuestion(before), save.quickPace, save.personalTimes),
    });
    if(!before.misses&&!before.hintUsed&&!hintOpen&&!answered.guest&&answered.choices.includes(choice)){
      observeBattleAnswer(save.familyResetEpoch,answered,choice,timingVisible.current?now-shownAtRef.current:undefined);
    }
    setMissStreak(state.misses);
    if (event.type === 'hit') setCounterSlot(null);
    battleRef.current = state;
    setPartnerSkill(state.partnerArmed);
    setPartnerGauge(state.partnerGauge);
    setPicked(choice);
    setPhase('anim'); // 連打防止: 演出が終わるまで次の答えは受けつけない
    if (event.type === 'hit') {
      sound.correct(event.combo, bossMusic);
      if (event.calculation === 'div') sound.divide(Math.min(4, event.quotient ?? 3), bossMusic);
      event.skillsFired?.forEach((slot) => {
        const skill = skillOf(allies[slot] ?? '');
        if (skill) sound.ally(skill.kind, skill.tier === 5);
      });
      if (event.special || event.partnerSkill) {
        playHaptic(specialHaptic(event.special?.hits ?? 1, event.partnerSkill), reduced);
      } else if (event.skillsFired?.length) {
        playHaptic('ally', reduced);
      }
      if (event.skillsFired?.length) {
        setAllySkills((prev) => prev.map((sk, idx) => (event.skillsFired!.includes(idx) ? { ...sk, gauge: 0, armed: false } : sk)));
      }
      playHit(event, state, preField, hitTarget);
    } else {
      if (event.counter && event.counter.damage > 0) playHaptic('counter', reduced);
      playMiss(event, state);
    }
  };

  const onSelectEnemy = (idx: number) => {
    const p = phaseRef.current;
    if (paused || (p !== 'ask' && p !== 'teach')) return;
    const before = battleRef.current;
    const next = selectTarget(before, idx);
    if (next === before) return;
    battleRef.current = next;
    setTargetIdx(targetEnemyIndex(next));
    const [tx, ty] = slotCenter(idx);
    fx()?.ring(tx, ty, '#ffe066', 90);
    const el = enemyRefs.current[idx];
    if (el) gsap.fromTo(el, { scale: 0.94 }, { scale: 1, duration: 0.16, ease: 'back.out(2)' });
  };

  const onTapPartnerSkill = (id: PartnerSkillId) => {
    const phase = phaseRef.current;
    if (paused || (phase !== 'ask' && phase !== 'teach')) return;
    const current = battleRef.current;
    const next = armPartnerSkill(current, id);
    if (next === current) return;
    battleRef.current = next;
    playHaptic('ally', reduced);
    setPartnerSkill(next.partnerArmed);
    setPartnerGauge(next.partnerGauge);
    fx()?.ring(...partnerCenter, '#ffe066', 100);
  };

  const onTapAllySkill = (slot: number) => {
    const p = phaseRef.current;
    if (paused || (p !== 'ask' && p !== 'teach')) return;
    const res = useAllySkill(battleRef.current, slot);
    if (!res) return;
    battleRef.current = res.state;
    setAllySkills(res.state.allySkills ?? []);
    const [ax, ay] = allyCenter(slot);
    const ev = res.event;
    const el = allyRefs.current[slot];
    if (ev.action === 'noop') {
      say(slot, ev.reason ?? 'いまは だいじょうぶ！');
      if (el) gsap.fromTo(el, { x: -4 }, { x: 0, duration: 0.2, ease: 'elastic.out(1, 0.3)' });
      return;
    }
    if (ev.action === 'unarmed') {
      say(slot, 'やめたよ');
      return;
    }
    playHaptic('ally', reduced);
    if (ev.action !== 'armed') sound.ally(ev.skill.kind, ev.skill.tier === 5);
    if (ev.skill.tier === 5) {
      popKey.current += 1;
      setMythCutin({ id: ev.id, name: ev.skill.name, key: popKey.current });
    }
    if (ev.action === 'armed') {
      say(slot, ev.skill.name + '！');
      const color = TYPE_COLOR[MONS[ev.id].type];
      fx()?.ring(ax, ay, color, 110);
      fx()?.stars(ax, ay, 10, 0.75, [color, '#ffe066', '#ffffff']);
      if (el) gsap.fromTo(el, { y: 0 }, { y: -14, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 });
      return;
    }
    if (ev.skill.kind === 'hp' || ev.skill.kind === 'kuku') {
      const healed = ev.healed ?? 0;
      setTeamHp(res.state.partyHp);
      teamProxy.current.v = res.state.partyHp;
      popKey.current += 1;
      setHealPop({ key: popKey.current, amount: healed });
      if (healed > 0) say(slot, `${ev.skill.name}！ +${healed}`);
      const [px, py] = partnerCenter;
      fx()?.hearts(px, py - L.partnerSize * 0.1, 16);
      fx()?.ring(px, py, '#4fd180', 140);
      fx()?.stars(ax, ay, 8, 0.7, ['#68e896', '#ffffff']);
      gsap.fromTo(partnerRef.current, { y: 0 }, { y: -20, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 });
      if (ev.skill.kind === 'hp') return;
    }
    if (ev.skill.kind === 'def' || ev.skill.kind === 'kuku') {
      const nextBarrier = res.state.barrier ?? 0;
      const nextHalf = res.state.barrierHalf ?? 0;
      setBarrier(nextBarrier);
      setBarrierHalf(nextHalf);
      popKey.current += 1;
      setBarrierPop({ key: popKey.current, text: nextBarrier > 1 ? `バリア ×${nextBarrier}！` : 'バリア！' });
      say(slot, `${ev.skill.name}！`);
      const [px, py] = partnerCenter;
      fx()?.ring(px, py, '#63c7ff', 150);
      fx()?.stars(px, py, 14, 0.85, ['#9be7ff', '#ffffff', '#63c7ff']);
      gsap.fromTo(partnerRef.current, { scale: 0.96 }, { scale: 1, duration: 0.2, ease: 'back.out(2)' });
    }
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
    playHaptic('ally', reduced);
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
    inputUnlockedAfterRef.current = performance.now() + ANSWER_LOCK_MS;
  };

  const enemyCenterRef = useRef(slotCenter(0));
  enemyCenterRef.current = slotCenter(0);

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

  // かべの スリル: かんがえこむと 18びょうごとに てきが ちからを ためる（さいだい 2だんかい・カウントダウンの 数字は 出さない）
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
  const thinking = useThinkingBgm(qKey, phase === 'ask', shownAtRef.current);
  const stars = Math.max(...field.map((enemy) => enemy.stars ?? 1));
  const musicCombo = battleRef.current.combo;
  const bossMusic = isBoss || temple || stars >= 4;
  useSceneBgm(bossMusic ? 'boss' : 'battle', {
    combo: musicCombo,
    fever: musicCombo >= 5 && battleRef.current.feverLeft > 0,
    hint: hintOpen && showQuestion,
    thinking,
    heavy: (isNushi ? rage > 0 : temple || stars >= 5),
  });
  const gems = isNushi ? Array.from({ length: 9 }, (_, i) => answered.some((r) => r.b === i + 1)) : undefined;
  const hazeOf = (idx: number) => {
    const e = field[idx];
    if (!e) return 0;
    const fill = hpFills[idx] ?? e.hp;
    return happy ? 0 : dizzy && idx === 0 ? 0.12 : Math.min(1, 0.25 + 0.65 * (fill / Math.max(1, e.maxHp)) + (idx === 0 ? charge * 0.14 : 0));
  };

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
  const wordPos = pv ? { left: Math.max(8, cx - enemySize / 2 - 250), top: Math.max(136, cy - 110) } : { left: Math.max(296, cx - 390), top: Math.max(140, cy - 150) };
  const dodgePos = pv ? { left: cx - 50, top: Math.max(120, enemyBox.top - 44) } : { left: cx - 40, top: Math.max(138, cy - 170) };
  const multiW = pv ? 220 : 300;

  // ひっさつボタンの ようす
  const full = gauge >= SPECIAL_GAUGE_MAX;
  const specialState = lastQuestion ? 'finish' : armed ? 'armed' : full ? 'ready' : 'charging';
  const specialLabel = lastQuestion ? 'フィニッシュ' : armed ? 'かまえ！' : 'ひっさつ';
  const orbW = orbsWidth(activeEvery, L.orbSize, L.orbGap);
  // 次の正解の あとに こうげきが くる
  const orbWarn = !dizzy && !orbFire && orbs >= activeEvery - 1 && !lastQuestion;
  const allyColors = allies.map((id) => TYPE_COLOR[MONS[id].type]);
  const ghostAllyBg = allyColors.length > 1 ? `linear-gradient(90deg, ${allyColors[0]}, ${allyColors[1]})` : (allyColors[0] ?? '#ffd23f');
  const hasBarrier = barrier > 0 || barrierHalf > 0;
  const totalBarrier = barrier + barrierHalf;
  const leaderStars = field[0]?.stars ?? 1;
  const canTapField = !paused && (phase === 'ask' || phase === 'teach');

  return (
    <div
      className={`screen battle-screen${reduced ? ' battle-reduced' : ''}${fever ? ' is-fever' : ''}${isBoss ? ' is-boss' : ''}${multi ? ' is-multi-enemy' : ''}${retreating ? ' is-retreating' : ''}${q.prey && showQuestion ? ' is-prey' : ''}`}
      style={rootVars}
      onPointerDown={onSkip}
    >
      <div className="battle-shake" ref={shakeRef}>
        <Backdrop variant={isBoss ? 'boss' : dungeon ? 'night' : 'battle'} theme={dungeon ? undefined : island.theme} />
        <div className="fever-bg" aria-hidden="true" />
        {!reduced && phase === 'enter' && leaderStars >= 3 && (
          <div key={`warning-${enemyIdx}`} className="enemy-entry-warning" data-stars={leaderStars} role="status">
            <b>{leaderStars === 3 ? '⚡ つよいぞ！' : leaderStars === 4 ? '🔥 きょうてき！ ★4' : '👑 ぬし こうりん！ ★5'}</b>
          </div>
        )}
        {!reduced && firstAdventure && enemyIdx === 0 && phase === 'enter' && (
          <div className="landfall-entry" role="status">🛡 はつじょうりく おうえんバリア！<small>はんげき 0・ヒントつき！</small></div>
        )}

        <header className="battle-hud">
          <button className="btn-pause" onClick={onPause} aria-label="ひとやすみ">
            <span />
            <span />
          </button>
          {mythParty && <div className="myth-opener" role="status">✨しんわの ちから！ ついげきアップ！</div>}
          <div className="pips">
            {nushi && <span className={`pips-lap${rage > 0 ? ' pips-lap-rage' : ''}`}>あと {NUSHI_MAX_QUESTIONS - answered.length}もん</span>}
            {Array.from({ length: total }, (_, i) => {
              const r = lapAnswered[i];
              const cls = r ? (r.firstTryCorrect ? ' pip-star' : ' pip-ok') : i === lapAnswered.length ? ' pip-now' : '';
              // てきの こうげきの 間かく（3問ごと・ぬしは 2問ごと）で くぎる
              const gap = i > 0 && i % attackEvery === 0 ? ' pip-gap' : '';
              return <span key={i} className={`pip${cls}${gap}`} />;
            })}
          </div>
        </header>

        <div className="fighter-info fighter-left">
          <span className="fighter-name">{MONS[partnerId].name}</span>
          <span className="battle-power-chip" aria-label={`ついげき ${power.attack} まもり ${power.defense}`}>⚔+{power.attack} 🛡{power.defense}</span>
        </div>

        {/* みんなの げんき（HP）。へるのは モヤモヤだまの 時だけ */}
        <div className="team-hp" style={L.teamHp} aria-label={`げんき ${teamHp}`}>
          <span key={`th-${teamHit}`} className={`team-hp-bar${teamHit > 0 ? ' team-hp-hit' : ''}`}>
            <span className={`team-hp-fill${teamHp / team.maxHp < 0.3 ? ' team-hp-low' : ''}`} style={{ width: `${(teamHp / team.maxHp) * 100}%` }} />
            <span className="team-hp-text">
              <HeartIcon size={pv ? 17 : 21} />
              げんき {teamHp}
            </span>
          </span>
          {firstAdventure && <span className="landfall-shield" aria-label="はつじょうりく おうえんバリア">🛡</span>}
          {hasBarrier && (
            <span className="barrier-pill" aria-label={`バリア ${totalBarrier}かい`}>
              <ShieldIcon size={pv ? 14 : 17} /> バリア{totalBarrier > 1 ? ` ×${totalBarrier}` : ''}
            </span>
          )}
        </div>
        <div className="pop-loss" ref={lossRef} style={{ left: L.teamHp.left + L.teamHp.width - 46, top: L.teamHp.top - 4 }}>
          −{loss}
        </div>
        {healPop && (
          <div key={`heal-${healPop.key}`} className="pop-heal" style={{ left: L.partnerBox.left + L.partnerSize * 0.45, top: L.partnerBox.top - 30 }}>
            +{healPop.amount}
          </div>
        )}
        {barrierPop && (
          <div key={`bar-${barrierPop.key}`} className="pop-barrier" style={{ left: L.partnerBox.left + L.partnerSize * 0.4, top: L.partnerBox.top - 26 }}>
            {barrierPop.text}
          </div>
        )}

        {combo >= 2 && (
          <span key={`combo-${combo}`} className="combo-badge" style={L.combo}>
            <b>{combo}</b>コンボ！
          </span>
        )}

        <div className="fighter-info fighter-right">
          <span className="fighter-name">
            {venueTag && <span className={`venue-tag${dungeon ? ' venue-tag-dungeon' : ''}`}>{venueTag}</span>}
            {multi && activeTarget > 0 && <span className="minion-tag">おとも</span>}
            {enemyName} <TypeBadge type={targetedMon.type} />
          </span>
        </div>

        {/* てきの ぎょう: モヤモヤだま（こうげきの よこく）＋ モヤ（HP）ゲージ */}
        <div className="moya-row" style={L.enemyRow}>
          <span
            className={`orbs${orbWarn ? ' orbs-warn' : ''}${orbFire ? ' orbs-fire' : ''}${dizzy ? ' orbs-off' : ''}`}
            style={{ width: orbW, gap: L.orbGap }}
            aria-label={`モヤモヤだま ${orbs} / ${activeEvery}`}
          >
            {Array.from({ length: activeEvery }, (_, i) => (
              <span key={`${i}-${i < orbs}`} className={`orb${i < orbs ? ' orb-on' : ''}`} style={{ width: L.orbSize, height: L.orbSize }} />
            ))}
          </span>
          {orbJump > 0 && (
            <span key={`oj-${orbJump}`} className="orb-jump-note">
              たまが すすんだ！
            </span>
          )}
          <span className="hp-bar">
            <span className="hp-fill" style={{ width: `${(hpFill / maxHp) * 100}%` }} />
            <span className="hp-ghost hp-ghost-ally" ref={ghostAllyRef} style={{ background: ghostAllyBg }} />
            <span className="hp-ghost hp-ghost-answer" ref={ghostAnswerRef} />
            <span className="hp-text">
              {dizzy ? 'ふらふら' : `モヤ ${hp}`}
              <EnemyStarBadge stars={field[activeTarget]?.stars ?? leaderStars} compact />
            </span>
          </span>
        </div>
        {(rage > 0 || charge > 0) && !dizzy && !happy && !retreating && (
          <div className="enemy-status-tags" style={{ left: L.enemyRow.left, top: L.enemyRow.top + L.enemyRow.height + 4, width: L.enemyRow.width }}>
            {rage > 0 && <span className="rage-badge">ほんきモード</span>}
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

        <div className={`question-panel${q.bridge ? ' question-bridge' : q.a > 10 ? ' question-three-digits' : ''}${q.remainder !== undefined ? ' question-remainder' : ''}${showQuestion ? '' : ' question-hidden'}`}>
          {q.bridge ? <span className="q-review q-bridge-badge">ひらめきミッション</span> : q.prey ? (
            <span className="q-review q-prey">{phase === 'anim' && revealed && picked === correctChoice(q) && battleRef.current.results.at(-1)?.preyCleared ? '🎯にがてこくふく！' : '🎯えもの！'}</span>
          ) : !q.guest && !isOmiyage(q) && isMultiplication(q.op) && q.a !== dan && <span className="q-review">{q.a}のだんの おさらい</span>}
          {promptCue(q) && <span style={{position:'absolute',top:1,left:0,right:0,textAlign:'center',fontSize:12,lineHeight:1,fontWeight:700,pointerEvents:'none'}}>{promptCue(q)}</span>}
          <span key={qKey} className="question-inner">
          {q.bridge ? <span className="bridge-prompt">
            {q.bridge.prompt}
            {revealed && <strong className="bridge-answer">{bridgeChoice(q.bridge, q.answer)}</strong>}
          </span> : inverseMul(q) || inverseDiv(q) ? <>
            <span className="q-num">{inverseMul(q) ? q.a : q.b}</span><span className="q-op">×</span>
            <span className={revealed ? 'q-num q-answer':'q-num q-blank'}>{revealed ? shownChoice(q,q.answer) : '？'}</span>
            <span className="q-op">=</span><span className="q-num">{inverseMul(q) ? q.answer : q.a}</span>
          </> : <>
            <span className="q-num">{q.a}</span>
            <span className="q-op">{questionSymbol(q.op)}</span>
            <span className="q-num">{q.b}</span>
            <span className="q-op">=</span>
            <span className={revealed ? 'q-num q-answer' : 'q-num q-blank'}>{revealed ? answerLabel(q) : '？'}</span></>}
          </span>
        </div>

        <div className={`battle-partner${firstAdventure ? ' has-landfall' : ''}${armed ? ' is-armed' : ''}${hasBarrier ? ' has-barrier' : ''}`} ref={partnerRef} style={L.partnerBox}>
          <Mon id={partnerId} equipment={equipment} size={L.partnerSize} bob={phase === 'ask'} />
          {showQuestion && affinity.partner !== 'even' && (
            <span className={`affinity-mark affinity-${affinity.partner} affinity-partner`} aria-label={affinity.partner === 'good' ? 'とくい' : 'にがて'}>
              {MATCHUP_MARK[affinity.partner]}
            </span>
          )}
        </div>

        {allies.map((id, i) => {
          const sk = allySkills[i];
          const skDef = skillOf(id);
          const gaugeFull = !!sk && sk.gauge >= sk.maxGauge;
          const skillArmed = !!sk?.armed;
          const readySkill = canTapField && !!sk && (gaugeFull || skillArmed);
          return (
            <HapticButton reduced={reduced}
              type="button"
              key={id}
              className={`battle-ally${readySkill && (skDef?.healAmount ?? 0) > 0 && teamHp <= team.maxHp * 0.3 ? ' is-heal-urgent' : ''}${gaugeFull ? ' is-skill-ready' : ''}${skillArmed ? ' is-skill-armed' : ''}${sk ? ` skill-role-${sk.kind}` : ''}`}
              visualRef={(el) => {
                allyRefs.current[i] = el;
              }}
              style={{ ...L.allyBoxes[i], width: L.allySize, height: L.allySize }}
              stopPointerDown={readySkill}
              onClick={() => onTapAllySkill(i)}
              disabled={!readySkill}
              aria-label={
                skDef
                  ? `${MONS[id].name} の ${skDef.name}${skillArmed ? '（かまえ中・タップで とりけし）' : gaugeFull ? '（スキルOK！タップで はつどう）' : `（あと ${Math.max(0, sk.maxGauge - (sk?.gauge ?? 0))}かい）`}`
                  : MONS[id].name
              }
            >
              {(gaugeFull || skillArmed) && (
                <span className={`ally-skill-badge${skillArmed ? ' is-armed' : ''}`} style={{ top: L.allySkillBadgeTop }}>
                  {skillArmed ? 'かまえ中！' : skDef ? SKILL_BADGE_LABEL[skDef.kind] : 'スキルOK！'}
                </span>
              )}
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
              <PlusBadge plus={save.plus[id] ?? 0} />
              {showQuestion && affinity.allies[i] !== 'even' && (
                <span className={`affinity-mark affinity-${affinity.allies[i]}`} aria-label={affinity.allies[i] === 'good' ? 'とくい' : 'にがて'}>
                  {MATCHUP_MARK[affinity.allies[i]]}
                </span>
              )}
              {sk && (
                <span className="ally-skill-gauge" aria-hidden="true" style={{ bottom: -L.allySkillGaugeDrop }}>
                  {Array.from({ length: sk.maxGauge }, (_, g) => (
                    <span key={g} className={`ally-skill-pip${g < sk.gauge ? ' is-on' : ''}`} />
                  ))}
                </span>
              )}
            </HapticButton>
          );
        })}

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

        {!multi ? (
          <div
            className={`battle-enemy${missStreak >= 2 && counterSlot === 0 ? ' is-counter-streak' : ''}${dizzy ? ' is-dizzy' : ''}${charge > 0 && !dizzy && !happy && !retreating ? ` battle-enemy-charge-${charge}` : ''}${rage > 0 && !dizzy && !happy ? ' is-raging' : ''}`}
            ref={(el) => {
              enemyRefs.current[0] = el;
            }}
            style={{ ...enemyBox, width: enemySize, height: enemySize }}
          >
            <div className="haze" style={{ opacity: hazeOf(0) }} aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <Mon id={targetedId} size={enemySize} gems={gems} shiny={shadowBoss} bob={phase === 'ask'} />
            {dizzy && (
              <span className="dizzy-stars" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            )}
          </div>
        ) : (
          field.map((e, i) => {
            const slot = slotOf(i);
            const eId = e.id ?? enemyIds[enemyIdx];
            const eMon = MONS[eId] ?? targetedMon;
            const eHp = displayHps[i] ?? e.hp;
            const eFill = hpFills[i] ?? e.hp;
            const eEvery = everyOf(i);
            const eOrbs = slotOrbs[i] ?? 0;
            const eDead = i > 0 && e.hp <= 0;
            const isTarget = i === activeTarget && !eDead;
            const eCanTap = canTapField && e.hp > 0;
            return (
              <div key={`${enemyIdx}-${i}`} className="battle-enemy-group">
                <button
                  type="button"
                  className={`battle-enemy battle-enemy-slot${missStreak >= 2 && counterSlot === i ? ' is-counter-streak' : ''}${isTarget ? ' is-targeted' : ''}${eDead ? ' is-defeated' : ''}${i === 0 && dizzy ? ' is-dizzy' : ''}${i === 0 && charge > 0 && !dizzy && !happy && !retreating ? ` battle-enemy-charge-${charge}` : ''}${i === 0 && rage > 0 && !dizzy && !happy ? ' is-raging' : ''}`}
                  ref={(el) => {
                    enemyRefs.current[i] = el as unknown as HTMLDivElement | null;
                  }}
                  style={{ ...slot.box, width: slot.size, height: slot.size }}
                  onPointerDown={(ev) => {
                    if (eCanTap) ev.stopPropagation();
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (eCanTap) onSelectEnemy(i);
                  }}
                  disabled={!eCanTap}
                  aria-label={`${eMon.name}${isTarget ? '（ねらっている てき）' : 'を ねらう'} モヤ ${eHp}`}
                >
                  {isTarget && (
                    <span className="target-reticle" aria-hidden="true">
                      🎯
                    </span>
                  )}
                  <div className="haze" style={{ opacity: eDead ? 0 : hazeOf(i) }} aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <Mon id={eId} size={slot.size} gems={i === 0 ? gems : undefined} shiny={shadowBoss && i === 0} bob={phase === 'ask' && e.hp > 0} />
                  {i === 0 && dizzy && (
                    <span className="dizzy-stars" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={`mini-moya-row${isTarget ? ' is-targeted' : ''}${eDead ? ' is-defeated' : ''}${attackingSlot === i ? ' is-attacking' : ''}`}
                  style={slot.bar}
                  onPointerDown={(ev) => {
                    if (eCanTap) ev.stopPropagation();
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (eCanTap) onSelectEnemy(i);
                  }}
                  disabled={!eCanTap}
                  aria-label={`${eMon.name} モヤ ${eHp}、モヤつよさ ★${e.stars ?? 1}`}
                >
                  <span className="mini-orbs" aria-hidden="true">
                    {Array.from({ length: eEvery }, (_, k) => (
                      <span key={k} className={`mini-orb${k < eOrbs ? ' is-on' : ''}`} />
                    ))}
                  </span>
                  <span className="mini-hp-bar">
                    <span className="mini-hp-fill" style={{ width: `${(eFill / Math.max(1, e.maxHp)) * 100}%` }} />
                    <span className="mini-hp-num">{eDead ? '0' : eHp}</span>
                  </span>
                  <EnemyStarBadge stars={e.stars ?? 1} compact />
                </button>
              </div>
            );
          })
        )}

        {aoePop &&
          aoePop.hits.map((h) => {
            const [sx] = slotCenter(h.index);
            const s = slotOf(h.index);
            return (
              <div key={`${aoePop.key}-${h.index}`} className="pop-aoe-dmg" style={{ left: sx - 70, top: s.box.top + s.size * 0.14, width: 140 }}>
                {h.damage}
                {h.bonus > 0 && <small> +{h.bonus}</small>}
              </div>
            );
          })}

        {hintOpen && showQuestion && (
          <div className={`hint-card${q.bridge ? ' hint-bridge' : isOmiyage(q) ? ' hint-omiyage' : q.remainder !== undefined ? ' hint-share hint-remainder' : isMultiplication(q.op) ? '' : q.op === 'div' ? ' hint-share' : ' hint-sansu'}${q.guest ? ' hint-guest' : ''}${phase === 'teach' ? ' hint-teach' : ''}`}>
            {q.guest && (
            <span className="guest-banner" role="status">
              <span className="guest-portrait"><Mon id={q.guest} size={55} bob={!reduced} /></span>
              <span>✨ つぎの しまから あそびに きた！<small>{MONS[q.guest].name} ・ はんげき なし</small></span>
            </span>
            )}
            {q.bridge ? <p className="hint-caption">{q.bridge.hint}</p> : isOmiyage(q) ? <OmiyageDiagram key={qKey} question={q} /> : isMultiplication(q.op) ? <>
            {/* ブロックは「だんの 数」この れつ。10この れつは 小さく ならべる（とびかぞえの 字は そのまま） */}
            <BlockDiagram
              key={`${qKey}-${labels}`}
              rows={q.b}
              cols={q.a}
              size={q.a > 10 ? Math.min(12, Math.round(L.hintBlock(q.b) * 0.55)) : q.a > 5 ? Math.round(L.hintBlock(q.b) * 0.6) : L.hintBlock(q.b)}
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
            </> : q.op === 'div' ? <ShareDiagram key={qKey} question={q} /> : <TenBundleDiagram key={qKey} question={q} dan={dan} reveal={phase === 'teach'} />}
          </div>
        )}

        <div className="partner-skills" style={L.partnerSkills}>
          <div className="partner-skill-meter" aria-label={`あいぼうゲージ ${partnerGauge} / ${PARTNER_GAUGE_MAX}`}>
            <strong>⚡ ひっさつわざ</strong>
            <progress max={PARTNER_GAUGE_MAX} value={partnerGauge} aria-label="あいぼうゲージ" />
            <b>★{partnerGauge}/{PARTNER_GAUGE_MAX}</b>
          </div>
          <div className="partner-skill-buttons">
            {partnerSkills.map((skill) => {
              const active = partnerSkill === skill.id;
              const ready = !partnerSkill && partnerGauge >= skill.cost;
              return (
                <HapticButton reduced={reduced} key={skill.id} type="button" className={active ? 'is-armed' : ready ? 'is-ready' : undefined}
                  disabled={!canTapField || !ready} onClick={() => onTapPartnerSkill(skill.id)}
                  aria-label={`${skill.label} ${skill.name} ゲージ${skill.cost}${active ? ' かまえ中' : ''}`}>
                  {active ? 'かまえ中！' : skill.name} <b>★{skill.cost}</b>
                </HapticButton>
              );
            })}
          </div>
        </div>

        {/* ひっさつ: ★5つの ゲージ と まるい ボタン（式・ヒント・選択肢・かけモンの どれとも 重ならない あき領域） */}
        <div className={`special-gauge${full ? ' special-gauge-full' : ''}`} style={L.specialGauge} aria-label={`ひっさつゲージ ${gauge} / ${SPECIAL_GAUGE_MAX}`}>
          {Array.from({ length: SPECIAL_GAUGE_MAX }, (_, i) => (
            <svg key={`${i}-${i < gauge}`} viewBox="0 0 24 24" className={`special-star${i < gauge ? ' special-star-on' : ''}`} aria-hidden="true">
              <path d="M12 2 L15 8.800 L22.300 9.600 L16.800 14.500 L18.400 21.700 L12 18 L5.600 21.700 L7.200 14.500 L1.700 9.600 L9 8.800 Z" strokeWidth={2.2} strokeLinejoin="round" />
            </svg>
          ))}
        </div>
        <HapticButton reduced={reduced}
          className={`btn-special btn-special-${specialState}`}
          style={L.special}
          onClick={onArm}
          disabled={!canTapField || specialState !== 'ready'}
          aria-label={specialState === 'ready' ? 'ひっさつわざを かまえる' : specialLabel}
        >
          <SparkIcon size={pv ? 30 : 32} />
          <span className="btn-special-text">{specialLabel}</span>
          {specialState === 'ready' && <span className="btn-special-tag">おして！</span>}
        </HapticButton>

        <div className={`pop-word${pop.division ? ' pop-division-word' : ''}${pop.word.startsWith('⚡') || pop.word.startsWith('🎯') ? ' pop-bonus-word' : ''}`} ref={wordRef} style={pop.division ? { ...wordPos, left: pv ? (stage.w - 280) / 2 : wordPos.left + 10 } : wordPos}>
          {pop.division && <span className="division-attack-name">わけるアタック！</span>}
          {pop.word}
          {pop.division && (pop.moyaBreak || pop.quick || pop.prey) && (
            <span className="division-attack-name">{pop.moyaBreak && 'モヤわり！'}{pop.quick && ' ⚡はやうち！'}{pop.prey && ' 🎯にがてこくふく！'}</span>
          )}
        </div>
        <div className={`pop-damage${pop.damage >= 100 ? ' pop-three-digits' : ''}`} ref={dmgRef} style={{ left: damagePopCenter(cx, stage.w) - 150, top: cy - 80 }}>
          {pop.damage}{pop.division && '！'}
          {pop.division && q.remainder !== undefined && picked === correctChoice(q) &&
            <span className="division-attack-name remainder-bonus">✨ あまり {q.remainder}！</span>}
        </div>
        {/* ひっさつの 連続ヒット: 出る数字は ぜんぶ 答え（45！45！45！） */}
        {Array.from({ length: MAX_MULTI }, (_, i) => {
          const [sx, sy] = MULTI_SPOTS[i % MULTI_SPOTS.length];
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

        {mythCutin && <div key={mythCutin.key} className="myth-skill-cutin" role="status" onAnimationEnd={() => setMythCutin(null)}>
          <Mon id={mythCutin.id} size={84} shiny={!!save.collection[mythCutin.id]?.shiny} />
          <strong>{mythCutin.name}！</strong>
        </div>}

        {/* ひっさつ・パワーチャージの カットイン */}
        <div className="special-dim" ref={dimRef} aria-hidden="true" />
        <div className={`special-cutin special-cutin-${cutin}`} ref={cutinRef} style={{ top: pv ? Math.max(150, L.partnerBox.top - 20) : 236 }}>
          <Mon id={cutin === 'skill' && cutinAllyId ? cutinAllyId : partnerId} equipment={cutin === 'skill' && cutinAllyId ? undefined : equipment} size={pv ? 120 : 160} shiny={cutin === 'skill' && cutinAllyId ? !!save.collection[cutinAllyId]?.shiny : false} />
          <span className="special-cutin-text">
            {cutin === 'quick' || cutin === 'burst' ? (
              <span>{PARTNER_SKILLS.find((skill) => skill.id === cutin)?.name}！</span>
            ) : cutin === 'finish' ? (
              <>
                みんなで <span>フィニッシュ！</span>
              </>
            ) : cutin === 'skill' ? (
              <>
                <span>{cutinAllyId ? skillOf(cutinAllyId)?.name : 'パワーチャージ'}！</span>
              </>
            ) : (
              'ひっさつ！'
            )}
          </span>
          {cutin === 'finish' &&
            allies.map((id) => <Mon key={id} id={id} size={pv ? 64 : 90} gems={9} shiny={!!save.collection[id]?.shiny} />)}
        </div>

        <div className={`battle-banner${phase === 'anim' && banner === '😡 ぬしが ほんきを だした！' ? ' boss-rage-cutin' : ''}`} ref={bannerRef}>
          {phase === 'anim' && banner === '😡 ぬしが ほんきを だした！' ? (
            <span role="status">
              <b>{banner}</b>
              <small>ほんきモード・のこり9もん！</small>
            </span>
          ) : banner}
        </div>
        {callout && allies[callout.slot] && (
          <div
            key={`call-${callout.key}`}
            className="ally-callout ally-callout-cheer"
            style={{ left: L.cheer.left, bottom: stage.h - L.cheer.bottom, maxWidth: L.cheer.maxWidth }}
          >
            <span className="ally-callout-text">{callout.text}</span>
          </div>
        )}
        {feverKey > 0 && (
          <div key={`fev-${feverKey}`} className="fever-burst">
            フィーバー！
            {!isBoss && <small>なかまに なりやすい</small>}
          </div>
        )}

        <div className="answer-area">
          {phase === 'teach' ? (
            <HapticButton reduced={reduced} className="btn btn-primary btn-big" onClick={onRetry}>
              もういちど！
            </HapticButton>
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
                <div className={`choices choices-${q.choices.length}${q.remainder !== undefined ? ' choices-remainder' : L.choiceGrid ? ' choices-grid' : ''}`}>
                  {q.choices.map((c, i) => (
                    <HapticButton reduced={reduced}
                      key={`${qKey}-${c}`}
                      aria-label={q.bridge ? bridgeChoice(q.bridge, c) : inverseMul(q) ? String(shownChoice(q,c)) : answerLabel(q, c)}
                      className={`choice${q.bridge?.labels ? ' choice-bridge' : ''}${c >= 100 ? ' choice-long' : ''}${picked === c ? ' choice-picked' : ''}${picked !== null && picked !== c ? ' choice-rest' : ''}${ready ? '' : ' choice-wait'}`}
                      style={{ animationDelay: `${i * 0.05}s` }}
                      disabled={!ready || phase !== 'ask'}
                      onClick={() => onAnswer(c)}
                    >
                      {q.bridge ? bridgeChoice(q.bridge, c) : q.remainder === undefined ? shownChoice(q,c) : <>
                        <span>{remainderChoice(c).quotient}</span><small>あまり</small><span>{remainderChoice(c).remainder}</span>
                      </>}
                    </HapticButton>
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
