import { sfx as sound } from '../audio/sfx';
import { HapticButton, supportsNativeHapticSwitch } from '../components/HapticButton';
import { useSceneBgm } from '../audio/useBgm';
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
  lightSteps,
  RARITY_RATE,
  type GachaLight,
  type GachaRarity,
} from '../engine/gacha';
import { isInParty } from '../engine/party';
import { playHaptic } from '../fx/haptics';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { gachaPool, useGame, type GachaDraw } from '../store/gameStore';

type Stage = 'idle' | 'rolling' | 'knocking' | 'opening' | 'reveal';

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

const KNOCK_MS = 250;
const IDLE_OPEN_MS = 2700;

function capsuleLight(draw: GachaDraw): GachaLight {
  return (shopItem(draw.equipmentReward?.id)?.rarity ?? 0) >= 3 ? 'rainbow' : draw.light;
}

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

function Capsule({ light, cracks = 0 }: { light: GachaLight; cracks?: number }) {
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
      {cracks > 0 && (
        <path className="gacha-crack" d={cracks > 1
          ? 'M83 24 L69 55 L91 72 L69 106 L84 132 M91 72 L114 59 L130 66 M69 106 L44 102 L31 117'
          : 'M83 24 L69 55 L91 72 L69 106 L84 132'} />
      )}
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
  const [opened, setOpened] = useState<number[]>([]);
  const [opening, setOpening] = useState<number[]>([]);
  const [openAll, setOpenAll] = useState(false);
  const [knocks, setKnocks] = useState(0);
  const [locked, setLocked] = useState(false);
  const batchRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [stage, setStage] = useState<Stage>('idle');
  const batchOpened = useRef(new Set<number>());
  const [revealMusic, setRevealMusic] = useState(false);
  const musicStage = stage === 'idle' ? 0 : stage === 'reveal' ? (revealMusic ? 4 : 0)
    : stage === 'opening' ? 4 : batch.length ? Math.min(3, 1 + opened.length) : Math.min(3, 1 + knocks);
  useSceneBgm('gacha', { gachaStage: musicStage });
  useEffect(() => {
    if (stage !== 'reveal') return;
    const timer = window.setTimeout(() => setRevealMusic(false), 3750);
    return () => window.clearTimeout(timer);
  }, [stage]);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [result, setResult] = useState<GachaDraw | null>(null);
  const [light, setLight] = useState<GachaLight>('white');
  const [sfx, setSfx] = useState<Sfx | null>(null);
  const [joined, setJoined] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const timers = useRef(new Set<number>());
  const frame = useRef(0);
  const sfxKey = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      timers.current.forEach((timer) => window.clearTimeout(timer));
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

  const playOpening = (draw: GachaDraw) => {
    sound.pop();
    sound.fanfare(capsuleLight(draw) === 'rainbow' ? 3 : draw.rarity);
    setRevealMusic(true);
  };

  const reveal = (r: GachaDraw) => {
    busy.current = false;
    setStage('reveal');
    const color = capsuleLight(r);
    setLight(color);
    setSfx(null);
    if (reduced) return;
    const colors = LIGHT_STARS[color];
    const big = r.rarity >= 2 || r.isNew || r.shiny;
    fx()?.ring(CENTER[0], CENTER[1], colors[0], 260);
    fx()?.stars(CENTER[0], CENTER[1], big ? 26 + r.rarity * 6 : 12, big ? 1.3 : 0.9, colors);
    if (r.shiny || r.rarity === 3) fx()?.fountain(CENTER[0], CENTER[1] + 270, 40, colors);
    if (r.isNew || r.rarity >= 2) fx()?.confetti(r.rarity === 3 ? 130 : r.shiny || r.rarity === 2 ? 90 : 60);
    if (r.rarity === 3) fx()?.ring(CENTER[0], CENTER[1], colors[2], 420);
  };

  const later = (action: () => void, delay: number) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      action();
    }, delay);
    timers.current.add(timer);
  };

  const vibrate = (kind: Parameters<typeof playHaptic>[0]) => {
    if (!supportsNativeHapticSwitch()) playHaptic(kind, reduced);
  };

  const roll = (mode: 'daily' | 'medal') => {
    if (busy.current) return;
    const r = mode === 'daily' ? drawDailyGacha() : drawGacha({ mode: 'medal' });
    if (!r) return;
    sound.handle();
    // The store has already committed the draw, including costs and rewards.
    busy.current = true;
    vibrate('warning');
    setBatch([]);
    setResult(r);
    const color = capsuleLight(r);
    setLight(color === 'rainbow' && lightSteps(color, Math.random)[2] === 'gold' ? 'gold' : 'white');
    setKnocks(0);
    setLocked(false);
    setJoined(false);
    setSfx(null);
    setStage(reduced ? 'knocking' : 'rolling');
    if (reduced) return;

    frame.current = requestAnimationFrame(() => {
      const root = rootRef.current;
      if (!root) return;
      const $ = (selector: string) => root.querySelector(selector);
      const capsule = $('.gacha-capsule');
      tlRef.current?.kill();
      tlRef.current = gsap.timeline({ onComplete: () => {
        gsap.set(capsule, { clearProps: 'transform,opacity' });
        setSfx(null);
        setStage('knocking');
      } })
        .set(capsule, { opacity: 0, y: 150, scale: 0.3 }, 0)
        .to($('.gacha-handle'), { rotation: 360, duration: 0.55, ease: 'power2.inOut' }, 0)
        .call(() => pop('ガチャッ！', 'plain', 170, -150, 8), [], 0.12)
        .to($('.gacha-machine'), { opacity: 0.18, scale: 0.92, duration: 0.3 }, 0.6)
        .to(capsule, { opacity: 1, duration: 0.05 }, 0.55)
        .to(capsule, { y: 0, scale: 1, duration: 0.42, ease: 'bounce.out' }, 0.55);
    });
  };

  const knock = () => {
    if (!result || stage !== 'knocking' || locked) return;
    const color = capsuleLight(result);
    const next = knocks + 1;
    const rainbow = color === 'rainbow';
    const last = next >= (rainbow ? 3 : 2);
    const promotion = rainbow && next === 2;
    // Each accepted gesture plays just one pattern, or one native switch tick on iOS.
    vibrate(last ? (rainbow ? 'burst' : 'quick') : promotion ? 'sweep' : color === 'gold' ? 'quick' : 'ally');
    setKnocks(next);
    sound.knock(next, last ? color : light);
    if (last) {
      playOpening(result);
      setLight(color);
      if (reduced) {
        reveal(result);
        return;
      }
      setStage('opening');
      pop(rainbow ? OPEN_WORD[3] : OPEN_WORD[result.rarity], 'boom', 0, -190, -5);
      fx()?.stars(CENTER[0], CENTER[1], rainbow ? 34 : 14, 1.1, LIGHT_STARS[color]);
      later(() => reveal(result), 290);
      return;
    }
    if (promotion || (!rainbow && color !== 'white')) {
      if (light !== color) sound.promote(color);
      setLight(color);
      if (!reduced) {
        pop(promotion ? '✨ にじいろに ひかった！' : 'ピカッ！', 'flash', 0, -174, 0);
        fx()?.ring(CENTER[0], CENTER[1], LIGHT_STARS[color][0], promotion ? 270 : 150);
      }
    }
    if (!reduced) {
      setLocked(true);
      later(() => setLocked(false), KNOCK_MS);
    }
  };

  useEffect(() => {
    if (stage !== 'knocking' || locked) return;
    const timeout = window.setTimeout(knock, knocks === 0 ? IDLE_OPEN_MS : 900);
    return () => window.clearTimeout(timeout);
  }, [stage, knocks, locked, result, reduced]);

  const openCard = (index: number) => {
    if (batchOpened.current.has(index)) return;
    const order = batchOpened.current.size;
    batchOpened.current.add(index);
    const draw = batch[index];
    const color = capsuleLight(draw);
    sound.knock(2, color);
    sound.capsule(order, color);
    if (color === 'gold' || color === 'rainbow') sound.promote('gold');
    setOpening((previous) => [...previous, index]);
    if (!reduced) {
      const card = batchRef.current?.children[index];
      const point = card && stagePoint(card, 0.5, 0.5);
      if (point) fx()?.stars(point[0], point[1], color === 'rainbow' ? 20 : 10, 0.8, LIGHT_STARS[color]);
    }
    const finish = () => setOpened((previous) => [...previous, index]);
    if (reduced) finish();
    else later(finish, 190);
  };

  const openRemaining = () => {
    if (openAll) return;
    vibrate('quick');
    setOpenAll(true);
    batch.map((_, index) => index).filter((index) => !batchOpened.current.has(index))
      .forEach((index, step) => later(() => openCard(index), 95 * step));
  };

  useEffect(() => {
    if (!batch.length || opened.length !== batch.length) return;
    busy.current = false;
    setRevealMusic(true);
    setStage('reveal');
    sound.fanfare(batch.reduce<GachaRarity>((best, draw) => {
      const rarity = capsuleLight(draw) === 'rainbow' ? 3 : draw.rarity;
      return rarity > best ? rarity : best;
    }, 1));
  }, [batch, opened]);

  const rollFive = () => {
    if (busy.current) return;
    const results = drawFiveGacha();
    if (!results) return;
    sound.handle();
    batchOpened.current.clear();
    busy.current = true;
    vibrate('warning');
    setResult(null);
    setOpened([]);
    setOpening([]);
    setOpenAll(false);
    setBatch(results);
    setStage('rolling');
  };

  const onSkip = () => {
    if (!result || stage === 'reveal') return;
    cancelAnimationFrame(frame.current);
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
    tlRef.current?.kill();
    const capsule = rootRef.current?.querySelector('.gacha-capsule');
    if (capsule) gsap.set(capsule, { clearProps: 'transform,opacity' });
    if (stage !== 'opening') playOpening(result);
    reveal(result);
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
  const playing = stage !== 'idle' && stage !== 'reveal';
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
  const machineFree = playing ? !!result?.free : hasTicket;
  const machineGold = playing ? !!result?.boosted : goldNext;
  const machineRateUp = playing ? !!result?.rateUp : hasTicket;
  const dailyMode = stage === 'idle' ? hasTicket : !!result?.free;
  const mileage = save.gachaCount % MILEAGE_GOAL;
  const shardsEarned = batch.length ? batch.reduce((total, draw) => total + draw.shardsEarned, 0) : result?.shardsEarned ?? 0;

  return (
    <div
      className={`screen gacha-screen gacha-stage-${stage}${reduced ? ' gacha-reduced' : ''}`}
      ref={rootRef}
      style={fit.portrait ? ({ '--cy': `${CENTER[1]}px` } as CSSProperties) : undefined}
    >
      <Backdrop variant="night" />
      <div className={`gacha-shake${stage === 'knocking' && light === 'rainbow' ? ' gacha-promoted' : ''}`}>
        <div className={`gacha-lines gacha-lines-${light}`} aria-hidden="true" />
        <div className={`gacha-light gacha-light-${light}`} aria-hidden="true" />

        {batch.length === 0 && (stage === 'idle' || (playing && stage !== 'opening')) && (
          <div className={`gacha-machine${machineGold ? ' gacha-machine-gold' : machineRateUp ? ' gacha-machine-rateup' : ''}`}>
            <Machine free={machineFree} gold={machineGold} />
          </div>
        )}

        {result && playing && (
          <div className={`gacha-capsule gacha-capsule-${light}`}>
            <HapticButton
              reduced={reduced}
              className="gacha-knock-target"
              aria-label="カプセルを あける"
              disabled={stage !== 'knocking' || locked}
              onClick={knock}
            >
              <span className="gacha-knock-art" key={knocks} data-knocks={knocks}>
                <Capsule light={light} cracks={knocks} />
              </span>
              {stage === 'knocking' && <span className="gacha-knock-hint">👆 タップして あけよう！</span>}
            </HapticButton>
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
        <section className="gacha-batch" aria-label="5れんガチャの けっか">
          <h2>{playing ? `${opened.length} / 5 オープン` : '5れんの けっか'}</h2>
          <div className="gacha-batch-grid" ref={batchRef}>
            {batch.map((draw, index) => {
              const gear = shopItem(draw.equipmentReward?.id);
              const isOpen = opened.includes(index);
              const isOpening = opening.includes(index) && !isOpen;
              const color = capsuleLight(draw);
              return (
                <div className={`gacha-batch-card${isOpen || isOpening ? ` gacha-batch-${color}` : ''}`} key={index}>
                  {isOpen ? <>
                    <Mon id={draw.id} size={fit.portrait ? 84 : 105} shiny={draw.shiny} aura />
                    <strong>{MONS[draw.id].name}</strong>
                    <RarityStars rarity={draw.rarity} size={14} />
                    {draw.isNew && <small>NEW!</small>}
                    {draw.shiny && <small>✦ いろちがい</small>}
                    {gear && <small className="equipment-frame gacha-equipment-tag" data-rarity={gear.rarity}>
                      <EquipmentStars rarity={gear.rarity} /> そうび
                    </small>}
                  </> : (
                    <HapticButton
                      reduced={reduced}
                      rapidTap
                      className={`gacha-batch-target${isOpening ? ' gacha-card-opening' : ''}`}
                      aria-label={`${index + 1}ばんの カプセルを あける`}
                      disabled={isOpening || openAll}
                      onClick={() => {
                        vibrate(color === 'rainbow' ? 'burst' : 'quick');
                        openCard(index);
                      }}
                    >
                      <Capsule light={isOpening ? color : 'white'} />
                    </HapticButton>
                  )}
                </div>
              );
            })}
          </div>
          {playing && (
            <HapticButton reduced={reduced} rapidTap className="btn btn-primary gacha-open-all" disabled={openAll} onClick={openRemaining}>
              ✨ ぜんぶ あける！
            </HapticButton>
          )}
        </section>
      )}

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
      {playing && result && <button className="skip-note gacha-skip" onClick={onSkip}>スキップ</button>}
    </div>
  );
}
