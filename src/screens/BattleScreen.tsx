import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BlockDiagram } from '../components/BlockDiagram';
import { Backdrop, MedalCounter, RarityStars, ShieldIcon, TypeBadge } from '../components/ui';
import { BOSS_ID, MONS, partnerMonId, rarityOf, TYPE_COLOR, WILD_IDS, type SkillKind } from '../data/monsters';
import {
  answer,
  createBattle,
  currentQuestion,
  feverLength,
  markHint,
  totalQuestions,
  type BattleState,
  type HitEvent,
  type MissEvent,
} from '../engine/battle';
import { needsAutoHint } from '../engine/mastery';
import { allyMove, assistSlot, CHEERS, PARTY_SIZE, partyPerks, pickEnemies, skillOwners } from '../engine/party';
import { ANSWER_LOCK_MS, isAnswerLocked, reshuffleChoices } from '../engine/questions';
import { pick } from '../engine/rng';
import { BATTLES_PER_SESSION, buildAdventure, buildBoss } from '../engine/session';
import type { Question, QuestionResult } from '../engine/types';
import { fx } from '../fx/particles';
import { battleLayout } from '../layout/battleLayout';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

type Phase = 'enter' | 'ask' | 'anim' | 'teach' | 'leave';

/** 演出の長さ（秒）。正解の演出は 1.2 秒ちょうどで終わる。 */
const HIT_SECONDS = 1.2;
const HITSTOP = 0.08;
const IMPACT_AT = 0.14;
const RELEASE_AT = IMPACT_AT + HITSTOP;
/** 答えたタップで演出を飛ばしてしまわないための猶予（ミリ秒）。 */
const SKIP_GRACE_MS = 160;
/** ★3 スーパーレアの こうげきに まざる にじ色。 */
const RAINBOW = ['#ff7aa8', '#ffb347', '#ffe066', '#7bd86a', '#6ac6ff', '#c9a7ff'];

/** なかまの ふきだし。cheer: おうえん / skill: とくいわざ / super: ★3の とくいわざ（カットイン） */
interface Callout {
  key: number;
  slot: number;
  text: string;
  variant: 'cheer' | 'skill' | 'super';
}

