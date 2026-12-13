import { HapticButton } from '../components/HapticButton';
import { EquipmentRewardDialog, EquipmentStars } from '../components/EquipmentReward';
import { shopItem } from '../engine/shop';
import gsap from 'gsap';
import { useEffect, useRef, useState, useId, type CSSProperties } from 'react';
import { DailyCapsule } from '../components/daily';
import { ShopMedals, ShopTabs } from '../components/ShopNavigation';
import { Backdrop, Hearts, MedalCounter, RarityStars, RoleChips, TypeBadge } from '../components/ui';
import { MONS, RARITY_LABEL, rolesOf } from '../data/monsters';
import { stageOf } from '../data/stages';
import { nextDrawShiny, ticketCount } from '../engine/daily';
import {
  canDraw,
  DAILY_RARITY_RATE,
  drawsToRare,
  drawsToSuper,
  GACHA_COST,
  FIVE_DRAW_COST,
  MILEAGE_GOAL,
  ISLAND_PICKUP_RATE,
  LIGHT_ORDER,
  lightSteps,
  RARITY_RATE,
  type GachaLight,
  type GachaRarity,
} from '../engine/gacha';
import { isInParty } from '../engine/party';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { gachaPool, useGame, type GachaDraw } from '../store/gameStore';

type Stage = 'idle' | 'rolling' | 'silhouette' | 'reveal';

const CENTER_LANDSCAPE: [number, number] = [512, 350];
const BALL_COLORS = ['#ff6f91', '#4dc3ff', '#ffd23f', '#7bd86a', '#c07bff', '#ff9f43', '#3fd0c9'];
const LIGHT_STARS: Record<GachaLight, string[]> = {
  white: ['#ffffff', '#e8f1ff'],
  blue: ['#6ac6ff', '#ffffff', '#b8e6ff'],
  gold: ['#ffd23f', '#fff7ae', '#ffffff'],
  rainbow: ['#ff5d8f', '#ffd23f', '#4dc3ff', '#7bd86a', '#c07bff'],
};
/** カプセルの ふたの色（白 → 青 → 金 → 虹 と 昇格する）。 */
const CAPSULE_FILL: Record<GachaLight, string> = {
  white: '#f1eefb',
  blue: '#4dc3ff',
  gold: '#ffd23f',
  rainbow: '#e397ff',
};
/** あける時の擬音（レア度が高いほど 大きい）。 */
const OPEN_WORD: Record<GachaRarity, string> = { 1: 'ポンッ！', 2: 'パカーン！', 3: 'ドッカーン！' };

/** ゆれ1回ぶんの長さと、ゆれと ゆれの間。 */
const SHAKE_AT = 1.2;
const SHAKE_GAP = 0.62;
const OPEN_AT = SHAKE_AT + SHAKE_GAP * 3 + 0.3;
const STAR_GAP = 0.32;

interface Sfx {
  key: number;
  text: string;
  /** 画面のどこに出すか（中心からのずれ・かたむき） */
  dx: number;
  dy: number;
  rot: number;
  tone: 'plain' | 'flash' | 'boom';
}

