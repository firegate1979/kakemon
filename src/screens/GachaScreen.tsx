import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Backdrop, MedalCounter, Stars, TypeBadge } from '../components/ui';
import { MONS } from '../data/monsters';
import { GACHA_COST, type GachaResult } from '../engine/gacha';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

type Stage = 'idle' | 'rolling' | 'silhouette' | 'reveal';

const CENTER_LANDSCAPE: [number, number] = [512, 350];
const CAPSULE_COLORS = ['#ff6f91', '#4dc3ff', '#ffd23f', '#7bd86a', '#c07bff', '#ff9f43', '#3fd0c9'];
const LIGHT_STARS: Record<GachaResult['light'], string[]> = {
  white: ['#ffffff', '#e8f1ff'],
  blue: ['#6ac6ff', '#ffffff', '#b8e6ff'],
  gold: ['#ffd23f', '#fff7ae', '#ffffff'],
  rainbow: ['#ff5d8f', '#ffd23f', '#4dc3ff', '#7bd86a', '#c07bff'],
};

function Machine() {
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
            <path d={`M${x - 23} ${y} a23 23 0 0 1 46 0 Z`} fill={CAPSULE_COLORS[c]} />
          </g>
        ))}
        <path d="M66 96 a90 100 0 0 1 60 -42" fill="none" stroke="#fff" strokeWidth={9} opacity={0.75} />
        <rect x={26} y={176} width={248} height={28} rx={12} fill="#ffd23f" />
        <path d="M40 204 H260 L272 360 a16 16 0 0 1 -16 16 H44 a16 16 0 0 1 -16 -16 Z" fill="#ff5d6e" />
        <rect x={58} y={226} width={86} height={56} rx={10} fill="#fff3b0" />
        <text x={101} y={266} textAnchor="middle" fontSize={34} fontWeight={900} fill="#241445" stroke="none">
          20
        </text>
        <g className="gacha-handle">
          <circle cx={204} cy={256} r={36} fill="#fff" />
          <rect x={194} y={222} width={20} height={68} rx={8} fill="#ffd23f" />
        </g>
        <path d="M104 312 h92 v44 a10 10 0 0 1 -10 10 h-72 a10 10 0 0 1 -10 -10 Z" fill="#3a2060" />
        <rect x={14} y={372} width={272} height={22} rx={10} fill="#c83a52" />
      </g>
    </svg>
  );
}

function Capsule({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 160 160" width={160} height={160} overflow="visible" aria-hidden="true">
      <g stroke="#241445" strokeWidth={7} strokeLinejoin="round">
        <g className="capsule-bottom">
          <path d="M12 80 a68 68 0 0 0 136 0 Z" fill="#fff" />
        </g>
        <g className="capsule-top">
          <path d="M12 80 a68 68 0 0 1 136 0 Z" fill={color} />
          <path d="M36 52 a50 50 0 0 1 34 -26" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.7} />
        </g>
        <rect x={8} y={72} width={144} height={16} rx={8} fill="#fff3b0" />
      </g>
    </svg>
  );
}