export function BattleScreen() {
  const mode = useGame((s) => s.battleMode);
  const completeBattle = useGame((s) => s.completeBattle);
  const go = useGame((s) => s.go);
  const [save] = useState(() => useGame.getState().save); // はじまった時点のセーブ
  const reduced = save.reducedFx;
  const isBoss = mode === 'boss';
  const stage = useStage();

  // なかま（あいぼうの足もとに ならぶ2体）。数字は変えず、とくいわざだけ もちこむ
  const [allies] = useState<string[]>(() => (save.party ?? []).filter((id) => MONS[id]).slice(0, PARTY_SIZE));
  const [initial] = useState<BattleState>(() =>
    createBattle(mode, isBoss ? buildBoss(Math.random) : buildAdventure(save.mastery, Math.random), partyPerks(allies)),
  );
  // パーティにいる子は てきに ならない
  const [enemyIds] = useState<string[]>(() => (isBoss ? [BOSS_ID] : pickEnemies(Math.random, WILD_IDS, allies, BATTLES_PER_SESSION)));
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);

  const battleRef = useRef<BattleState>(initial);
  const phaseRef = useRef<Phase>('enter');
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const animStartRef = useRef(0);
  const shownAtRef = useRef(0);
  const startedAtRef = useRef(performance.now());
  const finishedRef = useRef(false);
  const timers = useRef<number[]>([]);
  const hpProxy = useRef({ v: initial.enemies[0].hp });

  const shakeRef = useRef<HTMLDivElement>(null);
  const partnerRef = useRef<HTMLDivElement>(null);
  const enemyRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const dmgRef = useRef<HTMLDivElement>(null);
  const dodgeRef = useRef<HTMLDivElement>(null);
  const missRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const allyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const calloutKey = useRef(0);

  const [phase, setPhaseState] = useState<Phase>('enter');
  const [enemyIdx, setEnemyIdx] = useState(0);
  const [hp, setHp] = useState(initial.enemies[0].hp);
  const [q, setQ] = useState<Question>(() => currentQuestion(initial));
  const [qKey, setQKey] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [labels, setLabels] = useState(false);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [pop, setPop] = useState({ word: '', damage: 0 });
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
  const [guardsLeft, setGuardsLeft] = useState(initial.guardsLeft);
  const [guardFlash, setGuardFlash] = useState(0);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const enemyId = enemyIds[enemyIdx];
  const enemyMon = MONS[enemyId];
  // 向き（よこ・たて）ごとの配置。よこむきは これまでの固定値そのまま
  const L = battleLayout(stage, isBoss, q.choices.length);
  const { enemySize, enemyBox } = L;
  const enemyCenter: [number, number] = [enemyBox.left + enemySize / 2, enemyBox.top + enemySize / 2];
  const maxHp = initial.enemies[enemyIdx].maxHp;
  const total = totalQuestions(initial);

  const allyEls = () => allies.map((_, i) => allyRefs.current[i]).filter((el): el is HTMLDivElement => !!el);
  const allyCenter = (slot: number): [number, number] => [L.allyBoxes[slot].left + L.allySize / 2, L.allyBoxes[slot].top + L.allySize / 2];
  /** なかまが てきに とびかかる きょり。 */
  const allyRush = (slot: number) => ({
    x: enemyBox.left + enemySize * 0.22 - (L.allyBoxes[slot].left + L.allySize),
    y: enemyBox.top + enemySize * (0.5 + 0.22 * slot) - (L.allyBoxes[slot].top + L.allySize / 2),
  });

  const say = (slot: number, text: string, variant: Callout['variant']) => {
    calloutKey.current += 1;
    setCallout({ key: calloutKey.current, slot, text, variant });
  };

  /** とくいわざが はたらいた時の ふきだし。★3 の子は にじ色のカットイン。 */
  const saySkill = (kind: SkillKind, text: string) => {
    const owner = skillOwners(allies, kind)[0];
    if (!owner) return;
    say(allies.indexOf(owner), text, rarityOf(owner) === 3 ? 'super' : 'skill');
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
      const auto = !isBoss && needsAutoHint(save.mastery[question.b]);
      if (auto) s = markHint(s);
      battleRef.current = s;
      setHintOpen(auto);
      setLabels(false);
    }
    setCallout((c) => (c?.variant === 'cheer' ? null : c));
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
    const name = MONS[enemyIds[state.enemyIndex]].name;
    setPhase('enter');
    const rarity = rarityOf(enemyIds[state.enemyIndex]);
    const kind = rarity === 3 ? 'でんせつの' : rarity === 2 ? 'レアな' : 'やせいの';
    setBanner(isBoss ? `5のしまの ぬし ${name}！` : `${kind} ${name}が あらわれた！`);
    const E = enemyRef.current;
    const Bn = bannerRef.current;
    const tl = gsap.timeline({ onComplete: () => startQuestion(state) });
    tl.set(E, { x: L.enterX, y: 0, opacity: 0, rotation: 0, scaleX: 1, scaleY: 1 }, 0)
      .to(E, { x: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' }, 0.05)
      .fromTo(Bn, { opacity: 0, y: 18, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: 'back.out(2)' }, 0.1)
      .to(Bn, { opacity: 0, duration: 0.15 }, isBoss ? 1.3 : 0.95);
    run(tl);
  };

  /* ───── 正解: 無音の「気持ちいい」演出（1.2秒・タップでスキップ） ───── */
  const playHit = (event: HitEvent, state: BattleState) => {
    setPop({ word: event.word, damage: event.damage });
    const P = partnerRef.current;
    const E = enemyRef.current;
    const S = shakeRef.current;
    const W = wordRef.current;
    const Dm = dmgRef.current;
    const [ex, ey] = enemyCenter;
    const power = event.enemyDefeated ? 1.5 : event.fever || event.combo >= 5 ? 1.25 : event.combo >= 3 ? 1.1 : 1;
    const starCount = event.enemyDefeated ? 20 : event.combo >= 3 ? 16 : 12;
    const wordScale = Math.min(power, L.wordScaleMax);
    // メダルあつめの おまけは、モヤが はれる演出のほうで 見せる
    const ownMedals = event.medals - event.allyMedals;
    const move = allyMove(event);

    const tl = gsap.timeline({ onComplete: () => afterHit(event, state) });
    // なかまの連携（数字なし・時間は足さない）: 小ジャンプ / 1体追撃 / 全員集合
    allies.forEach((id, i) => {
      const el = allyRefs.current[i];
      if (!el) return;
      const [ax, ay] = allyCenter(i);
      const color = TYPE_COLOR[MONS[id].type];
      const legend = rarityOf(id) === 3;
      const dash = move === 'allin' || (move === 'assist' && i === assistSlot(event.combo, allies.length));
      if (dash) {
        // あいぼうの 30ms あとに とびだし、ヒットストップの中で着弾する
        const start = 0.03 + i * 0.03;
        const rush = allyRush(i);
        tl.to(el, { x: rush.x, y: rush.y, scaleX: 1.12, scaleY: 0.9, duration: IMPACT_AT, ease: 'power2.in' }, start)
          .call(
            () => {
              const hx = ex - enemySize * 0.18;
              const hy = ey + enemySize * (0.22 * i - 0.05);
              fx()?.stars(hx, hy, legend ? 10 : 6, legend ? 0.9 : 0.7, legend ? RAINBOW : [color, '#ffffff']);
              if (legend) fx()?.ring(hx, hy, RAINBOW[(event.combo + i) % RAINBOW.length], 90);
            },
            [],
            start + IMPACT_AT,
          )
          .to(el, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.3, ease: 'back.out(1.8)' }, RELEASE_AT + 0.03 + i * 0.03);
      } else {
        tl.to(el, { y: -L.allySize * 0.24, duration: 0.11, ease: 'power2.out', yoyo: true, repeat: 1 }, RELEASE_AT + i * 0.05).call(
          () => fx()?.stars(ax, ay - L.allySize * 0.2, 4, 0.4, [color, '#ffffff']),
          [],
          RELEASE_AT + 0.02 + i * 0.05,
        );
      }
    });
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
    tl.fromTo(Dm, { opacity: 0, scale: 0.3, y: 24 }, { opacity: 1, scale: 1.4, y: -26, duration: 0.14, ease: 'back.out(2.5)' }, RELEASE_AT + 0.02)
      .to(Dm, { scale: 1, duration: 0.12, ease: 'power1.out' }, RELEASE_AT + 0.16)
      .to(Dm, { y: -84, duration: 0.62, ease: 'power1.out' }, RELEASE_AT + 0.18)
      .to(Dm, { opacity: 0, duration: 0.14 }, 1.04);
    // HPが へる
    tl.to(hpProxy.current, { v: event.hpAfter, duration: 0.42, ease: 'power2.out', onUpdate: () => setHp(Math.round(hpProxy.current.v)) }, RELEASE_AT + 0.04);
    // メダルが カウンターへ すいこまれる
    tl.call(
      () => {
        if (ownMedals > 0) fx()?.medals(ex, ey, ownMedals, L.medalTarget[0], L.medalTarget[1]);
      },
      [],
      0.46,
    );
    tl.call(
      () => {
        if (ownMedals > 0) {
          setMedals(state.medalsEarned - event.allyMedals);
          setMedalPulse((n) => n + 1);
        }
      },
      [],
      1.02,
    );
    tl.to({}, { duration: 0.01 }, HIT_SECONDS - 0.01);
    run(tl);
  };

  const afterHit = (event: HitEvent, state: BattleState) => {
    setAnswered(state.results);
    setHp(event.hpAfter);
    hpProxy.current.v = event.hpAfter;
    if (event.enemyDefeated) {
      playDefeat(event, state);
      return;
    }
    if (event.feverStarted) {
      setFeverKey((k) => k + 1);
      if (state.perks.feverBonus > 0) saySkill('fever', `フィーバー +${state.perks.feverBonus}もん！`);
    }
    startQuestion(state);
  };

  /* ───── モヤが はれる ───── */
  const playDefeat = (event: HitEvent, state: BattleState) => {
    setPhase('leave');
    setHintOpen(false);
    setHappy(true);
    setBanner(isBoss ? 'ゴッチの モヤが はれた！' : 'モヤが はれた！');
    const E = enemyRef.current;
    const Bn = bannerRef.current;
    const [ex, ey] = enemyCenter;
    const end = isBoss ? 1.9 : 1.3;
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
    // とくいわざ「メダルあつめ」: なかまから メダルが とんでいく
    if (event.allyMedals > 0) {
      tl.call(
        () => {
          saySkill('medal', `メダル +${event.allyMedals}！`);
          skillOwners(allies, 'medal').forEach((id) => {
            const [ax, ay] = allyCenter(allies.indexOf(id));
            const n = MONS[id].skills?.find((sk) => sk.kind === 'medal')?.level ?? 1;
            fx()?.medals(ax, ay, n, L.medalTarget[0], L.medalTarget[1]);
          });
        },
        [],
        0.2,
      ).call(
        () => {
          setMedals(state.medalsEarned);
          setMedalPulse((n) => n + 1);
        },
        [],
        0.78,
      );
    }
    if (isBoss) {
      tl.call(() => fx()?.fountain(ex, ey + 80, 36), [], 0.7).call(() => fx()?.stars(ex - 60, ey - 40, 18, 1.2), [], 1.1);
    } else {
      tl.to(E, { x: L.leaveX, opacity: 0, duration: 0.36, ease: 'power2.in' }, 0.84);
    }
    tl.to(Bn, { opacity: 0, duration: 0.15 }, end - 0.15);
    run(tl);
  };

  const nextEnemy = (state: BattleState) => {
    const idx = state.enemyIndex;
    setEnemyIdx(idx);
    setHp(state.enemies[idx].hp);
    hpProxy.current.v = state.enemies[idx].hp;
    setHappy(false);
    setRevealed(false);
    playEnter(state);
  };

  const finish = (state: BattleState) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    completeBattle(state, (performance.now() - startedAtRef.current) / 1000);
  };

  /* ───── まちがい: 責めない。「ひらり」→「おしい！」→ ブロック図 → もういちど ───── */
  const playMiss = (event: MissEvent, state: BattleState) => {
    const P = partnerRef.current;
    const E = enemyRef.current;
    const Dg = dodgeRef.current;
    const Ms = missRef.current;
    const tl = gsap.timeline({
      onComplete: () => {
        setPicked(null);
        setCombo(event.guarded ? (event.combo ?? 0) : 0);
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
      const guardOwner = event.guarded ? skillOwners(allies, 'guard')[0] : undefined;
      const slot = guardOwner ? allies.indexOf(guardOwner) : state.misses % allies.length;
      const el = allyRefs.current[slot];
      tl.to(el, { rotation: 9, duration: 0.11, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 0.34).call(
        () => {
          if (event.guarded) {
            // とくいわざ「コンボまもり」
            saySkill('guard', 'コンボ まもった！');
            setGuardsLeft(state.guardsLeft);
            setGuardFlash((n) => n + 1);
            const [ax, ay] = allyCenter(slot);
            fx()?.ring(ax, ay, '#9be7ff', 80);
          } else {
            say(slot, pick(Math.random, CHEERS), 'cheer');
          }
        },
        [],
        0.34,
      );
    }
    run(tl);
  };

  /* ───── 入力 ───── */
  const onAnswer = (choice: number) => {
    if (phaseRef.current !== 'ask' || paused) return;
    if (isAnswerLocked(shownAtRef.current, performance.now())) return; // 出題直後0.4秒ロック
    const { state, event } = answer(battleRef.current, choice);
    battleRef.current = state;
    setPicked(choice);
    setPhase('anim'); // 連打防止: 演出が終わるまで次の答えは受けつけない
    if (event.type === 'hit') playHit(event, state);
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

  const showQuestion = phase === 'ask' || phase === 'anim' || phase === 'teach';
  const gems = isBoss ? Array.from({ length: 9 }, (_, i) => answered.some((r) => r.b === i + 1)) : undefined;
  const hazeOpacity = happy ? 0 : 0.25 + 0.65 * (hp / maxHp);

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

  return (
    <div
      className={`screen battle-screen${fever ? ' is-fever' : ''}${isBoss ? ' is-boss' : ''}`}
      style={rootVars}
      onPointerDown={onSkip}
    >
      <div className="battle-shake" ref={shakeRef}>
        <Backdrop variant={isBoss ? 'boss' : 'battle'} />
        <div className="fever-bg" aria-hidden="true" />

        <header className="battle-hud">
          <button className="btn-pause" onClick={onPause} aria-label="ひとやすみ">
            <span />
            <span />
          </button>
          <div className="pips">
            {Array.from({ length: total }, (_, i) => {
              const r = answered[i];
              const cls = r ? (r.firstTryCorrect ? ' pip-star' : ' pip-ok') : i === answered.length ? ' pip-now' : '';
              const gap = !isBoss && i > 0 && i % 4 === 0 ? ' pip-gap' : '';
              return <span key={i} className={`pip${cls}${gap}`} />;
            })}
          </div>
          <div key={medalPulse} className={medalPulse > 0 ? 'medal-pulse' : undefined}>
            <MedalCounter value={medals} />
          </div>
        </header>

        <div className="fighter-info fighter-left">
          <span className="fighter-row">
            <span className="fighter-name">{MONS[partnerId].name}</span>
            {initial.perks.guards > 0 && (
              <span key={guardFlash} className={`guard-chip${guardsLeft === 0 ? ' guard-chip-empty' : ''}${guardFlash > 0 ? ' guard-chip-used' : ''}`}>
                <ShieldIcon size={stage.portrait ? 22 : 26} />
                {guardsLeft}
              </span>
            )}
          </span>
          {combo >= 2 && (
            <span key={combo} className="combo-badge">
              <b>{combo}</b>コンボ！
            </span>
          )}
        </div>

        <div className="fighter-info fighter-right">
          <span className="fighter-name">
            {enemyMon.name} <TypeBadge type={enemyMon.type} />
          </span>
          <span className="hp-bar">
            <span className="hp-fill" style={{ width: `${(hp / maxHp) * 100}%` }} />
            <span className="hp-text">モヤ {hp}</span>
          </span>
        </div>

        <div className={`question-panel${showQuestion ? '' : ' question-hidden'}`}>
          <span key={qKey} className="question-inner">
            <span className="q-num">{q.a}</span>
            <span className="q-op">×</span>
            <span className="q-num">{q.b}</span>
            <span className="q-op">=</span>
            <span className={revealed ? 'q-num q-answer' : 'q-num q-blank'}>{revealed ? q.answer : '？'}</span>
          </span>
        </div>

        <div className="battle-partner" ref={partnerRef} style={L.partnerBox}>
          <Mon id={partnerId} size={L.partnerSize} bob={phase === 'ask'} />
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
              aura
              bob={phase === 'ask'}
              className="ally-in"
              style={{ animationDelay: `${0.15 + i * 0.12}s` }}
            />
          </div>
        ))}

        <div className="battle-enemy" ref={enemyRef} style={{ ...enemyBox, width: enemySize, height: enemySize }}>
          <div className="haze" style={{ opacity: hazeOpacity }} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <Mon id={enemyId} size={enemySize} gems={gems} bob={phase === 'ask'} />
        </div>

        {hintOpen && showQuestion && (
          <div className={`hint-card${phase === 'teach' ? ' hint-teach' : ''}`}>
            <BlockDiagram key={`${qKey}-${labels}`} rows={q.b} size={L.hintBlock(q.b)} labels={labels} />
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

        <div className="pop-word" ref={wordRef} style={wordPos}>
          {pop.word}
        </div>
        <div className="pop-damage" ref={dmgRef} style={{ left: cx - 150, top: cy - 80 }}>
          {pop.damage}
        </div>
        <div className="pop-dodge" ref={dodgeRef} style={dodgePos}>
          ひらり
        </div>
        <div className="pop-miss" ref={missRef}>
          おしい！
        </div>
        <div className="battle-banner" ref={bannerRef}>
          {banner}
        </div>
        {callout && allies[callout.slot] && (
          <div
            key={callout.key}
            className={`ally-callout ally-callout-${callout.variant}`}
            style={{ left: L.cheer.left, bottom: stage.h - L.cheer.bottom, maxWidth: L.cheer.maxWidth }}
          >
            {callout.variant === 'super' && (
              <span className="ally-callout-who">
                <RarityStars rarity={3} size={15} />
                {MONS[allies[callout.slot]].name}
              </span>
            )}
            <span className="ally-callout-text">{callout.text}</span>
          </div>
        )}
        {feverKey > 0 && (
          <div key={feverKey} className="fever-burst">
            フィーバー！
            <small>
              メダル 2ばい{initial.perks.feverBonus > 0 ? `・${feverLength(initial)}もん つづく！` : ''}
            </small>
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
                      className={`choice${picked === c ? ' choice-picked' : ''}${picked !== null && picked !== c ? ' choice-rest' : ''}${ready ? '' : ' choice-wait'}`}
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