/** free: 値札が「タダ」（きょうの チケット）。gold: いろちがい かくていの 金色マシン。 */
function Machine({ free = false, gold = false }: { free?: boolean; gold?: boolean }) {
  const balls: [number, number, number][] = [
    [96, 150, 0], [140, 162, 1], [186, 152, 2], [118, 118, 3], [164, 120, 4], [208, 128, 5], [76, 118, 6], [142, 84, 2], [186, 90, 0], [102, 84, 5],
  ];
  return (
    <svg viewBox="0 0 300 400" width={300} height={400} aria-hidden="true">
      <g stroke="#241445" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
        <path d="M40 180 a110 130 0 0 1 220 0 Z" fill="#dff4ff" />
        {balls.map(([x, y, c], i) => (
          <g key={i} strokeWidth={4}>
            <circle cx={x} cy={y} r={23} fill="#fff" />
            <path d={`M${x - 23} ${y} a23 23 0 0 1 46 0 Z`} fill={BALL_COLORS[c]} />
          </g>
        ))}
        <path d="M66 96 a90 100 0 0 1 60 -42" fill="none" stroke="#fff" strokeWidth={9} opacity={0.75} />
        <rect x={26} y={176} width={248} height={28} rx={12} fill={gold ? '#fff3a3' : '#ffd23f'} />
        <path d="M40 204 H260 L272 360 a16 16 0 0 1 -16 16 H44 a16 16 0 0 1 -16 -16 Z" fill={gold ? '#ffc21f' : '#ff5d6e'} />
        {gold && <path d="M58 300 L74 216 H96 L80 300 Z M224 300 L236 232 H250 L240 300 Z" fill="#fff3a3" stroke="none" opacity={0.7} />}
        <rect x={58} y={226} width={86} height={56} rx={10} fill={free ? '#fff' : '#fff3b0'} />
        <text x={101} y={free ? 265 : 266} textAnchor="middle" fontSize={free ? 30 : 34} fontWeight={900} fill={free ? '#e8452c' : '#241445'} stroke="none">
          {free ? 'タダ' : '20'}
        </text>
        <g className="gacha-handle">
          <circle cx={204} cy={256} r={36} fill="#fff" />
          <rect x={194} y={222} width={20} height={68} rx={8} fill="#ffd23f" />
        </g>
        <path d="M104 312 h92 v44 a10 10 0 0 1 -10 10 h-72 a10 10 0 0 1 -10 -10 Z" fill="#3a2060" />
        <rect x={14} y={372} width={272} height={22} rx={10} fill={gold ? '#d18a0a' : '#c83a52'} />
        {gold && (
          <g fill="#fff" strokeWidth={3}>
            <path className="daily-twinkle" d="M30 150 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6 Z" />
            <path className="daily-twinkle daily-twinkle-2" d="M270 60 l5 12 12 5 -12 5 -5 12 -5 -12 -12 -5 12 -5 Z" />
            <path className="daily-twinkle daily-twinkle-3" d="M262 300 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z" />
          </g>
        )}
      </g>
    </svg>
  );
}

