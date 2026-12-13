import { sfx as sound } from '../audio/sfx';
import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';

export interface DiceOverlayProps {
  target: 1 | 2 | 3;
  reduced: boolean;
  onImpact: () => void;
  onComplete: () => void;
}

const SKIP_GRACE_MS = 160;

/** サイコロの めん（1〜3 の おおきな め）。完全無音。 */
function DiceFaceSvg({ value }: { value: 1 | 2 | 3 }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <rect x={4} y={4} width={92} height={92} rx={18} fill={value === 3 ? '#fff7d6' : value === 2 ? '#f2faff' : '#fff7fa'} stroke="#241445" strokeWidth={6} />
      <rect x={11} y={11} width={78} height={78} rx={12} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={4} />
      {value === 1 && (
        <>
          <circle cx={50} cy={50} r={20} fill="#ff5d8f" stroke="#241445" strokeWidth={5} />
          <circle cx={43} cy={43} r={5.5} fill="#fff" opacity={0.75} />
        </>
      )}
      {value === 2 && (
        <>
          <circle cx={31} cy={31} r={12.5} fill="#29a3ff" stroke="#241445" strokeWidth={4.5} />
          <circle cx={69} cy={69} r={12.5} fill="#29a3ff" stroke="#241445" strokeWidth={4.5} />
          <circle cx={27} cy={27} r={3.5} fill="#fff" opacity={0.7} />
          <circle cx={65} cy={65} r={3.5} fill="#fff" opacity={0.7} />
        </>
      )}
      {value === 3 && (
        <>
          {[
            [27, 27],
            [50, 50],
            [73, 73],
          ].map(([cx, cy], i) => (
            <g key={i} transform={`translate(${cx} ${cy})`}>
              <circle r={11.5} fill="#ff9f1c" stroke="#241445" strokeWidth={4.2} />
              <circle cx={-3} cy={-3} r={3} fill="#fff7ae" opacity={0.85} />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

/**
 * 立体サイコロ（3D CSS + GSAP）の 無音ダイナミック演出。
 * たかく はねて 回転 → 着地で 画面シェイク ＋「ドン！！」＋ 星パーティクル。
 * タップで スキップ可。「演出ひかえめ」時は 回転・シェイクを 省く。
 */
export function DiceOverlay({ target, reduced, onImpact, onComplete }: DiceOverlayProps) {
  const { portrait } = useStage();
  const [landed, setLanded] = useState(false);
  const cubeRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const koroRef = useRef<HTMLDivElement>(null);
  const donRef = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const startedAtRef = useRef(performance.now());
  const doneRef = useRef(false);
  const onImpactRef = useRef(onImpact);
  const onCompleteRef = useRef(onComplete);
  onImpactRef.current = onImpact;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const cube = cubeRef.current;
    const wrap = wrapRef.current;
    const shadow = shadowRef.current;
    const koro = koroRef.current;
    const don = donRef.current;
    const num = numRef.current;
    if (!cube || !wrap || !shadow || !koro || !don || !num) return;

    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      onCompleteRef.current();
    };

    // 720度（2回転）＋ ねらいの面（1: 正面 / 2: みぎ面 / 3: うえ面）
    const endX = target === 3 ? 630 : 720;
    const endY = target === 2 ? 630 : 720;
    const jumpY = portrait ? -160 : -190;

    const tl = gsap.timeline({ onComplete: finish });
    tlRef.current = tl;
    startedAtRef.current = performance.now();

    const stopRoll = reduced ? undefined : sound.diceRoll();
    const land = () => {
      stopRoll?.();
      sound.diceLand(target);
      setLanded(true);
    };

    if (reduced) {
      tl.set(cube, { rotateX: endX % 360, rotateY: endY % 360, rotateZ: 0 }, 0)
        .set(koro, { opacity: 0 }, 0)
        .call(land, [], 0.15)
        .fromTo(wrap, { y: -24, scale: 0.85, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.25, ease: 'power2.out' }, 0)
        .fromTo(don, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.2, ease: 'power2.out' }, 0.15)
        .fromTo(num, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out' }, 0.2)
        .to({}, { duration: 0.01 }, 1.05);
      return () => {
        tl.kill();
      };
    }

    tl.set(don, { opacity: 0, scale: 0.3 }, 0)
      .set(num, { opacity: 0, scale: 0.4, y: 20 }, 0)
      .set(cube, { rotateX: 20, rotateY: -25, rotateZ: 0 }, 0)
      // 1. ため（スカッシュ）
      .to(wrap, { scaleX: 1.18, scaleY: 0.8, y: 12, duration: 0.1, ease: 'power2.out' }, 0)
      .to(shadow, { scaleX: 1.15, opacity: 0.75, duration: 0.1 }, 0)
      // 2. たかく はねて 回転 ＋「コロコロ…」
      .to(wrap, { y: jumpY, scaleX: 0.94, scaleY: 1.08, duration: 0.44, ease: 'power2.out' }, 0.1)
      .to(shadow, { scaleX: 0.42, scaleY: 0.65, opacity: 0.3, duration: 0.44, ease: 'power2.out' }, 0.1)
      .to(cube, { rotateX: endX - 360, rotateY: endY - 360, rotateZ: 180, duration: 0.44, ease: 'none' }, 0.1)
      .fromTo(koro, { opacity: 0, y: 16, scale: 0.6 }, { opacity: 1, y: 0, scale: 1, duration: 0.18, ease: 'back.out(2)' }, 0.12)
      // 3. 落下して 着地へ
      .to(wrap, { y: 0, scaleX: 1.02, scaleY: 0.98, duration: 0.3, ease: 'power3.in' }, 0.54)
      .to(shadow, { scaleX: 1.1, scaleY: 1, opacity: 0.78, duration: 0.3, ease: 'power3.in' }, 0.54)
      .to(cube, { rotateX: endX, rotateY: endY, rotateZ: 0, duration: 0.3, ease: 'power2.out' }, 0.54)
      .to(koro, { opacity: 0, y: -16, duration: 0.12 }, 0.76)
      // 4. 着地インパクト（画面シェイク ＋「ドン！！」＋ 星パーティクル ＋ おおきな出目）
      .call(
        () => {
          land();
          onImpactRef.current();
          const pt = stagePoint(wrapRef.current, 0.5, 0.5);
          if (pt) {
            const colors = target === 3 ? ['#ffd23f', '#ffffff', '#ff8fb4', '#6ac6ff'] : ['#ffe066', '#ffffff', '#6ac6ff'];
            fx()?.ring(pt[0], pt[1], target === 3 ? '#ffd23f' : '#ffffff', 190);
            fx()?.stars(pt[0], pt[1], target === 3 ? 26 : 18, target === 3 ? 1.25 : 1.0, colors);
          }
        },
        [],
        0.84,
      )
      .to(wrap, { scaleX: 1.24, scaleY: 0.76, y: 8, duration: 0.08, ease: 'power2.out' }, 0.84)
      .to(wrap, { y: -32, scaleX: 0.96, scaleY: 1.05, duration: 0.12, ease: 'power2.out' }, 0.92)
      .to(wrap, { y: 0, scaleX: 1, scaleY: 1, duration: 0.24, ease: 'bounce.out' }, 1.04)
      .fromTo(don, { opacity: 0, scale: 0.25, rotation: -16 }, { opacity: 1, scale: 1.12, rotation: -6, duration: 0.16, ease: 'back.out(3)' }, 0.84)
      .to(don, { scale: 1, duration: 0.16, ease: 'power1.out' }, 1.0)
      .fromTo(num, { opacity: 0, scale: 0.35, y: 24 }, { opacity: 1, scale: 1.14, y: 0, duration: 0.2, ease: 'back.out(2.6)' }, 0.92)
      .to(num, { scale: 1, duration: 0.16, ease: 'power1.out' }, 1.12)
      .to({}, { duration: 0.01 }, 1.85);

    return () => {
      stopRoll?.();
      tl.kill();
    };
  }, [target, reduced, portrait]);

  const onSkip = () => {
    if (performance.now() - startedAtRef.current < SKIP_GRACE_MS) return;
    tlRef.current?.progress(1);
  };

  return (
    <div className={`overlay dice-overlay${landed ? ' dice-landed' : ''}`} onPointerDown={onSkip} role="dialog" aria-label="サイコロを ふっている">
      <div className="dice-stage">
        <div className="dice-word dice-word-koro outlined" ref={koroRef}>
          コロコロ…
        </div>
        <div className="dice-word dice-word-don outlined" ref={donRef}>
          ドン！！
        </div>

        <div className="dice-shadow" ref={shadowRef} aria-hidden="true" />
        <div className="dice-cube-wrap" ref={wrapRef}>
          <div className="dice-cube" ref={cubeRef} data-target={target}>
            <div className="dice-face dice-face-front">
              <DiceFaceSvg value={1} />
            </div>
            <div className="dice-face dice-face-back">
              <DiceFaceSvg value={1} />
            </div>
            <div className="dice-face dice-face-right">
              <DiceFaceSvg value={2} />
            </div>
            <div className="dice-face dice-face-left">
              <DiceFaceSvg value={2} />
            </div>
            <div className="dice-face dice-face-top">
              <DiceFaceSvg value={3} />
            </div>
            <div className="dice-face dice-face-bottom">
              <DiceFaceSvg value={3} />
            </div>
          </div>
        </div>

        <div className={`dice-result-badge dice-result-${target}`} ref={numRef}>
          <span className="dice-result-num outlined">{target}</span>
          <span className="dice-result-text">{target}マス すすむ！</span>
        </div>
      </div>

      <p className="skip-note">タップで スキップ</p>
    </div>
  );
}
