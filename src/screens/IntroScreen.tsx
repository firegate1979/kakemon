import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { BlockDiagram } from '../components/BlockDiagram';
import { Backdrop } from '../components/ui';
import { partnerMonId } from '../data/monsters';
import { stageOf } from '../data/stages';
import { introSeen } from '../store/saveData';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

/** とびいし9この位置（ステージ座標・石の中心）。よこむき用。 */
const STONES_LANDSCAPE: [number, number][] = [
  [150, 590],
  [222, 506],
  [306, 566],
  [382, 474],
  [466, 530],
  [538, 434],
  [620, 490],
  [668, 384],
  [600, 290],
];
const START_LANDSCAPE: [number, number] = [80, 644];
const MON = 104;

/** たてむき: 下の段を右へ4こ → 折り返して → 上の段を左へ4こ。[x, 下からの高さ] */
const STONES_PORTRAIT: [number, number][] = [
  [176, 10],
  [262, 62],
  [345, 8],
  [435, 60],
  [470, 140],
  [385, 222],
  [290, 168],
  [195, 226],
  [105, 170],
];

interface IntroLayout {
  stones: [number, number][];
  start: [number, number];
  /** たてむきの いけ の位置（よこむきは CSS のまま） */
  pond?: { top: number; height: number };
  blockSize: number;
}

function introLayout(stage: { h: number; portrait: boolean }): IntroLayout {
  if (!stage.portrait) return { stones: STONES_LANDSCAPE, start: START_LANDSCAPE, blockSize: 26 };
  // 下の 270px は ブロック図のパネル。のこりを いけ にして、高さに合わせて石の間を ひろげる
  const base = stage.h - 340;
  const u = clamp((base - 330) / 170, 1, 1.9);
  const stones = STONES_PORTRAIT.map(([x, up]): [number, number] => [x, Math.round(base - up * u)]);
  const top = Math.round(base - 226 * u) - 96;
  return { stones, start: [68, base + 12], pond: { top, height: stage.h - 282 - top }, blockSize: 20 };
}