function Capsule({ light }: { light: GachaLight }) {
  const gradient = useId();
  return (
    <svg viewBox="0 0 160 160" width={160} height={160} overflow="visible" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff7aa8" />
          <stop offset="0.25" stopColor="#ffd23f" />
          <stop offset="0.5" stopColor="#7bd86a" />
          <stop offset="0.75" stopColor="#6ac6ff" />
          <stop offset="1" stopColor="#c9a7ff" />
        </linearGradient>
      </defs>
      <g stroke="#241445" strokeWidth={7} strokeLinejoin="round">
        <g className="capsule-bottom">
          <path d="M12 80 a68 68 0 0 0 136 0 Z" fill="#fff" />
        </g>
        <g className="capsule-top">
          <path d="M12 80 a68 68 0 0 1 136 0 Z" fill={light === 'rainbow' ? `url(#${gradient})` : CAPSULE_FILL[light]} />
          <path d="M36 52 a50 50 0 0 1 34 -26" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.7} />
        </g>
        <rect x={8} y={72} width={144} height={16} rx={8} fill="#fff3b0" />
      </g>
    </svg>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function GachaScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const drawGacha = useGame((s) => s.drawGacha);
  const drawFiveGacha = useGame((s) => s.drawFiveGacha);
  const drawDailyGacha = useGame((s) => s.drawDailyGacha);
  const joinParty = useGame((s) => s.joinParty);
  const setPendingJoin = useGame((s) => s.setPendingJoin);
  const reduced = save.reducedFx;
  const fit = useStage();
  // 光・マシン・カプセルの中心。たてむきは 下のボタン3つぶんを あけて、高さに合わせる
  const CENTER: [number, number] = fit.portrait ? [fit.w / 2, clamp(Math.round(fit.h * 0.44), 340, fit.h - 480)] : CENTER_LANDSCAPE;

  const [batch, setBatch] = useState<GachaDraw[]>([]);
  const [opened, setOpened] = useState(0);
  const [batchLight, setBatchLight] = useState<GachaLight>('white');
  const batchRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [stage, setStage] = useState<Stage>('idle');
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [result, setResult] = useState<GachaDraw | null>(null);
  const [light, setLight] = useState<GachaLight>('white');
  const [starsLit, setStarsLit] = useState(0);
  const [sfx, setSfx] = useState<Sfx | null>(null);
  const [rumble, setRumble] = useState(false);
  const [joined, setJoined] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const startedRef = useRef(0);
  const sfxKey = useRef(0);

  useEffect(
    () => () => {
      tlRef.current?.kill();
      fx()?.clear();
    },
    [],
  );

  // チケットが あれば デイリーガチャ（タダ・★2★3 確率アップ）専用ボタンを 出して光らせる。7こめの スタンプの あとは いろちがい かくてい（金色マシン）
  const tickets = ticketCount(save);
  const hasTicket = tickets > 0;
  const canMedal = canDraw(save);
  const goldNext = nextDrawShiny(save);

  const pop = (text: string, tone: Sfx['tone'], dx = 0, dy = 0, rot = -8) => {
    sfxKey.current += 1;
    setSfx({ key: sfxKey.current, text, tone, dx, dy, rot });
  };

  const reveal = (r: GachaDraw) => {
    busy.current = false;
    setStage('reveal');
    setLight(r.light);
    setStarsLit(r.rarity);
    setSfx(null);
    setRumble(false);
    // ★2・★3 は、すがたが見えた あとも 集中線を のこす
    const lines = rootRef.current?.querySelector('.gacha-lines');
    if (lines) gsap.to(lines, { opacity: r.rarity === 3 ? (reduced ? 0.25 : 0.55) : r.rarity === 2 ? (reduced ? 0.15 : 0.3) : 0, scale: 1, duration: 0.3 });
    const colors = LIGHT_STARS[r.light];
    const big = r.rarity >= 2 || r.isNew || r.shiny;
    fx()?.ring(CENTER[0], CENTER[1], colors[0], 260);
    fx()?.stars(CENTER[0], CENTER[1], big ? 26 + r.rarity * 6 : 12, big ? 1.3 : 0.9, colors);
    if (r.shiny || r.rarity === 3) fx()?.fountain(CENTER[0], CENTER[1] + 270, 40, colors);
    if (r.isNew || r.rarity >= 2) fx()?.confetti(r.rarity === 3 ? 130 : r.shiny || r.rarity === 2 ? 90 : 60);
    if (r.rarity === 3) fx()?.ring(CENTER[0], CENTER[1], colors[2], 420);
  };

  const roll = (mode: 'daily' | 'medal') => {
    if (busy.current) return;
    const r = mode === 'daily' ? drawDailyGacha() : drawGacha({ mode: 'medal' }); // 結果はここで確定・保存（演出の途中でやめても なくならない）
    if (!r) return;
    busy.current = true;
    setBatch([]);
    const steps = lightSteps(r.light, Math.random);
    const comeback = r.light === 'rainbow' && steps[2] !== 'gold';
    const openAt = OPEN_AT + (comeback ? 0.25 : 0);
    setResult(r);
    setLight('white');
    setStarsLit(0);
    setJoined(false);
    setSfx(null);
    setRumble(false);
    setStage('rolling');
    startedRef.current = performance.now();

    // DOM が描かれてからタイムラインを組む
    requestAnimationFrame(() => {
      const root = rootRef.current;
      if (!root) return;
      const $ = (sel: string) => root.querySelector(sel);
      const shaker = $('.gacha-shake');
      const machine = $('.gacha-machine');
      const handle = $('.gacha-handle');
      const capsule = $('.gacha-capsule');
      const top = $('.capsule-top');
      const bottom = $('.capsule-bottom');
      const glow = $('.gacha-light');
      const lines = $('.gacha-lines');
      const flash = $('.gacha-flash');
      const finalLevel = LIGHT_ORDER.indexOf(r.light);
      // 光刺激への配慮: フラッシュは 1回ずつ・やわらかく・全画面を まっ白にしない
      const flashMax = reduced ? 0.16 : 0.42;
      const softFlash = (at: number, strength = 1) => {
        tl.fromTo(flash, { opacity: 0 }, { opacity: flashMax * strength, duration: 0.09, ease: 'power1.out' }, at).to(
          flash,
          { opacity: 0, duration: 0.34, ease: 'power1.in' },
          at + 0.09,
        );
      };
      const quake = (at: number, amp: number, duration = 0.3) => {
        if (reduced) return;
        tl.to(
          shaker,
          {
            keyframes: { x: [0, -amp, amp * 0.8, -amp * 0.55, amp * 0.35, 0], y: [0, amp * 0.5, -amp * 0.45, amp * 0.3, -amp * 0.15, 0], easeEach: 'none' },
            duration,
            ease: 'none',
          },
          at,
        );
      };

      const tl = gsap.timeline({ onComplete: () => reveal(r) });
      tl.set(capsule, { opacity: 0, x: 0, y: 150, scale: 0.3, rotation: 0 }, 0)
        .set([top, bottom], { y: 0, rotation: 0, opacity: 1 }, 0)
        .set(glow, { opacity: 0, scale: 0.4 }, 0)
        .set(lines, { opacity: 0, scale: 1.25 }, 0)
        .set(flash, { opacity: 0 }, 0)
        .set(shaker, { x: 0, y: 0 }, 0)
        // ハンドルが まわる →「ガチャッ！」→ マシンが ガタガタ
        .to(handle, { rotation: 360, duration: 0.55, ease: 'power2.inOut', transformOrigin: '50% 50%' }, 0)
        .call(() => pop('ガチャッ！', 'plain', 170, -150, 8), [], 0.12)
        .to(machine, { keyframes: { x: [0, -7, 7, -5, 5, 0], easeEach: 'none' }, duration: 0.4 }, 0.3)
        // カプセルが ころん（はじめは 白）
        .to(capsule, { opacity: 1, duration: 0.05 }, 0.62)
        .to(capsule, { y: 0, scale: 1, duration: 0.45, ease: 'bounce.out' }, 0.62)
        .to(machine, { opacity: 0.18, scale: 0.92, duration: 0.3 }, 0.7)
        .to(glow, { opacity: 0.22, scale: 0.7, duration: 0.3 }, 0.9)
        .call(() => setRumble(true), [], SHAKE_AT - 0.1);

      // 1・2・3回 ゆれる。ゆれるたびに 光が 白→青→金→虹 と 昇格するかも！
      let level = 0;
      for (let i = 0; i < 3; i++) {
        const at = SHAKE_AT + i * SHAKE_GAP;
        const swing = 10 + i * 7;
        tl.to(capsule, { keyframes: { rotation: [0, -swing, swing, -swing * 0.5, 0], easeEach: 'sine.inOut' }, duration: 0.36 }, at);
        quake(at, 2 + i * 2, 0.34);
        const next = LIGHT_ORDER.indexOf(steps[i + 1]);
        if (next > level) {
          const upAt = at + 0.38 + (comeback && i === 2 ? 0.25 : 0);
          const color = steps[i + 1];
          tl.call(
            () => {
              setLight(color);
              pop(comeback && i === 2 ? 'にじだ！' : 'ピカッ！', 'flash', i % 2 === 0 ? 190 : -200, -90 - i * 26, i % 2 === 0 ? 10 : -10);
              fx()?.ring(CENTER[0], CENTER[1], LIGHT_STARS[color][0], 150 + next * 40);
              fx()?.stars(CENTER[0], CENTER[1], 8 + next * 4, 0.8 + next * 0.15, LIGHT_STARS[color]);
            },
            [],
            upAt,
          );
          softFlash(upAt, 0.5 + next * 0.15);
          tl.to(capsule, { keyframes: { scale: [1, 1.22, 1.06 + next * 0.03], easeEach: 'power2.out' }, duration: 0.22 }, upAt);
          tl.to(glow, { opacity: (reduced ? 0.25 : 0.32) + next * 0.16, scale: 0.7 + next * 0.1, duration: 0.2, ease: 'power2.out' }, upAt);
          // 金・虹まで上がったら 集中線
          if (next >= 2) tl.to(lines, { opacity: reduced ? 0.25 : next === 3 ? 0.75 : 0.5, scale: 1, duration: 0.25, ease: 'power2.out' }, upAt);
          level = next;
        }
      }

      // ためて… パカッ！
      tl.to(capsule, { keyframes: { rotation: [0, -5, 5, -5, 5, 0], easeEach: 'none' }, scale: 1.24 + finalLevel * 0.03, duration: 0.26 }, openAt - 0.28)
        .call(
          () => {
            setRumble(false);
            pop(OPEN_WORD[r.rarity], 'boom', 0, -210, -5);
          },
          [],
          openAt,
        )
        .to(top, { y: -90, rotation: -24, opacity: 0, duration: 0.3, ease: 'power2.out' }, openAt)
        .to(bottom, { y: 70, rotation: 12, opacity: 0, duration: 0.3, ease: 'power2.out' }, openAt)
        .to(capsule, { opacity: 0, duration: 0.2 }, openAt + 0.14)
        .to(glow, { opacity: reduced ? 0.6 : 1, scale: 1, duration: 0.3, ease: 'power2.out' }, openAt - 0.04)
        .call(
          () => {
            fx()?.ring(CENTER[0], CENTER[1], LIGHT_STARS[r.light][0], 240);
            fx()?.stars(CENTER[0], CENTER[1], 10 + r.rarity * 6, 1.1, LIGHT_STARS[r.light]);
          },
          [],
          openAt,
        );
      softFlash(openAt, 0.7 + r.rarity * 0.1);
      quake(openAt, 5 + r.rarity * 4, 0.36);

      // シルエット「だれかな…？」→ レア度の★が 1つずつ はじけて点灯
      const silAt = openAt + 0.2;
      tl.call(() => setStage('silhouette'), [], silAt).to(glow, { opacity: reduced ? 0.45 : 0.8, duration: 0.3 }, silAt + 0.1);
      const starsAt = silAt + 0.36;
      for (let i = 0; i < r.rarity; i++) {
        const at = starsAt + i * STAR_GAP;
        tl.call(
          () => {
            setStarsLit(i + 1);
            const x = CENTER[0] + (i - (r.rarity - 1) / 2) * 66;
            fx()?.stars(x, CENTER[1] - 210, 6 + i * 3, 0.55 + i * 0.1, LIGHT_STARS[LIGHT_ORDER[Math.min(3, i + 1)]]);
          },
          [],
          at,
        );
        if (i >= 1) quake(at, 3 + i * 2, 0.2);
      }
      const holdAt = starsAt + r.rarity * STAR_GAP;
      if (r.rarity === 3) softFlash(holdAt + 0.16, 0.8);
      tl.to(glow, { opacity: 0.4, duration: 0.25 }, holdAt + 0.15)
        .to({}, { duration: 0.01 }, holdAt + 0.42);
      tlRef.current?.kill();
      tlRef.current = tl;
    });
  };

  useEffect(() => {
    if (batch.length === 0 || !batchRef.current) return;
    const cards = batchRef.current.querySelectorAll('.gacha-batch-card');
    const tl = gsap.timeline({
      onComplete: () => {
        busy.current = false;
        setStage('reveal');
      },
    });
    let at = 0;
    cards.forEach((card, index) => {
      const draw = batch[index];
      const capsule = card.querySelector('svg');
      const lid = card.querySelector('.capsule-top');
      const steps = lightSteps(draw.light, Math.random);
      const comeback = draw.light === 'rainbow' && steps[2] !== 'gold';
      const shake = 0.18;
      if (!reduced) {
        tl.call(() => setBatchLight('white'), [], at);
        for (let swing = 0; swing < 3; swing++) {
          const start = at + swing * shake;
          tl.to(capsule, { keyframes: { rotation: [0, -11, 11, 0] }, duration: shake }, start);
          tl.call(() => setBatchLight(steps[swing + 1]), [], start + shake + (comeback && swing === 2 ? 0.25 : 0));
        }
      }
      const open = at + (reduced ? 0.15 : 3 * shake + (comeback ? 0.25 : 0) + 0.12);
      if (!reduced) tl.to(lid, { y: -24, rotation: -13, opacity: 0, duration: 0.17 }, open);
      tl.call(() => {
        setOpened(index + 1);
        setBatchLight('white');
        if (!reduced && (draw.shiny || draw.rarity === 3)) {
          const point = stagePoint(card, 0.5, 0.5);
          if (point) fx()?.stars(point[0], point[1], 12, 0.8, LIGHT_STARS[draw.light]);
        }
      }, [], open + (reduced ? 0 : 0.18));
      at = open + (reduced ? 0.14 : 0.34);
    });
    tlRef.current = tl;
    return () => { tl.kill(); };
  }, [batch, reduced]);

  const rollFive = () => {
    if (busy.current) return;
    const results = drawFiveGacha();
    if (!results) return;
    busy.current = true;
    startedRef.current = performance.now();
    setResult(null);
    setOpened(0);
    setBatch(results);
    setStage('rolling');
  };

  const onSkip = () => {
    if (stage !== 'rolling' && stage !== 'silhouette') return;
    if (performance.now() - startedRef.current < 250) return;
    tlRef.current?.progress(1);
  };

  const onJoin = () => {
    if (!result) return;
    if (joinParty(result.id)) {
      setJoined(true);
      fx()?.stars(CENTER[0], CENTER[1] - 40, 14, 0.9);
    } else {
      // あきが ない: なかま画面で「だれと こうたい？」
      setPendingJoin(result.id);
      go('party');
    }
  };

  const equipmentRewards = (batch.length ? batch : result ? [result] : []).flatMap((draw) =>
    draw.equipmentReward ? [draw.equipmentReward] : [],
  );
  useEffect(() => {
    if (stage === 'reveal') setEquipmentOpen(true);
  }, [stage]);
  const mon = result ? MONS[result.id] : null;
  const playing = stage === 'rolling' || stage === 'silhouette';
  const inParty = result ? isInParty(save.party, result.id) : false;
  const showJoin = stage === 'reveal' && !!result && !inParty;
  const monSize = fit.portrait ? 240 : 250;
  const toSuper = drawsToSuper(save);
  const toRare = drawsToRare(save);
  // でんせつの 見本: いまの しまの 子から（ガチャに 出るのは ひらいた しまの 子）。3びきまで
  const pool = gachaPool(save);
  const island = stageOf(save.currentDan);
  const here = island.wildIds;
  const hasOtherIslands = pool.some((id) => !here.includes(id));
  const legends = [...here, ...pool.filter((id) => !here.includes(id))].filter((id) => MONS[id].rarity === 3).slice(0, 3);
  // まわしている間は、その回の ねだん・色の マシンを 見せる（チケットは もう へっている）
  const machineFree = stage === 'rolling' ? !!result?.free : hasTicket;
  const machineGold = stage === 'rolling' ? !!result?.boosted : goldNext;
  const machineRateUp = stage === 'rolling' ? !!result?.rateUp : hasTicket;
  const dailyMode = stage === 'idle' ? hasTicket : !!result?.free;
  const mileage = save.gachaCount % MILEAGE_GOAL;
  const shardsEarned = batch.length ? batch.reduce((total, draw) => total + draw.shardsEarned, 0) : result?.shardsEarned ?? 0;

  return (
    <div
      className={`screen gacha-screen gacha-stage-${stage}`}
      ref={rootRef}
      style={fit.portrait ? ({ '--cy': `${CENTER[1]}px` } as CSSProperties) : undefined}
      onPointerDown={onSkip}
    >
      <Backdrop variant="night" />
      <div className="gacha-shake">
        <div className={`gacha-lines gacha-lines-${light}`} aria-hidden="true" />
        <div className={`gacha-light gacha-light-${light}`} aria-hidden="true" />

        {batch.length === 0 && (stage === 'idle' || stage === 'rolling') && (
          <div className={`gacha-machine${machineGold ? ' gacha-machine-gold' : machineRateUp ? ' gacha-machine-rateup' : ''}`}>
            <Machine free={machineFree} gold={machineGold} />
          </div>
        )}

        <div className={`gacha-capsule gacha-capsule-${light}`}>
          <Capsule light={light} />
        </div>

        {stage === 'silhouette' && result && (
          <div className="gacha-mon gacha-mon-silhouette">
            <p className="gacha-rank gacha-rank-wait">
              <RarityStars rarity={result.rarity} lit={starsLit} size={fit.portrait ? 50 : 56} />
            </p>
            <Mon id={result.id} size={monSize} silhouette />
            <p className="gacha-who outlined">だれかな…？</p>
          </div>
        )}

        {stage === 'reveal' && result && mon && (
          <div className={`gacha-mon gacha-mon-reveal gacha-r${result.rarity}`}>
            {result.isNew && <span className="stamp-new">NEW!</span>}
            {result.shiny && <span className="stamp-shiny">いろちがい！</span>}
            <Mon id={result.id} size={monSize} shiny={result.shiny} aura bob />
            <p className={`gacha-rank gacha-rank-${result.rarity}`}>
              <RarityStars rarity={result.rarity} size={fit.portrait ? 34 : 38} />
              <span className="gacha-rank-text">
                ★{result.rarity} {RARITY_LABEL[result.rarity]}
                {result.rarity >= 2 ? '！' : ''}
              </span>
            </p>
            <p className="gacha-name outlined">
              {mon.name} <TypeBadge type={mon.type} />
            </p>
            <p className="gacha-message">
              {joined
                ? `${mon.name}が パーティに はいった！`
                : result.isNew
                  ? `${mon.name}が なかまに なった！`
                  : result.newShiny
                    ? `いろちがいの ${mon.name}だ！`
                    : `${mon.name}と もっと なかよく なった！`}
            </p>
            <p className="gacha-skill">
              <RoleChips roles={rolesOf(result.id)} size={fit.portrait ? 24 : 28} full />
            </p>
            {!result.isNew && (
              <p className={`gacha-kizuna${result.kizunaUp ? ' kizuna-up' : ''}`}>
                キズナ <Hearts count={result.kizuna} />
              </p>
            )}
          </div>
        )}

        {rumble && stage === 'rolling' && (
          <div className="gacha-sfx gacha-sfx-rumble" style={{ left: CENTER[0] - (fit.portrait ? 130 : 200), top: CENTER[1] - 130, '--rot': '-6deg' } as CSSProperties}>
            <span>ゴゴゴ…</span>
          </div>
        )}
        {sfx && playing && (
          <div
            key={sfx.key}
            className={`gacha-sfx gacha-sfx-${sfx.tone}`}
            style={{ left: CENTER[0] + (fit.portrait ? sfx.dx * 0.62 : sfx.dx), top: CENTER[1] + sfx.dy, '--rot': `${sfx.rot}deg` } as CSSProperties}
          >
            <span>{sfx.text}</span>
          </div>
        )}
      </div>
      {batch.length > 0 && (
        <section className="gacha-batch" ref={batchRef} aria-label="5れんガチャの けっか">
          <h2>{playing ? `${opened} / 5 オープン` : '5れんの けっか'}</h2>
          <div className="gacha-batch-grid">
            {batch.map((draw, index) => {
              const gear = shopItem(draw.equipmentReward?.id);
              return (
                <div className={`gacha-batch-card${index < opened ? ` gacha-batch-${draw.light}` : ''}`} key={index}>
                  {index < opened ? <>
                    <Mon id={draw.id} size={fit.portrait ? 84 : 105} shiny={draw.shiny} aura />
                    <strong>{MONS[draw.id].name}</strong>
                    <RarityStars rarity={draw.rarity} size={14} />
                    {draw.isNew && <small>NEW!</small>}
                    {draw.shiny && <small>✦ いろちがい</small>}
                    {gear && <small className="equipment-frame gacha-equipment-tag" data-rarity={gear.rarity}>
                      <EquipmentStars rarity={gear.rarity} /> そうび
                    </small>}
                  </> : <Capsule light={index === opened ? batchLight : 'white'} />}
                </div>
              );
            })}
          </div>
        </section>
      )}
      <div className="gacha-flash" aria-hidden="true" />

      <header className="home-head">
        {stage === 'idle' ? <ShopTabs active="gacha" /> : <h1 className="home-title outlined">{dailyMode ? 'デイリーガチャ' : 'メダルガチャ'}</h1>}
        {stage === 'idle' ? <ShopMedals value={save.medals} /> : <MedalCounter value={save.medals} />}
      </header>

      {stage === 'idle' && (
        <>
          <div className={`gacha-pity${hasTicket ? ' gacha-pity-rateup' : ''}`}>
            <p className="gacha-pickup">
              <strong>いまの しま ピックアップ！</strong>
              <span>{island.name}{hasOtherIslands && ` ・ ${pct(ISLAND_PICKUP_RATE)}`}</span>
              {hasOtherIslands && <small>そろった ★は ひらいた しま ぜんぶから</small>}
            </p>
            {hasTicket && (
              <div className="gacha-rateup-box">
                <span className="gacha-rateup-badge">かくりつ アップ！</span>
                <span className="gacha-rateup-detail">
                  ★1 {pct(DAILY_RARITY_RATE[1])}・★2 {pct(DAILY_RARITY_RATE[2])}・★3 {pct(DAILY_RARITY_RATE[3])}
                </span>
              </div>
            )}
            <p className="gacha-pity-row gacha-pity-super">
              <RarityStars rarity={3} size={24} />
              <span>
                <span className="gacha-nb">あと <b>{toSuper}</b>かいで</span> <span className="gacha-nb">かならず でる！</span>
              </span>
            </p>
            <p className="gacha-pity-row">
              <RarityStars rarity={2} size={22} />
              <span>
                いじょうは <span className="gacha-nb">あと <b>{toRare}</b>かいで</span> <span className="gacha-nb">かならず でる！</span>
              </span>
            </p>
            <div className="gacha-mileage" aria-label={`ガチャマイレージ ${mileage} / ${MILEAGE_GOAL}`}>
              <strong>🌈 あと {MILEAGE_GOAL - mileage}かいで かけら +1</strong>
              <div aria-hidden="true">{Array.from({ length: MILEAGE_GOAL }, (_, i) => <i key={i} className={i < mileage ? 'gacha-mileage-on' : ''} />)}</div>
            </div>
            <p className="gacha-rates">
              {hasTicket ? 'つうじょう' : 'でやすさ'} ★1 {pct(RARITY_RATE[1])}・★2 {pct(RARITY_RATE[2])}・★3 {pct(RARITY_RATE[3])}
            </p>
          </div>
          <div className="gacha-lineup">
            <p className="gacha-lineup-title">
              <RarityStars rarity={3} size={22} /> スーパーレア
            </p>
            <div className="gacha-lineup-mons">
              {legends.map((id) => {
                const have = (save.collection[id]?.count ?? 0) > 0;
                return (
                  <span key={id} className="gacha-lineup-mon">
                    <Mon id={id} size={88} silhouette={!have} aura />
                    <span>{have ? MONS[id].name : '？？？'}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </>
      )}

      {stage === 'reveal' && shardsEarned > 0 && <p className="gacha-shard-toast" role="status">🌈 しんわの かけら +{shardsEarned}</p>}
      {!playing && (
        <div
          className="gacha-buttons gacha-buttons-mileage"
        >
          {hasTicket ? (
            <>
              <HapticButton reduced={reduced}
                className={`btn btn-daily-gacha-main btn-big btn-ready${goldNext ? ' btn-daily-gacha-gold' : ''}`}
                onClick={() => roll('daily')}
              >
                <span className="gacha-daily-btn-head">
                  <DailyCapsule shiny={goldNext} size={fit.portrait ? 30 : 34} />
                  <span>デイリーガチャ！</span>
                  {tickets > 1 && <span className="gacha-daily-btn-count">×{tickets}</span>}
                </span>
                <small className="gacha-rateup-tag">
                  {goldNext ? 'かくりつ アップ！ いろちがい かくてい！' : 'かくりつ アップ！ ★2・★3 が でやすい！'}
                </small>
              </HapticButton>
              {canMedal ? (
                <HapticButton reduced={reduced} className="btn btn-gacha btn-big" onClick={() => roll('medal')}>
                  {GACHA_COST}メダルで まわす
                  <small>つうじょうガチャ</small>
                </HapticButton>
              ) : (
                <div className="btn btn-big btn-locked">
                  あと {GACHA_COST - save.medals}メダル
                  <small>つうじょう（{GACHA_COST}メダル）</small>
                </div>
              )}
            </>
          ) : canMedal ? (
            <HapticButton reduced={reduced} className={`btn btn-gacha btn-big${showJoin ? '' : ' btn-ready'}`} onClick={() => roll('medal')}>
              {stage === 'reveal' ? 'もういちど！' : 'まわす！'}
              <small>{GACHA_COST}メダル</small>
            </HapticButton>
          ) : (
            <div className="btn btn-big btn-locked">
              あと {GACHA_COST - save.medals}メダル
              <small>ぼうけんで あつめよう</small>
            </div>
          )}
          {stage === 'idle' && (
            <HapticButton reduced={reduced} className="btn btn-gacha btn-big" disabled={save.medals < FIVE_DRAW_COST} onClick={rollFive}>
              5れん！
              <small>{FIVE_DRAW_COST}メダル・5こめ ★2いじょう かくてい！</small>
            </HapticButton>
          )}
          {batch.length > 0 && <button className="btn btn-big" onClick={() => { setBatch([]); setLight('white'); setStage('idle'); }}>ガチャへ</button>}
          {showJoin && (
            <button className={`btn btn-primary btn-big btn-join${result?.isNew ? ' btn-ready' : ''}`} onClick={onJoin}>
              いっしょに いく！
            </button>
          )}
          {stage === 'reveal' && joined && (
            <button className="btn btn-big btn-party-go" onClick={() => go('party')}>
              なかまを みる
            </button>
          )}
          {stage === 'reveal' && batch.length === 0 && !showJoin && !joined && (
            <button className="btn btn-big" onClick={() => go('party')}>
              なかまへ
            </button>
          )}
          <button className="btn btn-big" onClick={() => go('home')}>
            ホームへ
          </button>
        </div>
      )}
      {stage === 'reveal' && equipmentOpen && equipmentRewards.length > 0 && (
        <EquipmentRewardDialog rewards={equipmentRewards} close={() => setEquipmentOpen(false)} />
      )}
      {playing && <button className="skip-note gacha-skip" onClick={onSkip}>タップで スキップ</button>}
    </div>
  );
}