export function GachaScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const drawGacha = useGame((s) => s.drawGacha);
  const reduced = save.reducedFx;
  const fit = useStage();
  // 光・マシン・カプセルの中心。たてむきは 下のボタン3つぶんを あけて、高さに合わせる
  const CENTER: [number, number] = fit.portrait ? [fit.w / 2, clamp(Math.round(fit.h * 0.44), 340, fit.h - 480)] : CENTER_LANDSCAPE;

  const [stage, setStage] = useState<Stage>('idle');
  const [result, setResult] = useState<GachaResult | null>(null);
  const [capsuleColor, setCapsuleColor] = useState(CAPSULE_COLORS[0]);

  const rootRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const startedRef = useRef(0);

  useEffect(
    () => () => {
      tlRef.current?.kill();
      fx()?.clear();
    },
    [],
  );

  const canDraw = save.medals >= GACHA_COST;

  const reveal = (r: GachaResult) => {
    setStage('reveal');
    const colors = LIGHT_STARS[r.light];
    fx()?.ring(CENTER[0], CENTER[1], colors[0], 260);
    fx()?.stars(CENTER[0], CENTER[1], r.isNew || r.shiny ? 26 : 12, r.isNew || r.shiny ? 1.3 : 0.9, colors);
    if (r.shiny) fx()?.fountain(CENTER[0], CENTER[1] + 270, 40, colors);
    if (r.isNew) fx()?.confetti(r.shiny ? 110 : 60);
  };

  const roll = () => {
    if (stage === 'rolling' || stage === 'silhouette') return;
    const r = drawGacha(); // 結果はここで確定・保存（演出の途中でやめても なくならない）
    if (!r) return;
    setResult(r);
    setCapsuleColor(CAPSULE_COLORS[Math.floor(Math.random() * CAPSULE_COLORS.length)]);
    setStage('rolling');
    startedRef.current = performance.now();

    // DOM が描かれてからタイムラインを組む
    requestAnimationFrame(() => {
      const root = rootRef.current;
      if (!root) return;
      const $ = (sel: string) => root.querySelector(sel);
      const machine = $('.gacha-machine');
      const handle = $('.gacha-handle');
      const capsule = $('.gacha-capsule');
      const top = $('.capsule-top');
      const bottom = $('.capsule-bottom');
      const light = $('.gacha-light');

      const tl = gsap.timeline({ onComplete: () => reveal(r) });
      tl.set(capsule, { opacity: 0, x: 0, y: 150, scale: 0.3, rotation: 0 }, 0)
        .set([top, bottom], { y: 0, rotation: 0, opacity: 1 }, 0)
        .set(light, { opacity: 0, scale: 0.4 }, 0)
        // ハンドルが まわる → マシンが ガタガタ
        .to(handle, { rotation: 360, duration: 0.55, ease: 'power2.inOut', transformOrigin: '50% 50%' }, 0)
        .to(machine, { keyframes: { x: [0, -7, 7, -5, 5, 0], easeEach: 'none' }, duration: 0.4 }, 0.3)
        // カプセルが ころん
        .to(capsule, { opacity: 1, duration: 0.05 }, 0.62)
        .to(capsule, { y: 0, scale: 1, duration: 0.45, ease: 'bounce.out' }, 0.62)
        .to(machine, { opacity: 0.18, scale: 0.92, duration: 0.3 }, 0.7)
        // カプセルが ゆれる（だんだん大きく）
        .to(capsule, { keyframes: { rotation: [0, -10, 10, 0], easeEach: 'sine.inOut' }, duration: 0.32 }, 1.2)
        .to(capsule, { keyframes: { rotation: [0, -16, 16, 0], easeEach: 'sine.inOut' }, duration: 0.32 }, 1.62)
        .to(capsule, { keyframes: { rotation: [0, -24, 24, -12, 0], scale: [1, 1.08, 1.08, 1.12, 1.15], easeEach: 'sine.inOut' }, duration: 0.42 }, 2.04)
        // 光（白・青・金・虹）
        .to(light, { opacity: reduced ? 0.6 : 1, scale: 1, duration: 0.3, ease: 'power2.out' }, 2.5)
        .to(top, { y: -90, rotation: -24, opacity: 0, duration: 0.3, ease: 'power2.out' }, 2.56)
        .to(bottom, { y: 70, rotation: 12, opacity: 0, duration: 0.3, ease: 'power2.out' }, 2.56)
        .to(capsule, { opacity: 0, duration: 0.2 }, 2.7)
        // シルエット「だれかな…？」
        .call(() => setStage('silhouette'), [], 2.75)
        .to(light, { opacity: reduced ? 0.45 : 0.8, duration: 0.3 }, 2.9)
        .to({}, { duration: 0.9 }, 2.9)
        .to(light, { opacity: 0.35, duration: 0.25 }, 3.8);
      tlRef.current?.kill();
      tlRef.current = tl;
    });
  };

  const onSkip = () => {
    if (stage !== 'rolling' && stage !== 'silhouette') return;
    if (performance.now() - startedRef.current < 250) return;
    tlRef.current?.progress(1);
  };

  const mon = result ? MONS[result.id] : null;
  const playing = stage === 'rolling' || stage === 'silhouette';

  return (
    <div
      className="screen gacha-screen"
      ref={rootRef}
      style={fit.portrait ? ({ '--cy': `${CENTER[1]}px` } as CSSProperties) : undefined}
      onPointerDown={onSkip}
    >
      <Backdrop variant="night" />
      <header className="home-head">
        <h1 className="home-title outlined">メダルガチャ</h1>
        <MedalCounter value={save.medals} />
      </header>

      <div className={`gacha-light gacha-light-${result?.light ?? 'white'}`} aria-hidden="true" />

      {(stage === 'idle' || stage === 'rolling') && (
        <div className="gacha-machine">
          <Machine />
        </div>
      )}

      <div className="gacha-capsule">
        <Capsule color={capsuleColor} />
      </div>

      {stage === 'silhouette' && result && (
        <div className="gacha-mon gacha-mon-silhouette">
          <Mon id={result.id} size={300} silhouette />
          <p className="gacha-who outlined">だれかな…？</p>
        </div>
      )}

      {stage === 'reveal' && result && mon && (
        <div className="gacha-mon gacha-mon-reveal">
          {result.isNew && <span className="stamp-new">NEW!</span>}
          {result.shiny && <span className="stamp-shiny">いろちがい！</span>}
          <Mon id={result.id} size={300} shiny={result.shiny} bob />
          <p className="gacha-name outlined">
            {mon.name} <TypeBadge type={mon.type} />
          </p>
          <p className="gacha-message">
            {result.isNew ? `${mon.name}が なかまに なった！` : result.newShiny ? `いろちがいの ${mon.name}だ！` : `${mon.name}と もっと なかよく なった！`}
          </p>
          {!result.isNew && (
            <p className={`gacha-kizuna${result.kizunaUp ? ' kizuna-up' : ''}`}>
              キズナ <Stars count={result.kizuna} />
            </p>
          )}
        </div>
      )}

      {!playing && (
        <div className="gacha-buttons">
          {canDraw ? (
            <button className="btn btn-gacha btn-ready btn-big" onClick={roll}>
              {stage === 'reveal' ? 'もういちど まわす！' : 'まわす！'}
              <small>{GACHA_COST}メダル</small>
            </button>
          ) : (
            <div className="btn btn-big btn-locked">
              あと {GACHA_COST - save.medals}メダル
              <small>ぼうけんで あつめよう</small>
            </div>
          )}
          {stage === 'reveal' && (
            <button className="btn btn-big" onClick={() => go('zukan')}>
              ずかんを みる
            </button>
          )}
          <button className="btn btn-big" onClick={() => go('home')}>
            ホームへ
          </button>
        </div>
      )}
      {playing && <p className="skip-note">タップで スキップ</p>}
    </div>
  );
}