export function IntroScreen() {
  const save = useGame((s) => s.save);
  const finishIntro = useGame((s) => s.finishIntro);
  const introReturnTo = useGame((s) => s.introReturnTo);
  const go = useGame((s) => s.go);
  const [step, setStep] = useState(0); // いま何こ とんだか
  const [busy, setBusy] = useState(false);
  const [wiggle, setWiggle] = useState<number | null>(null);
  const monRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  // いまの しまの とびいし（1とび・5とび・2とび・10とび・3とび）
  const DAN = save.currentDan;
  const seen = introSeen(save, DAN);
  const stage = useStage();
  const { stones: STONES, start: START, pond, blockSize } = introLayout(stage);
  const done = step >= STONES.length;

  useEffect(() => () => void tlRef.current?.kill(), []);

  const posFor = (n: number): [number, number] => (n === 0 ? START : STONES[n - 1]);

  // 向きが変わったら、あいぼうを いまの石の上に おきなおす
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    const el = monRef.current;
    if (!el) return;
    tlRef.current?.progress(1);
    const [x, y] = posFor(stepRef.current);
    gsap.set(el, { x, y, scaleX: 1, scaleY: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.portrait, stage.h]);

  const onStone = (i: number) => {
    if (busy || done) return;
    if (i !== step) {
      // ちがう石: 責めずに ぷるぷる するだけ
      setWiggle(i);
      window.setTimeout(() => setWiggle((w) => (w === i ? null : w)), 400);
      return;
    }
    const [tx, ty] = STONES[i];
    const el = monRef.current;
    setBusy(true);
    const land = () => {
      setStep(i + 1);
      setBusy(false);
      fx()?.ring(tx, ty, '#ffffff', 90);
      fx()?.stars(tx, ty - 30, i === STONES.length - 1 ? 26 : 9, i === STONES.length - 1 ? 1.2 : 0.6);
      if (i === STONES.length - 1) fx()?.confetti(80);
    };
    if (!el) {
      land();
      return;
    }
    const [fromX, fromY] = posFor(i);
    const peak = Math.min(fromY, ty) - 90;
    const tl = gsap.timeline({ onComplete: land });
    tl.to(el, { scaleY: 0.8, scaleX: 1.15, duration: 0.08, ease: 'power1.out' })
      .to(el, { x: tx, duration: 0.34, ease: 'none' }, 0.08)
      .to(el, { y: peak, scaleY: 1.12, scaleX: 0.92, duration: 0.17, ease: 'power2.out' }, 0.08)
      .to(el, { y: ty, scaleY: 1, scaleX: 1, duration: 0.17, ease: 'power2.in' }, 0.25)
      .to(el, { scaleY: 0.78, scaleX: 1.2, duration: 0.06, ease: 'power1.out' })
      .to(el, { scaleY: 1, scaleX: 1, duration: 0.22, ease: 'elastic.out(1.2, 0.4)' });
    tl.set(el, { x: fromX, y: fromY }, 0);
    tlRef.current = tl;
  };

  return (
    <div className="screen intro-screen">
      <Backdrop variant="pond" theme={stageOf(DAN).theme === 'hama' || stageOf(DAN).theme === 'umi' ? undefined : stageOf(DAN).theme} />
      <div className="intro-pond" style={pond} aria-hidden="true" />

      <div className="speech intro-speech">
        {done ? (
          <>
            <b>{DAN}とび マスター！</b> {DAN}が 9こで {DAN * 9}！
          </>
        ) : step === 0 ? (
          <>
            とびいしを <b>
              {DAN}、{DAN * 2}、{DAN * 3}…
            </b>
            と じゅんばんに タップ！
          </>
        ) : (
          <>
            <b>{DAN}</b>が <b>{step}</b>こで <b className="speech-answer">{DAN * step}</b>！ つぎは…？
          </>
        )}
      </div>

      <div className="intro-start" style={{ left: START[0] - 70, top: START[1] - 6 }} />
      {STONES.map(([x, y], i) => {
        const state = i < step ? ' stone-done' : i === step ? ' stone-next' : '';
        return (
          <button
            key={i}
            className={`stone${state}${wiggle === i ? ' stone-wiggle' : ''}`}
            style={{ left: x - 46, top: y - 34 }}
            onClick={() => onStone(i)}
            aria-label={`${DAN * (i + 1)}`}
          >
            <span className="stone-num">{DAN * (i + 1)}</span>
          </button>
        );
      })}
      {done && <div className="intro-goal outlined" style={{ left: STONES[8][0] - 70, top: STONES[8][1] - 168 }}>ゴール！</div>}

      <div
        ref={monRef}
        className="intro-mon"
        style={{ transform: `translate(${posFor(0)[0]}px, ${posFor(0)[1]}px)`, marginLeft: -MON / 2, marginTop: -MON + 14 }}
      >
        <Mon id={partnerId} size={MON} />
      </div>

      <aside className="intro-panel">
        <p className="intro-panel-title">{DAN}この ブロックが…</p>
        <div className="intro-blocks">
          {step === 0 ? <p className="intro-panel-empty">とぶと ブロックが ふえるよ</p> : <BlockDiagram rows={step} cols={DAN} size={DAN > 10 ? (DAN > 15 ? 5 : 7) : DAN > 5 ? Math.round(blockSize * 0.46) : blockSize} labelSize={DAN > 10 ? 12 : DAN > 5 ? Math.round(blockSize * 0.46 * 1.25) : undefined} labels animate={false} highlightRow={step} />}
        </div>
        <p className="intro-equation">
          {step === 0 ? (
            <span className="intro-eq-wait">？</span>
          ) : (
            <span key={step} className="pop-in">
              {DAN} × {step} = <b>{DAN * step}</b>
            </span>
          )}
        </p>
      </aside>

      {done && (
        <button className="btn btn-primary btn-big intro-next" onClick={finishIntro}>
          {seen ? 'もどる' : 'ぼうけんへ しゅっぱつ！'}
        </button>
      )}
      {seen && !done && (
        <button className="btn btn-small corner-btn" onClick={() => go(introReturnTo)}>
          もどる
        </button>
      )}
    </div>
  );
}
