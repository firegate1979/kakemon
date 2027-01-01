import { IslandReplayScreen } from './IslandReplayScreen';
import { getOpLevel, tagZpd, promptCue, inverseDiv } from '../engine/zpd';
import { PowerComparison } from '../components/PowerComparison';
import { NUSHI_MAX_QUESTIONS } from '../engine/battle';
import { HapticButton } from '../components/HapticButton';
import { EnemyStarBadge } from '../components/ChallengeBadges';
import { questRank, wallRank } from '../engine/enemyStars';
import { adventureMedalCap, isGraduated } from '../engine/challenge';
import { shopItem } from '../engine/shop';
import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ShareDiagram } from '../components/ShareDiagram';
import { divisionDans, divisionEncounter, makeDivisionQuestions } from '../engine/division';
import { TenBundleDiagram } from '../components/TenBundleDiagram';
import { sosDans, SOS_MEDAL_CAP } from '../engine/reviewCare';
import { makeSansu, questionSymbol } from '../engine/sansu';
import type { Question } from '../engine/types';
import { DailyCapsule } from '../components/daily';
import { DiceOverlay } from '../components/DiceOverlay';
import {
  AdventureIcon,
  ChestIcon,
  DiceIcon,
  EggIcon,
  HomeIcon,
  IslandIcon,
  RocketIcon,
  SpecialIcon,
  StonesIcon,
  StormMoyaIcon,
  SwirlIcon,
} from '../components/icons';
import { ShopMedals } from '../components/ShopNavigation';
import { shopOpen } from '../engine/shop';
import { Backdrop, CrownIcon, MedalIcon, RarityStars, TypeBadge } from '../components/ui';
import { BOSS_ID, MONS, PARTNERS, partnerMonId, rarityOf, typeOf } from '../data/monsters';
import { nextPlayableDan, stageOf } from '../data/stages';
import { matchup, MATCHUP_MARK } from '../engine/affinity';
import { clearedToday, MAX_DAILY_TICKETS } from '../engine/daily';
import { masteredCount } from '../engine/mastery';
import { PARTY_SIZE } from '../engine/party';
import {
  adventureTierForNode,
  calculationTile,
  CALCULATION_TILE_LABELS,
  type CalculationTile,
  isBlockedAtWall,
  needsBranchChoice,
  stepsToGoal,
  SUGOROKU_BOARD,
  SUGOROKU_BRANCH_INFO,
  SUGOROKU_EDGES,
  SUGOROKU_FORK_NODE,
  SUGOROKU_GOAL,
  SUGOROKU_MAP,
  sugorokuNodeState,
  type SugorokuBranch,
  type SugorokuNode,
  type SugorokuNodeId,
} from '../engine/quest';
import { FORECAST_LABEL, NUSHI_TILE, WALL_REWARD, wallEnemyId, wallMedals, wallWon, type WallTile } from '../engine/wall';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { BADGE_DROP, focusScrollOffset, piecePoint, questLayout, roadPath, TILE_DEPTH, tileBox } from '../layout/questLayout';
import { Mon } from '../monsters/Mon';
import { useGame, wallOutlook, type SugorokuRollOutcome } from '../store/gameStore';
import { bossOpen, masteryOf, questWalls, stageProgress, sugorokuNodeOf, wallLosses } from '../store/saveData';
import { useToday } from '../store/useToday';

/** おおモヤ（中ボスの ような マスに いる モヤモヤ）。 */
function MoyaArt({ size }: { size: number }) {
  return (
    <svg className="quest-moya" viewBox="0 0 64 56" width={size} height={Math.round((size * 56) / 64)} aria-hidden="true">
      <path
        d="M12 46 C3 46 1 34 9 31 C4 22 13 13 22 17 C24 6 40 5 43 16 C52 12 61 20 56 30 C63 33 62 46 52 46 Z"
        fill="#9d8fd0"
        stroke="#241445"
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path d="M17 24 C18 19 23 18 26 21 M36 15 C39 11 45 13 45 18" fill="none" stroke="#cfc6f0" strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={24} cy={33} rx={5.5} ry={6.5} fill="#fff" stroke="#241445" strokeWidth={2.4} />
      <ellipse cx={40} cy={33} rx={5.5} ry={6.5} fill="#fff" stroke="#241445" strokeWidth={2.4} />
      <circle cx={25.5} cy={34.5} r={2.6} fill="#241445" />
      <circle cx={38.5} cy={34.5} r={2.6} fill="#241445" />
      <path d="M17 25 L28 28 M47 25 L36 28" fill="none" stroke="#241445" strokeWidth={3} strokeLinecap="round" />
      <path d="M28 42 Q32 39 36 42" fill="none" stroke="#241445" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  );
}

/** クリアの はた。 */
function FlagArt({ size }: { size: number }) {
  return (
    <svg className="quest-flag" viewBox="0 0 44 56" width={Math.round((size * 44) / 56)} height={size} aria-hidden="true">
      <path d="M12 52 V6" fill="none" stroke="#241445" strokeWidth={5} strokeLinecap="round" />
      <path d="M12 52 V6" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M13 7 L40 16 L13 27 Z" fill="#ff5d8f" stroke="#241445" strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M21 12.500 L22.400 15.400 L25.600 15.800 L23.200 17.900 L23.900 21 L21 19.400 L18.100 21 L18.800 17.900 L16.400 15.800 L19.600 15.400 Z" fill="#fff6c2" />
      <ellipse cx={12} cy={52} rx={7} ry={2.6} fill="#241445" opacity={0.25} />
    </svg>
  );
}

function renderNodeProp(node: SugorokuNode, state: string, here: boolean, size: number, claimed: boolean) {
  if (node.kind === 'stones') return <StonesIcon size={size} />;
  if (node.kind === 'moya') {
    if (state === 'done') return <FlagArt size={Math.round(size * 0.86)} />;
    return <MoyaArt size={here ? Math.round(size * 0.78) : size} />;
  }
  if (node.kind === 'treasure') return <ChestIcon size={claimed ? Math.round(size * 0.76) : size} />;
  if (node.kind === 'ally') return <EggIcon size={size} />;
  if (node.kind === 'powerup') return <SpecialIcon size={size} />;
  if (node.kind === 'extraDice') return <RocketIcon size={size} />;
  if (node.kind === 'strongMoya') return <StormMoyaIcon size={size} />;
  if (node.kind === 'back') return <SwirlIcon size={size} />;
  if (state === 'done') return <FlagArt size={Math.round(size * 0.86)} />;
  return <AdventureIcon size={size} />;
}

function sugorokuWallName(tile: WallTile): string {
  return tile === 3 ? 'おおモヤ①' : tile === 6 ? 'おおモヤ②' : 'ぬし';
}

