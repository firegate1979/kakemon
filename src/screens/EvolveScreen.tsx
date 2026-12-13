import { sfx as sound } from '../audio/sfx';
import { HapticButton } from '../components/HapticButton';
import { useSceneBgm } from '../audio/useBgm';
import gsap from 'gsap';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BOSS_ID, MONS, partnerMonId } from '../data/monsters';
import { stageOf } from '../data/stages';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

type Stage = 'before' | 'morph' | 'after' | 'friend';

const CENTER_LANDSCAPE: [number, number] = [512, 360];

/** ぬし撃破 → あいぼうが しんかする演出（無音・タップでスキップ）。 */
export function EvolveScreen() {
  const save = useGame((s) => s.save);
  const summary = useGame((s) => s.summary);
  const go = useGame((s) => s.go);
  const reduced = save.reducedFx;
  const partner = save.partner ?? 'fire';
  const evolves = summary?.partnerEvolved ?? false;
  const from = partnerMonId(partner, summary?.partnerStageBefore ?? save.partnerStage);
  const to = partnerMonId(partner, save.partnerStage);
  const continentVictory = summary?.dan === 19 && summary.bossFirstDefeat;
  const bossId = (summary ? stageOf(summary.dan).bossId : null) ?? BOSS_ID;

  const fit = useStage();
  const CENTER: [number, number] = fit.portrait ? [fit.w / 2, Math.round(fit.h * 0.45)] : CENTER_LANDSCAPE;
  const centerRef = useRef(CENTER);
  centerRef.current = CENTER;

  const [stage, setStage] = useState<Stage>(evolves ? 'before' : 'friend');
  useSceneBgm('home', { sparkle: stage === 'morph' || stage === 'after' || stage === 'friend' });
  const heard = useRef(false);
  useEffect(() => {
    if (heard.current || (stage !== 'after' && stage !== 'friend')) return;
    heard.current = true;
    sound.newMon();
  }, [stage]);
  const rootRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const startedRef = useRef(performance.now());

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const oldEl = root.querySelector('.evolve-old');
    const newEl = root.querySelector('.evolve-new');
    const glow = root.querySelector('.evolve-glow');
    const flash = root.querySelector('.evolve-flash');
    startedRef.current = performance.now();
    if (!evolves) {
      // しんかなし: ぬしが なかまに なった ところから
      gsap.set(oldEl, { opacity: 0 });
      gsap.set(newEl, { opacity: 1, scale: 1 });
      gsap.set(flash, { opacity: 0 });
      gsap.set(glow, { opacity: 1, scale: 1 });
      const [cx, cy] = centerRef.current;
      fx()?.stars(cx, cy, 26, 1.2);
      fx()?.confetti(90);
      return () => fx()?.clear();
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setStage('after');
        const [cx, cy] = centerRef.current;
        fx()?.ring(cx, cy, '#fff7ae', 300);
        fx()?.stars(cx, cy, 30, 1.4);
        fx()?.fountain(cx, cy + 280, 44);
        fx()?.confetti(120);
      },
    });
    tl.set(newEl, { opacity: 0, scale: 0.6 }, 0)
      .set(oldEl, { opacity: 1, scale: 1 }, 0)
      .set(flash, { opacity: 0 }, 0)
      .fromTo(glow, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 1.0, ease: 'power1.inOut' }, 0.6)
      .call(() => setStage('morph'), [], 1.5)
      // 白く光って、すがたが ゆっくり 入れかわる（はげしい点滅は しない）
      .to(oldEl, { scale: 1.12, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 1.6)
      .to(oldEl, { opacity: 0, scale: 0.7, duration: 0.6, ease: 'power1.inOut' }, 2.6)
      .to(newEl, { opacity: 1, scale: 0.95, duration: 0.6, ease: 'power1.inOut' }, 2.6)
      .to(newEl, { scale: 1.1, duration: 0.45, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 3.2)
      .to(flash, { opacity: reduced ? 0.5 : 0.95, duration: 0.35, ease: 'power1.in' }, 3.85)
      .to(newEl, { scale: 1.25, duration: 0.3, ease: 'back.out(2)' }, 4.2)
      .to(flash, { opacity: 0, duration: 0.5, ease: 'power1.out' }, 4.25)
      .to(newEl, { scale: 1, duration: 0.3, ease: 'power2.out' }, 4.5);
    tlRef.current = tl;
    return () => {
      tl.kill();
      fx()?.clear();
    };
  }, [reduced, evolves]);

  const onSkip = () => {
    if (stage === 'after' || stage === 'friend') return;
    if (performance.now() - startedRef.current < 400) return;
    tlRef.current?.progress(1);
  };

  const fromName = MONS[from].name;
  const toName = MONS[to].name;

  return (
    <div
      className={`screen evolve-screen evolve-${stage}${continentVictory && stage === 'friend' ? ' continent-finale' : ''}`}
      ref={rootRef}
      style={fit.portrait ? ({ '--cy': `${CENTER[1]}px` } as CSSProperties) : undefined}
      onPointerDown={onSkip}
    >
      <div className="evolve-rays" aria-hidden="true" />
      <div className="evolve-glow" aria-hidden="true" />

      <p className="evolve-text outlined">
        {stage === 'before' && <>おや…？ {fromName}の ようすが…！</>}
        {stage === 'morph' && <>{fromName}が ひかりだした！</>}
        {stage === 'after' && (
          <>
            おめでとう！ {fromName}は <b>{toName}</b>に しんかした！
          </>
        )}
        {stage === 'friend' && (
          <>
            {continentVictory && <><b>でんせつの たいりく せいは！</b><br /></>}
            ぬしの <b>{MONS[bossId].name}</b>が なかまに なった！
          </>
        )}
      </p>

      <div className={`evolve-mon evolve-old${stage === 'morph' ? ' evolve-white' : ''}`}>
        <Mon id={from} size={300} equipment={save.shop.equipment} />
      </div>
      <div className={`evolve-mon evolve-new${stage === 'morph' ? ' evolve-white' : ''}${stage === 'friend' ? ' evolve-side' : ''}`}>
        <Mon id={to} size={300} equipment={save.shop.equipment} bob={stage === 'after' || stage === 'friend'} />
      </div>
      {stage === 'friend' && (
        <div className="evolve-buddy">
          <Mon id={bossId} size={300} bob gems={9} />
        </div>
      )}
      <div className="evolve-flash" aria-hidden="true" />

      {stage === 'after' && (
        <button
          className="btn btn-primary btn-big evolve-button"
          onClick={() => {
            setStage('friend');
            // ゴッチが あらわれる場所（たてむきは 右下）
            if (fit.portrait) fx()?.stars(390, CENTER[1] + 80, 22, 1.2);
            else fx()?.stars(690, 380, 22, 1.2);
            fx()?.confetti(70);
          }}
        >
          やったー！
        </button>
      )}
      {stage === 'friend' && (
        <div className="result-buttons evolve-result-buttons">
          <HapticButton reduced={reduced} className="btn btn-party btn-big" onClick={() => go('party')}>
            なかま・へんせい
          </HapticButton>
          <HapticButton reduced={reduced} className="btn btn-primary btn-big" onClick={() => go('result')}>
            つぎへ
          </HapticButton>
        </div>
      )}
      {(stage === 'before' || stage === 'morph') && <p className="skip-note">タップで スキップ</p>}
    </div>
  );
}