function nodeAriaLabel(node: SugorokuNode, state: string, bossName: string): string {
  if (node.kind === 'boss') return state === 'ahead' ? `ぬしバトル ${bossName}（まだ モヤの 中）` : `ぬしバトル ${bossName}`;
  const suffix = state === 'done' ? '（クリア）' : state === 'now' ? '（いま ここ）' : '';
  return `${node.label}${suffix}`;
}

/**
 * 本格すごろくマップ（1島 18マス ＋ わかれみち分岐 ＋ 立体サイコロ）。
 * - 1ぼうけん（12問）クリアで サイコロ+1（ノーミスで +2）。
 * - 「サイコロを ふる！」で 3Dサイコロ演出 → 1マスずつ ピョンピョン進んで マスの できごとが おきる。
 * - おおモヤ①・おおモヤ②・ぬし は 強制ストップ関門。
 */
export function QuestScreen() {
  const replay=useGame(s=>s.replay);
  return replay ? <IslandReplayScreen replay={replay}/> : <NormalQuestScreen/>;
}
function NormalQuestScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const startBattle = useGame((s) => s.startBattle);
  const chooseSugorokuBranch = useGame((s) => s.chooseSugorokuBranch);
  const rollSugorokuDice = useGame((s) => s.rollSugorokuDice);
  const stage = useStage();
  const layout = questLayout(stage);
  const today = useToday();

  const dan = save.currentDan;
  const island = stageOf(dan);
  const progress = stageProgress(save, dan);
  const mastery = masteryOf(save, dan);
  const lit = masteredCount(mastery);
  const walls = questWalls(progress);
  const openBoss = bossOpen(progress);
  const at = sugorokuNodeOf(progress);
  const bossId = island.bossId ?? BOSS_ID;
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const partnerType = PARTNERS[save.partner ?? 'fire'].type;
  const partyList = save.party.filter((id) => MONS[id]).slice(0, PARTY_SIZE);
  const dailyOpen = !clearedToday(save, today) && save.dailyTickets < MAX_DAILY_TICKETS;
  const next = progress.bossDefeated ? nextPlayableDan(dan) : null;
  const nextOpen = next !== null && stageProgress(save, next).unlocked && !stageProgress(save, next).bossDefeated;
  const claimedSet = new Set(progress.sugorokuClaimed ?? []);
  const blockedWall = isBlockedAtWall(at, walls, progress.bossDefeated);
  const activeWall = blockedWall !== null && blockedWall !== NUSHI_TILE ? blockedWall : null;
  const needBranch = needsBranchChoice(at, progress.sugorokuBranch, walls, progress.bossDefeated);
  const canSwitchBranch = SUGOROKU_MAP[at].step <= SUGOROKU_MAP[SUGOROKU_FORK_NODE].step && !progress.bossDefeated;
  const remainingSteps = stepsToGoal(at);
  const sos = sosDans(save).includes(dan);
  const cruise = isGraduated(save, dan);

  const [note, setNote] = useState<string | null>(null);
  const [wallModal, setWallModal] = useState<WallTile | null>(null);
  const [branchModal, setBranchModal] = useState<{ thenRoll: boolean } | null>(null);
  const [eventModal, setEventModal] = useState<SugorokuRollOutcome | null>(null);
  const clearedDivisionDans = divisionDans(save.stages);
  const claimCalculation = useGame((s) => s.claimCalculationTile);
  const [calculation, setCalculation] = useState<{ node: SugorokuNodeId; tile: CalculationTile; question: Question | null; shownAt: number } | null>(null);
  const [calculationReward, setCalculationReward] = useState<number | null>(null);
  const [calculationHint, setCalculationHint] = useState(false);
  const [calculationMiss, setCalculationMiss] = useState(false);
  const showCalculation = (node: SugorokuNodeId, tile: CalculationTile) => {
    const op = tile==='plus' ? 'add' : tile==='minus' ? 'sub' : Math.random()<0.5 ? 'add':'sub';
    const level=getOpLevel(save.zpd,op);
    const question = useGame.getState().save.stages[dan]?.sugorokuClaimed?.includes(node)
      ? null
      : tile === 'division'
        ? makeDivisionQuestions({ dans: clearedDivisionDans, mastery: save.divMasteryByDan }, 1, Math.random, getOpLevel(save.zpd,'div'))[0]
        : makeSansu(Math.random, level, dan, op);
    setCalculation({ node, tile, question:question ? tagZpd(question,save.zpd) : null, shownAt: performance.now() });
    setCalculationReward(null);
    setCalculationHint(question !== null && divisionEncounter(save.divMasteryByDan, question));
    setCalculationMiss(false);
  };

  const [diceModal, setDiceModal] = useState<SugorokuRollOutcome | null>(null);
  const [pieceAt, setPieceAt] = useState<SugorokuNodeId>(at);
  const [stepping, setStepping] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [medalsHold, setMedalsHold] = useState(0);

  const screenRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pieceRef = useRef<HTMLDivElement>(null);
  const pieceBodyRef = useRef<HTMLSpanElement>(null);
  const hopTlRef = useRef<gsap.core.Timeline | null>(null);
  const hopStartedAtRef = useRef(0);

  const outlook = wallModal !== null ? wallOutlook(save, wallModal, dan) : null;
  const wallEnemyHere = wallModal !== null ? wallEnemyId(dan, wallModal) : null;
  const wallEnemyMon = wallEnemyHere ? MONS[wallEnemyHere] : null;
  const isNushiModal = wallModal === NUSHI_TILE;
  const shadowBossModal = isNushiModal && save.party.includes(bossId);

  const scrollToNode = (id: SugorokuNodeId, smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    const pos = focusScrollOffset(layout, id);
    el.scrollTo({ left: pos.left, top: pos.top, behavior: smooth && !save.reducedFx ? 'smooth' : 'auto' });
  };

  // しま切替・画面復帰時に コマの位置と スクロールを 合わせる
  useEffect(() => {
    if (busy) return;
    setPieceAt(at);
    const pt = piecePoint(layout, at);
    if (pieceRef.current) {
      gsap.set(pieceRef.current, { left: pt.x - layout.pieceSize / 2, top: pt.y - layout.pieceSize });
    }
    const raf = requestAnimationFrame(() => scrollToNode(at, false));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dan, at, layout.scrollAxis, layout.boardW, layout.boardH]);

  useEffect(() => {
    return () => {
      hopTlRef.current?.kill();
    };
  }, []);

  const triggerShake = () => {
    if (save.reducedFx || !screenRef.current) return;
    gsap.fromTo(
      screenRef.current,
      { x: 0, y: 0 },
      { keyframes: { x: [0, -14, 12, -9, 6, -3, 0], y: [0, 9, -8, 5, -3, 2, 0], easeEach: 'none' }, duration: 0.34, ease: 'none' },
    );
  };

  const finishMove = (outcome: SugorokuRollOutcome) => {
    hopTlRef.current = null;
    setPieceAt(outcome.move.final);
    setStepping(null);
    setBusy(false);
    setMedalsHold(0);
    scrollToNode(outcome.move.final);

    const pt = stagePoint(pieceRef.current, 0.5, 0.45);
    const { event, move } = outcome;
    if (outcome.challengeEquipment) setNote(`🔥 ${shopItem(outcome.challengeEquipment.id)?.name} ゲット！`);
    if (outcome.challengeShard) setNote('🔥 🌈しんわの かけら +1');
    if (event.kind === 'treasure' && event.medals > 0) {
      if (pt) fx()?.stars(pt[0], pt[1], 18, 1.0, ['#ffd23f', '#ffffff', '#ff8fb4']);
      fx()?.confetti(40);
    } else if (event.kind === 'ally' && event.drop) {
      if (pt) fx()?.stars(pt[0], pt[1], 20, 1.1, ['#ffe066', '#ff8fb4', '#6ac6ff', '#ffffff']);
      fx()?.confetti(50);
    } else if (event.kind === 'powerup' || event.kind === 'extraDice') {
      if (pt) fx()?.stars(pt[0], pt[1], 16, 0.95, ['#ffe066', '#ffffff', '#c07bff']);
    }

    if (event.kind === 'calculation') {
      showCalculation(event.node, event.tile);
      return;
    }
    if (event.kind === 'wall') {
      if (event.stoppedEarly) setNote(`${sugorokuWallName(event.wall)}の かべで ストップ！`);
      setWallModal(event.wall);
      return;
    }
    if (event.kind === 'boss') {
      if (event.stoppedEarly) setNote('ぬしの まえで ストップ！');
      if (event.bossOpen) setWallModal(NUSHI_TILE);
      else setEventModal(outcome);
      return;
    }
    if (move.bouncedBack) {
      setNote('1マス もどった！（メダルや なかまは そのまま）');
    }
    setEventModal(outcome);
  };

  const startHop = (outcome: SugorokuRollOutcome) => {
    const pieceEl = pieceRef.current;
    const bodyEl = pieceBodyRef.current;
    const { path, final, bouncedBack } = outcome.move;
    if (!pieceEl || !bodyEl || path.length === 0) {
      finishMove(outcome);
      return;
    }

    const reduced = save.reducedFx;
    if (reduced) {
      const endPt = piecePoint(layout, final);
      gsap.set(pieceEl, { left: endPt.x - layout.pieceSize / 2, top: endPt.y - layout.pieceSize });
      finishMove(outcome);
      return;
    }

    const hopDur = 0.36;
    const jumpH = stage.portrait ? 48 : 56;
    const tl = gsap.timeline({ onComplete: () => finishMove(outcome) });
    hopTlRef.current = tl;
    hopStartedAtRef.current = performance.now();
    setStepping(path.length);

    path.forEach((nodeId, idx) => {
      const pt = piecePoint(layout, nodeId);
      const t = idx * hopDur;
      tl.to(pieceEl, { left: pt.x - layout.pieceSize / 2, top: pt.y - layout.pieceSize, duration: hopDur, ease: 'power1.inOut' }, t)
        .to(bodyEl, { y: -jumpH, scaleX: 0.92, scaleY: 1.08, duration: hopDur * 0.45, ease: 'power2.out' }, t)
        .to(bodyEl, { y: 0, scaleX: 1, scaleY: 1, duration: hopDur * 0.55, ease: 'power2.in' }, t + hopDur * 0.45)
        .call(
          () => {
            setPieceAt(nodeId);
            setStepping(path.length - 1 - idx);
            scrollToNode(nodeId);
            const p = stagePoint(pieceEl, 0.5, 0.8);
            if (p) fx()?.stars(p[0], p[1], 6, 0.55, ['#ffe066', '#ffffff', '#6ac6ff']);
          },
          [],
          t + hopDur,
        );
    });

    if (bouncedBack) {
      const backAt = path.length * hopDur + 0.18;
      const backPt = piecePoint(layout, final);
      tl.call(() => setStepping(null), [], path.length * hopDur + 0.02)
        .to(pieceEl, { left: backPt.x - layout.pieceSize / 2, top: backPt.y - layout.pieceSize, duration: 0.42, ease: 'power2.inOut' }, backAt)
        .to(bodyEl, { y: -34, rotation: -12, duration: 0.21, ease: 'power2.out', yoyo: true, repeat: 1 }, backAt)
        .set(bodyEl, { rotation: 0 }, backAt + 0.42)
        .call(
          () => {
            setPieceAt(final);
            scrollToNode(final);
          },
          [],
          backAt + 0.42,
        );
    }
  };

  const triggerRoll = (pickedBranch?: SugorokuBranch) => {
    if (busy) return;
    const outcome = rollSugorokuDice(pickedBranch ? { branch: pickedBranch } : undefined);
    if (!outcome) return;
    setBusy(true);
    setNote(null);
    setEventModal(null);
    if (outcome.event.kind === 'treasure' && outcome.event.medals > 0) setMedalsHold(outcome.event.medals);
    setDiceModal(outcome);
  };

  const onDiceButton = () => {
    if (busy) return;
    if (needBranch) {
      setBranchModal({ thenRoll: true });
      return;
    }
    triggerRoll();
  };

  const onAdventureButton = () => {
    if (busy) return;
    const node = SUGOROKU_MAP[at];
    const strong = node.kind === 'strongMoya';
    startBattle('adventure', {
      kind: 'quest',
      tile: node.tier ?? adventureTierForNode(at),
      ...(strong ? { strong: true } : {}),
    });
  };

  const onPickBranch = (branch: SugorokuBranch) => {
    chooseSugorokuBranch(branch);
    const shouldRoll = branchModal?.thenRoll === true && save.dice > 0 && blockedWall === null;
    setBranchModal(null);
    if (shouldRoll) triggerRoll(branch);
  };

  const onTile = (node: SugorokuNode) => {
    if (busy) {
      if (hopTlRef.current && performance.now() - hopStartedAtRef.current > 160) hopTlRef.current.progress(1);
      return;
    }
    if (node.kind === 'stones') return go('intro');
    const state = sugorokuNodeState(node, at, progress.sugorokuBranch, walls, progress.bossDefeated, openBoss);
    if (node.kind === 'boss') {
      if (state === 'ahead') {
        if (!walls.wall6) return setNote('おおモヤ②の かべを こえると ぬしと たたかえるよ！');
        if (at !== SUGOROKU_GOAL) return setNote('サイコロを ふって ぬしの マスまで すすもう！');
        return setNote(`あと ${9 - lit}もん おぼえると ぬしと たたかえるよ！`);
      }
      return setWallModal(NUSHI_TILE);
    }
    if (node.kind === 'moya' && node.wall) {
      if (state === 'now' || wallWon(progress, node.wall)) return setWallModal(node.wall);
      return setNote('サイコロを ふって おおモヤの マスまで すすもう！');
    }
    if (state === 'offBranch') return setNote('えらんだ みちでは ないよ');
    if (node.kind === 'strongMoya' && (state === 'now' || progress.bossDefeated)) {
      startBattle('adventure', { kind: 'quest', tile: node.tier ?? 4, strong: true });
      return;
    }
    if (progress.bossDefeated && (node.kind === 'adventure' || node.kind === 'moya')) {
      startBattle('adventure', { kind: 'quest', tile: node.tier ?? adventureTierForNode(node.id) });
      return;
    }
    const tile = calculationTile(node.id, save.sansuMode !== 'off', clearedDivisionDans.length > 0);
    if (state === 'now' && tile && !claimedSet.has(node.id)) return showCalculation(node.id, tile);
    if (state === 'now') {
      if (activeWall !== null) setWallModal(activeWall);
      else if (at === SUGOROKU_GOAL) {
        if (openBoss) setWallModal(NUSHI_TILE);
        else setNote(`あと ${9 - lit}もん おぼえると ぬしと たたかえるよ！`);
      } else if (needBranch) setBranchModal({ thenRoll: save.dice > 0 });
      else if (save.dice > 0) onDiceButton();
      else setNote('「ぼうけん（12もん）」で サイコロを ためよう！');
      return;
    }
    if (save.dice > 0) setNote('下の「サイコロを ふる！」で すすもう！');
    else setNote('「ぼうけん（12もん）」クリアで サイコロが もらえるよ！');
  };

  const box = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });
  const initialPt = piecePoint(layout, pieceAt);

  const mainMode = progress.bossDefeated && nextOpen
    ? 'nextIsland'
    : activeWall !== null
      ? 'wall'
      : at === SUGOROKU_GOAL && openBoss && !progress.bossDefeated
        ? 'boss'
        : save.dice > 0 && !progress.bossDefeated && at !== SUGOROKU_GOAL
          ? 'dice'
          : 'adventure';
  const previewTile = mainMode === 'boss' ? NUSHI_TILE : mainMode === 'wall' ? activeWall : null;
  const preview = previewTile === null ? null
    : outlook?.tile === previewTile ? outlook : wallOutlook(save, previewTile, dan);
  const previewPower = preview && `⭐ めやすパワー ${preview.recommendedPower} ／ チームパワー ${preview.power}`;

  return (
    <div className={`screen quest-screen quest-theme-${island.theme}`}>
      <div className="quest-shake" ref={screenRef}>
        <Backdrop variant="day" theme={island.theme} />
        <div className="quest-veil" aria-hidden="true" />

        <header className="home-head">
          <h1 className="home-title outlined">{island.name}</h1>
          <div className="quest-head-status">
            {progress.bossDefeated && <button className="btn btn-small" onClick={()=>useGame.getState().startIslandReplay(dan)}>入口から れんしゅう</button>}
            {sos && (
              <button className="btn btn-small sos-quest" onClick={() => startBattle('adventure', { kind: 'quest', tile: 1 })}>
                ⚡ SOS！ おたすけへ
              </button>
            )}
            <span className="quest-goal-pill">
              {progress.bossDefeated ? 'ぬし クリア！' : remainingSteps === 0 ? 'ぬしの まえ！' : `ぬしまで あと ${remainingSteps}マス`}
            </span>
            {save.powerUp && <span className="quest-powerup-pill">ひっさつOK!</span>}
          </div>
          <div className="quest-nav">
            <button className="btn btn-small quest-map" onClick={() => go('map')}>
              <IslandIcon size={stage.portrait ? 20 : 30} />
              しまえらび
            </button>
            <button className="btn btn-small quest-home" onClick={() => go('home')}>
              <HomeIcon size={stage.portrait ? 20 : 28} />
              ホーム
            </button>
          </div>
          <ShopMedals value={save.medals - medalsHold} />
        </header>

        {/* スクロール可能な すごろく盤面（data-scroll で タッチスクロールを 許可） */}
        <div
          className={`quest-board-scroll quest-board-${layout.scrollAxis}`}
          style={box(layout.viewport)}
          ref={scrollRef}
          data-scroll
          onPointerDown={() => {
            if (hopTlRef.current && performance.now() - hopStartedAtRef.current > 160) hopTlRef.current.progress(1);
          }}
        >
          <div className="quest-board-inner" style={{ width: layout.boardW, height: layout.boardH }}>
            <svg className="quest-road" viewBox={`0 0 ${layout.boardW} ${layout.boardH}`} width={layout.boardW} height={layout.boardH} aria-hidden="true">
              {SUGOROKU_EDGES.map((edge) => {
                const d = roadPath(layout.nodes[edge.from], layout.nodes[edge.to]);
                const fromStep = SUGOROKU_MAP[edge.from].step;
                const toStep = SUGOROKU_MAP[edge.to].step;
                const curStep = SUGOROKU_MAP[at].step;
                const branch = progress.sugorokuBranch;
                const off = edge.branch && branch && edge.branch !== branch;
                const walked = !off && toStep <= curStep && (fromStep < curStep || edge.to === at);
                const chosen = !!edge.branch && branch === edge.branch;
                const cls = off ? 'quest-road-off' : walked ? 'quest-road-walked' : chosen ? 'quest-road-chosen' : 'quest-road-ahead';
                return (
                  <g key={`${edge.from}-${edge.to}`} className={cls}>
                    <path className="quest-road-edge" d={d} />
                    <path className="quest-road-fill" d={d} />
                    <path className="quest-road-dots" d={d} />
                  </g>
                );
              })}
            </svg>

            {/* わかれみち標識 */}
            {(['safe', 'bold'] as const).map((bKey) => {
              const chosen = progress.sugorokuBranch === bKey;
              const off = !!progress.sugorokuBranch && !chosen;
              return (
                <button
                  key={bKey}
                  className={`quest-sign quest-sign-${bKey}${chosen ? ' quest-sign-on' : ''}${off ? ' quest-sign-off' : ''}${needBranch ? ' quest-sign-pulse' : ''}`}
                  style={box(layout.routeSigns[bKey])}
                  onClick={() => {
                    if (!canSwitchBranch) return setNote('わかれみちは もう とおりすぎたよ');
                    onPickBranch(bKey);
                  }}
                >
                  <span>{SUGOROKU_BRANCH_INFO[bKey].short}</span>
                </button>
              );
            })}

            {/* 全18マス（奥の y から 先に 描画） */}
            {SUGOROKU_BOARD.slice()
              .sort((a, b) => layout.nodes[a.id].y - layout.nodes[b.id].y)
              .map((node) => {
                const state = sugorokuNodeState(node, at, progress.sugorokuBranch, walls, progress.bossDefeated, openBoss);
                const boss = node.kind === 'boss';
                const here = node.id === pieceAt;
                const b = tileBox(layout, node.id, here);
                const claimed = claimedSet.has(node.id);
                const tile = calculationTile(node.id, save.sansuMode !== 'off', clearedDivisionDans.length > 0);
                const wallTileHere = node.wall ?? null;
                const rank = wallTileHere ? wallRank(dan, wallTileHere) :
                  node.kind === 'strongMoya' ? questRank(dan, node.tier ?? 4, true) : null;
                const tileRevenge = wallTileHere !== null && !wallWon(progress, wallTileHere) && wallLosses(progress, wallTileHere) > 0;
                const tone = boss
                  ? `boss-${state === 'offBranch' ? 'ahead' : state}`
                  : state === 'done'
                    ? 'done'
                    : state === 'now'
                      ? `${node.kind}-now`
                      : `${node.kind}-ahead`;

                return (
                  <button
                    key={node.id}
                    className={`quest-tile${tile ? ' quest-tile-calculation' : ''} quest-tile-${node.kind} quest-tile-${state}${here ? ' quest-tile-here' : ''}${claimed ? ' quest-tile-claimed' : ''}`}
                    style={box(b)}
                    onClick={() => onTile(node)}
                    aria-label={nodeAriaLabel(tile ? { ...node, label: CALCULATION_TILE_LABELS[tile] } : node, state, MONS[bossId].name)
                      + (rank ? `、モヤつよさ ★${rank.stars}` : '')}
                  >
                    {state === 'now' && !busy && (
                      <span
                        className="quest-ring"
                        style={{ width: (boss ? layout.bossTileW : layout.tileW) + 22, height: layout.tileH + 18 }}
                        aria-hidden="true"
                      />
                    )}
                    <svg className={`quest-disc quest-disc-${tone}`} viewBox={`0 0 ${boss ? layout.bossTileW : layout.tileW} ${layout.tileH + TILE_DEPTH}`} width={boss ? layout.bossTileW : layout.tileW} height={layout.tileH + TILE_DEPTH} aria-hidden="true">
                      <ellipse
                        className="quest-disc-side"
                        cx={(boss ? layout.bossTileW : layout.tileW) / 2}
                        cy={layout.tileH / 2 + TILE_DEPTH - 2}
                        rx={(boss ? layout.bossTileW : layout.tileW) / 2 - 3}
                        ry={layout.tileH / 2 - 3}
                      />
                      <ellipse
                        className="quest-disc-top"
                        cx={(boss ? layout.bossTileW : layout.tileW) / 2}
                        cy={layout.tileH / 2}
                        rx={(boss ? layout.bossTileW : layout.tileW) / 2 - 3}
                        ry={layout.tileH / 2 - 3}
                      />
                      <ellipse
                        className="quest-disc-shine"
                        cx={(boss ? layout.bossTileW : layout.tileW) / 2}
                        cy={layout.tileH / 2 - 2}
                        rx={(boss ? layout.bossTileW : layout.tileW) / 2 - 14}
                        ry={layout.tileH / 2 - 10}
                      />
                    </svg>

                    {boss ? (
                      <span className="quest-boss" style={{ bottom: layout.tileH / 2 + TILE_DEPTH + BADGE_DROP - 8 }}>
                        <Mon id={bossId} size={layout.bossSize} silhouette={state === 'ahead'} gems={state === 'ahead' ? undefined : 9} bob={state !== 'ahead'} />
                        {state === 'ahead' && (
                          <span className="quest-boss-fog" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                          </span>
                        )}
                        {state === 'done' && (
                          <span className="quest-boss-crown">
                            <CrownIcon size={Math.round(layout.bossSize * 0.26)} />
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className={`quest-prop${here ? ' quest-prop-side' : ''}`} style={{ bottom: layout.tileH / 2 + TILE_DEPTH + BADGE_DROP - 4 }}>
                        {tile === 'calculationChest' ? <ChestIcon size={layout.propSize} /> : tile
                          ? <span className="quest-calculation-sign" aria-hidden="true">{tile === 'plus' ? '+' : tile === 'division' ? '÷' : '−'}</span>
                          : renderNodeProp(node, state, here, layout.propSize, claimed)}
                      </span>
                    )}

                    {node.kind === 'moya' && state !== 'done' && <span className="quest-wall-tag">ストップ</span>}
                    {tileRevenge && <span className="quest-revenge-tag">リベンジ</span>}
                    <span className="quest-badge">
                      {rank && <EnemyStarBadge stars={rank.stars} compact />}
                      {boss ? (
                        'ぬし'
                      ) : state === 'done' && node.kind !== 'stones' ? (
                        <>
                          <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
                            <path d="M12 2 L15 8.800 L22.300 9.600 L16.800 14.500 L18.400 21.700 L12 18 L5.600 21.700 L7.200 14.500 L1.700 9.600 L9 8.800 Z" fill="#ffd23f" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
                          </svg>
                          {tile ? CALCULATION_TILE_LABELS[tile] : node.label}
                        </>
                      ) : (
                        tile ? CALCULATION_TILE_LABELS[tile] : node.label
                      )}
                    </span>
                  </button>
                );
              })}

            {/* コマ（あいぼう） */}
            <div
              className="quest-piece"
              ref={pieceRef}
              style={{ left: initialPt.x - layout.pieceSize / 2, top: initialPt.y - layout.pieceSize, width: layout.pieceSize, height: layout.pieceSize }}
            >
              <span className="quest-piece-body" ref={pieceBodyRef}>
                <Mon id={partnerId} equipment={save.shop.equipment} size={layout.pieceSize} bob={!busy} />
              </span>
              {stepping !== null && stepping > 0 && <span className="quest-step-bubble">あと {stepping}</span>}
              {!busy && !progress.bossDefeated && (
                <span className="quest-tap">
                  {activeWall !== null ? 'かべ！' : needBranch ? 'わかれみち！' : at === SUGOROKU_GOAL ? (openBoss ? 'ぬし！' : 'あとすこし') : 'ここ！'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 右上のカメラ補助ボタン */}
        <div className="quest-cam-btns" style={{ top: layout.viewport.y + 10 }}>
          <button className="btn btn-small quest-cam-btn" onClick={() => scrollToNode(at)}>
            いまここ
          </button>
          <button className="btn btn-small quest-cam-btn" onClick={() => scrollToNode(SUGOROKU_GOAL)}>
            ぬしを見る
          </button>
        </div>

        {/* とおりすがりヒント */}
        {note && (
          <p key={note} className="quest-toast" style={{ bottom: layout.dock.h + 24 }} onAnimationEnd={() => setNote(null)}>
            {note}
          </p>
        )}

        {/* 下部アクションドック */}
        <div className="quest-dock" style={box(layout.dock)}>
          <div className="quest-dice-counter" aria-label={`サイコロ ${save.dice}かい`}>
            <DiceIcon size={stage.portrait ? 28 : 40} />
            <div>
              <span className="quest-dice-label">サイコロ</span>
              <b className="quest-dice-count">×{save.dice}</b>
            </div>
          </div>

          {mainMode === 'nextIsland' && (
            <button className="btn btn-primary quest-main-btn btn-ready" onClick={() => go('map')} disabled={busy}>
              <span className="quest-main-text">
                <span className="btn-main">つぎの しまへ いこう！</span>
                <span className="btn-sub">あたらしい しまが ひらいたよ</span>
              </span>
            </button>
          )}
          {mainMode === 'wall' && activeWall !== null && (
            <button className="btn btn-primary quest-main-btn quest-wall-btn btn-ready" onClick={() => setWallModal(activeWall)} disabled={busy}>
              <span className="quest-main-text">
                <span className="btn-main">{sugorokuWallName(activeWall)}に ちょうせん！</span>
                <span className="btn-sub">{previewPower}</span>
              </span>
            </button>
          )}
          {mainMode === 'boss' && (
            <button className="btn btn-primary quest-main-btn quest-wall-btn btn-ready" onClick={() => setWallModal(NUSHI_TILE)} disabled={busy}>
              <span className="quest-main-text">
                <span className="btn-main">ぬしに ちょうせん！</span>
                <span className="btn-sub">{previewPower}</span>
              </span>
            </button>
          )}
          {mainMode === 'dice' && (
            <HapticButton reduced={save.reducedFx} className="btn btn-primary quest-main-btn btn-ready" onClick={onDiceButton} disabled={busy}>
              <DiceIcon size={stage.portrait ? 30 : 42} />
              <span className="quest-main-text">
                <span className="btn-main">サイコロを ふる！</span>
                <span className="btn-sub">{needBranch ? 'まず みちを えらぼう！' : `1〜3が 出るよ（のこり ${save.dice}かい）`}</span>
              </span>
            </HapticButton>
          )}
          {mainMode === 'adventure' && (
            <button className="btn btn-primary quest-main-btn btn-ready" onClick={onAdventureButton} disabled={busy}>
              <AdventureIcon size={stage.portrait ? 30 : 42} />
              <span className="quest-main-text">
                <span className="btn-main">{sos ? '⚡ おたすけ ぼうけん' : cruise ? 'おさらいクルーズ' : 'ぼうけん（12もん）'}</span>
                <span className="btn-sub">
                  {at === SUGOROKU_GOAL && !openBoss ? `あと ${9 - lit}もん おぼえると ぬし解放！` : 'クリアで サイコロ+1 ／ ノーミスで +2！'}
                </span>
              </span>
              {dailyOpen && <DailyCapsule fog size={stage.portrait ? 38 : 44} />}
            </button>
          )}

          {mainMode !== 'adventure' && (
            <button className="btn quest-sub-btn" onClick={onAdventureButton} disabled={busy}>
              <AdventureIcon size={stage.portrait ? 22 : 30} />
              <span>
                <b>{sos ? '⚡ おたすけ ぼうけん' : cruise ? 'おさらいクルーズ' : 'ぼうけん'}</b>
                <small>{stage.portrait ? 'サイコロ+1〜2' : '12もんで サイコロ+1〜2'}</small>
              </span>
              {dailyOpen && <DailyCapsule fog size={stage.portrait ? 26 : 34} />}
            </button>
          )}
        </div>
      </div>

      {/* 3Dサイコロ演出モーダル */}
      {diceModal && (
        <DiceOverlay
          target={diceModal.move.stepsRolled as 1 | 2 | 3}
          reduced={save.reducedFx}
          onImpact={triggerShake}
          onComplete={() => {
            const outcome = diceModal;
            setDiceModal(null);
            startHop(outcome);
          }}
        />
      )}

      {/* わかれみち選択モーダル */}
      {branchModal && (
        <div className="overlay branch-overlay" onClick={() => setBranchModal(null)}>
          <div className="dialog branch-dialog" onClick={(e) => e.stopPropagation()}>
            <p className="dialog-title branch-title">どっちの みちに すすむ？</p>
            <p className="branch-sub">おおモヤ①を こえたよ！ すきな ルートを えらぼう！</p>
            <div className="branch-cards">
              <HapticButton reduced={save.reducedFx} className="branch-card branch-card-safe" onClick={() => onPickBranch('safe')}>
                <span className="branch-card-icons">
                  <ChestIcon size={44} />
                  <SpecialIcon size={40} />
                  <EggIcon size={42} />
                </span>
                <b>{SUGOROKU_BRANCH_INFO.safe.title}</b>
                <EnemyStarBadge stars={questRank(dan, 1).stars} compact />
                <span>{SUGOROKU_BRANCH_INFO.safe.desc}</span>
              </HapticButton>
              <HapticButton reduced={save.reducedFx} className="branch-card branch-card-bold" onClick={() => onPickBranch('bold')}>
                <span className="branch-card-icons">
                  <StormMoyaIcon size={44} />
                  <EggIcon size={42} />
                  <ChestIcon size={44} />
                </span>
                <b>{SUGOROKU_BRANCH_INFO.bold.title}</b>
                <EnemyStarBadge stars={questRank(dan, 4, true).stars} compact />
                <span>🔥 チャレンジャーほし +2</span>
                <span>{SUGOROKU_BRANCH_INFO.bold.desc}</span>
              </HapticButton>
            </div>
            <button className="btn btn-small branch-cancel" onClick={() => setBranchModal(null)}>
              あとで えらぶ
            </button>
          </div>
        </div>
      )}

      {calculation && (
        <div className="overlay event-overlay" onClick={() => setCalculation(null)}>
          <div className="dialog event-dialog calculation-dialog" onClick={(e) => e.stopPropagation()}>
            <p className="dialog-title">{CALCULATION_TILE_LABELS[calculation.tile]}</p>
            {calculation.question && calculationReward === null ? (() => {
              const q = calculation.question;
              return (
                <>
                  {promptCue(q) && <p>{promptCue(q)}</p>}
                  <p className="calculation-equation">{inverseDiv(q) ? q.b+' × ？ = '+q.a : q.a+' '+questionSymbol(q.op)+' '+q.b+' = ？'}</p>
                  {calculationHint && (q.op === 'div' ? <ShareDiagram question={q} /> : <TenBundleDiagram question={q} dan={dan} />)}
                  <div className="calculation-choices">
                    {q.choices.map((choice) => (
                      <button key={choice} className="btn btn-primary" onClick={() => {
                        if (choice !== q.answer) {
                          setCalculationMiss(true);
                          setCalculationHint(true);
                          return;
                        }
                        setCalculationReward(claimCalculation(calculation.node, {
                          op: q.op, level: q.level, b: q.b, firstTryCorrect: !calculationMiss, usedHint: calculationHint,
                          elapsedMs: performance.now() - calculation.shownAt,
                        }, q));
                      }}>{choice}</button>
                    ))}
                  </div>
                  {calculationMiss && <p className="event-desc">ずを みて もういちど！</p>}
                  {!calculationHint && <button className="btn btn-small" onClick={() => setCalculationHint(true)}>ヒント</button>}
                </>
              );
            })() : <p className="event-desc">{calculationReward ? `せいかい！ メダル +${calculationReward}` : 'もう メダルを もらったよ！'}</p>}
            <button className="btn btn-small" onClick={() => setCalculation(null)}>とじる</button>
          </div>
        </div>
      )}

      {/* 着地イベントモーダル */}
      {eventModal && (
        <div className="overlay event-overlay" onClick={() => setEventModal(null)}>
          <div className={`dialog event-dialog event-dialog-${eventModal.event.kind}`} onClick={(e) => e.stopPropagation()}>
            {eventModal.challengeEquipment && <p className="challenge-reward">🔥 {shopItem(eventModal.challengeEquipment.id)?.name} ゲット！</p>}
            {eventModal.challengeShard && <p className="challenge-reward">🔥 🌈しんわの かけら +1</p>}
            {eventModal.event.kind === 'treasure' && (
              <>
                <div className="event-art">
                  <ChestIcon size={86} />
                </div>
                <p className="dialog-title">
{eventModal.event.alreadyClaimed ? 'あいた たからばこ！' : 'たからばこ を みつけた！'}</p>
                <p className="event-desc">
                  {eventModal.event.medals > 0 ? (
                    <span className="event-reward-pill">
                      <MedalIcon size={28} /> メダル +{eventModal.event.medals}！
                    </span>
                  ) : (
                    'この しまの たからばこは もう とったよ！'
                  )}
                </p>
                <button className="btn btn-primary btn-big" onClick={() => setEventModal(null)}>
                  やったね！
                </button>
              </>
            )}

            {eventModal.event.kind === 'ally' && (
              <>
                <div className="event-art">
                  {eventModal.event.drop ? (
                    <Mon id={eventModal.event.drop.id} size={116} bob />
                  ) : (
                    <EggIcon size={86} />
                  )}
                </div>
                <p className="dialog-title">
                  {eventModal.event.drop
                    ? `${MONS[eventModal.event.drop.id].name}が なかまに！`
                    : 'なかまの たまご マス！'}
                </p>
                {eventModal.event.drop ? (
                  <>
                    <div className="event-mon-meta">
                      <RarityStars rarity={rarityOf(eventModal.event.drop.id)} size={22} />
                      <span className={`event-tag${eventModal.event.drop.isNew ? ' event-tag-new' : ''}`}>
                        {eventModal.event.drop.isNew ? 'NEW!' : `いま ${eventModal.event.drop.count}ひき`}
                      </span>
                    </div>
                    <p className="event-desc">「なかま」や「がったい」で いっしょに たたかえるよ！</p>
                  </>
                ) : (
                  <p className="event-desc">この しまの なかまマスは もう とったよ！</p>
                )}
                <button className="btn btn-primary btn-big" onClick={() => setEventModal(null)}>
                  やったね！
                </button>
              </>
            )}

            {eventModal.event.kind === 'powerup' && (
              <>
                <div className="event-art">
                  <SpecialIcon size={86} />
                </div>
                <p className="dialog-title">パワーアップ！</p>
                <p className="event-desc">つぎの バトルは さいしょから <b>ひっさつゲージ まんたん！</b></p>
                <button className="btn btn-primary btn-big" onClick={() => setEventModal(null)}>
                  すごい！
                </button>
              </>
            )}

            {eventModal.event.kind === 'extraDice' && (
              <>
                <div className="event-art">
                  <RocketIcon size={86} />
                </div>
                <p className="dialog-title">{eventModal.event.added > 0 ? 'もう1かい！' : 'ロケット マス！'}</p>
                <p className="event-desc">
                  {eventModal.event.added > 0 ? 'ラッキー！ サイコロを もう 1かい ふれるよ！' : 'この マスの ボーナスは もう もらったよ！'}
                </p>
                <button className="btn btn-primary btn-big" onClick={() => setEventModal(null)}>
                  やったね！
                </button>
              </>
            )}

            {eventModal.event.kind === 'strongMoya' && (
              <>
                <div className="event-art">
                  <StormMoyaIcon size={86} />
                </div>
                <p className="dialog-title">つよいモヤが あらわれた！</p>
                <p className="event-desc">
                  ちょっと つよい てきと 12もん しょうぶ！
                  <br />
                  {sos ? `⚡ おたすけ クリアで メダル ${SOS_MEDAL_CAP}まい！` : cruise ? `おさらいクルーズ・メダルは ${adventureMedalCap(false, true)}まいまで！` : 'クリアで メダルの チャンス＆サイコロ！'}
                </p>
                <div className="dialog-buttons">
                  <button
                    className="btn btn-primary btn-big"
                    onClick={() => {
                      const tier = eventModal.event.kind === 'strongMoya' ? eventModal.event.tier : 4;
                      setEventModal(null);
                      startBattle('adventure', { kind: 'quest', tile: tier, strong: true });
                    }}
                  >
                    バトルへ（12もん）！
                  </button>
                  <button className="btn" onClick={() => setEventModal(null)}>
                    あとで
                  </button>
                </div>
              </>
            )}

            {eventModal.event.kind === 'back' && (
              <>
                <div className="event-art">
                  <SwirlIcon size={86} />
                </div>
                <p className="dialog-title">ぐるぐる〜！ 1マス もどる！</p>
                <p className="event-desc">メダルも なかまも ぜんぶ そのまま！ あんしんして つぎへ すすもう！</p>
                <button className="btn btn-primary btn-big" onClick={() => setEventModal(null)}>
                  つぎへ！
                </button>
              </>
            )}

            {eventModal.event.kind === 'adventure' && (
              <>
                <div className="event-art">
                  <AdventureIcon size={86} />
                </div>
                <p className="dialog-title">ぼうけん マスに とまった！</p>
                <p className="event-desc">12もん バトルで メダルと サイコロを ゲットしよう！</p>
                <div className="dialog-buttons">
                  <button
                    className="btn btn-primary btn-big"
                    onClick={() => {
                      const tier = eventModal.event.kind === 'adventure' ? eventModal.event.tier : 4;
                      setEventModal(null);
                      startBattle('adventure', { kind: 'quest', tile: tier });
                    }}
                  >
                    ぼうけん（12もん）！
                  </button>
                  <button className="btn" onClick={() => setEventModal(null)}>
                    マップに もどる
                  </button>
                </div>
              </>
            )}

            {eventModal.event.kind === 'boss' && (
              <>
                <div className="event-art">
                  <Mon id={bossId} size={116} silhouette gems={9} />
                </div>
                <p className="dialog-title">ぬしの まえに とうちゃく！</p>
                <p className="event-desc">
                  あと <b>{Math.max(1, 9 - lit)}もん</b> おぼえると ぬしと たたかえるよ！
                  <br />
                  「ぼうけん（12もん）」で ほうせきを 光らせよう！
                </p>
                <div className="dialog-buttons">
                  <button
                    className="btn btn-primary btn-big"
                    onClick={() => {
                      setEventModal(null);
                      startBattle('adventure', { kind: 'quest', tile: adventureTierForNode(at) });
                    }}
                  >
                    ぼうけん（12もん）！
                  </button>
                  <button className="btn" onClick={() => setEventModal(null)}>
                    とじる
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* かべの 予報モーダル（おおモヤ①・おおモヤ②・ぬし） */}
      {wallModal !== null && outlook && wallEnemyHere && wallEnemyMon && (
        <div className="overlay wall-overlay" onClick={() => setWallModal(null)}>
          <div className="dialog wall-dialog" role="dialog" aria-modal="true" aria-labelledby="wall-dialog-title" onClick={(e) => e.stopPropagation()}>
            <div className="wall-dialog-top">
              <div className="wall-dialog-art">
                <Mon id={wallEnemyHere} size={stage.portrait ? 104 : 126} gems={isNushiModal ? 9 : undefined} shiny={shadowBossModal} bob />
              </div>
              <div className="wall-dialog-meta">
                <p id="wall-dialog-title" className="dialog-title wall-dialog-title">
                  {isNushiModal ? `ぬしの ${wallEnemyMon.name}に ちょうせん！` : `${wallModal === 3 ? 'おおモヤ①' : 'おおモヤ②'}の かべ！`}
                </p>
                <p className="wall-dialog-enemy">
                  <span>{shadowBossModal ? `モヤ${wallEnemyMon.name}` : wallEnemyMon.name}</span>
                  <TypeBadge type={wallEnemyMon.type} />
                  <EnemyStarBadge stars={wallRank(dan, wallModal).stars} compact />
                  <span className="wall-hp-pill">モヤ {outlook.enemy.hp}</span>
                  {outlook.minions.length > 0 && (
                    <span className="wall-minions-pill">＋おとも {outlook.minions.length}たい</span>
                  )}
                  {outlook.revenge > 0 && <span className="wall-revenge-pill">リベンジ −{outlook.revenge}%！</span>}
                  {save.wallThrill && <span className="wall-thrill-pill">スリル ON</span>}
                </p>
                {outlook.minions.length > 0 && (
                  <div className="wall-dialog-minions">
                    {outlook.minions.map((m, idx) => (
                      <span key={`${m.id}-${idx}`} className="wall-minion-chip">
                        {m.id && <Mon id={m.id} size={22} />}
                        <span>{m.id ? MONS[m.id]?.name : 'おとも'}</span>
                        <span className="wall-minion-hp">HP {m.hp}</span>
                      </span>
                    ))}
                  </div>
                )}
                <p className="wall-dialog-rule">
                  {isNushiModal ? `さいだい ${NUSHI_MAX_QUESTIONS}もん！ 2しゅうめは ほんきモード！` : '9もん までに モヤを 0 に できたら かち！'}
                </p>
                {!outlook.won && (
                  <p className="wall-dialog-reward">
                    はじめて かつと：{' '}
                    <b>
                      {WALL_REWARD[wallModal].mon ? `${wallEnemyMon.name}（★2）＋ ` : ''}
                      メダル {wallMedals(wallModal, true, true, 0, 9)}〜{wallMedals(wallModal, true, true, 9, 9)}まい
                    </b>
                  </p>
                )}
              </div>
            </div>

            <div className={`wall-forecast wall-forecast-${outlook.forecast.level}`}>
              <div className="wall-forecast-head">
                <span className="wall-forecast-kicker">かべの 予報</span>
                <b className="wall-forecast-label">{FORECAST_LABEL[outlook.forecast.level]}</b>
              </div>
              <PowerComparison recommended={outlook.recommendedPower} power={outlook.power} />
              {outlook.tile === NUSHI_TILE ? (
                <p className="wall-forecast-reason">
                  まもり {outlook.missingGuards.length ? `${outlook.missingGuards.join('・')}で ガード` : outlook.forecast.guard ? 'ガード OK' : 'げんきを たもとう'}
                  <br />ちから {outlook.forecast.ratio >= 1 ? 'けずりきれそう！' : 'だいひっさつで けずろう！'}
                  {outlook.cheer && <><br />{outlook.cheer === 'hp' ? 'おうえんバリア' : 'おうえんゲージ +2'}</>}
                </p>
              ) : <p className="wall-forecast-reason">{outlook.reason}</p>}
              <div className="wall-party-strip" aria-label="いまの パーティ">
                <div className="wall-party-mon">
                  <Mon id={partnerId} equipment={save.shop.equipment} size={stage.portrait ? 48 : 56} />
                  {matchup(partnerType, outlook.enemy.type) !== 'even' && (
                    <span className={`wall-party-mark wall-party-mark-${matchup(partnerType, outlook.enemy.type)}`}>
                      {MATCHUP_MARK[matchup(partnerType, outlook.enemy.type)]}
                    </span>
                  )}
                </div>
                {Array.from({ length: PARTY_SIZE }, (_, slot) => {
                  const id = partyList[slot];
                  if (!id) {
                    return (
                      <div key={slot} className="wall-party-mon wall-party-empty" aria-label="あき">
                        <span>＋</span>
                      </div>
                    );
                  }
                  const m = matchup(typeOf(id), outlook.enemy.type);
                  return (
                    <div key={id} className="wall-party-mon">
                      <Mon id={id} size={stage.portrait ? 48 : 56} shiny={!!save.collection[id]?.shiny} />
                      {m !== 'even' && <span className={`wall-party-mark wall-party-mark-${m}`}>{MATCHUP_MARK[m]}</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="wall-dialog-buttons">
              <button
                className={`btn btn-primary btn-big${outlook.forecast.level !== 'hard' ? ' btn-ready' : ''}`}
                onClick={() => {
                  const target = wallModal;
                  setWallModal(null);
                  startBattle('boss', { kind: 'wall', tile: target });
                }}
              >
                ちょうせん！
              </button>
              <button
                className="btn btn-party btn-big"
                onClick={() => {
                  setWallModal(null);
                  go('party');
                }}
              >
                なかま・がったい
              </button>
              {shopOpen(save.stages, save.shop) && <button className="btn btn-party btn-big" onClick={() => go('shop')}>おみせ</button>}
              <button className="btn btn-small wall-dialog-back" onClick={() => setWallModal(null)}>
                もどる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
