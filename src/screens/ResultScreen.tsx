import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { Backdrop, Gem, MedalCounter, MedalIcon } from '../components/ui';
import { BOSS_ID, partnerMonId } from '../data/monsters';
import { GACHA_COST } from '../engine/gacha';
import { DAN, MULTIPLIERS } from '../engine/types';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

export function ResultScreen() {
  const save = useGame((s) => s.save);
  const summary = useGame((s) => s.summary);
  const go = useGame((s) => s.go);
  const startBattle = useGame((s) => s.startBattle);
  const [shownMedals, setShownMedals] = useState(0);
  const [gemStep, setGemStep] = useState(0); // 何こ目の ほうせきまで 新しい色を見せたか
  const { portrait, h: stageH } = useStage();
  const gemsRef = useRef<HTMLDivElement>(null);

  const earned = summary?.medals ?? 0;

  useEffect(() => {
    fx()?.confetti(80);
    const proxy = { v: 0 };
    const tween = gsap.to(proxy, {
      v: earned,
      duration: Math.min(1.2, 0.3 + earned * 0.03),
      delay: 0.35,
      ease: 'power1.out',
      onUpdate: () => setShownMedals(Math.round(proxy.v)),
    });
    const timer = window.setInterval(() => setGemStep((n) => (n < 9 ? n + 1 : n)), 130);
    return () => {
      tween.kill();
      window.clearInterval(timer);
    };
  }, [earned]);

  useEffect(() => {
    if (!summary || gemStep === 0 || gemStep > 9) return;
    const b = gemStep;
    const before = summary.before[b]?.level ?? 0;
    const after = summary.after[b]?.level ?? 0;
    if (after <= before) return;
    // たてむきは ほうせきの位置が変わるので実測する
    const [x, y] = (portrait ? stagePoint(gemsRef.current?.children[b - 1], 0.5, 0.4) : null) ?? [232 + (b - 1) * 70, 520];
    fx()?.stars(x, y, after === 2 ? 10 : 5, 0.55);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gemStep, summary]);

  if (!summary) {
    return (
      <div className="screen result-screen">
        <Backdrop variant="day" />
        <button className="btn btn-primary btn-big result-only" onClick={() => go('home')}>
          ホームへ
        </button>
      </div>
    );
  }

  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const canGacha = save.medals >= GACHA_COST;
  const isBoss = summary.mode === 'boss';
  // たてむき: おしらせ・ボタンが多いときは、かけモンを小さくして1画面におさめる
  const monSize = portrait
    ? Math.round(clamp(stageH - 618 - (summary.bossJustUnlocked ? 68 : 0) - (canGacha ? 74 : 0), 110, isBoss ? 200 : 260))
    : 0;

  return (
    <div className="screen result-screen">
      <Backdrop variant="day" />
      <header className="home-head">
        <span />
        <MedalCounter value={save.medals - earned + shownMedals} />
      </header>

      <h1 className="screen-title result-title outlined">{isBoss ? 'ぬしバトル クリア！' : 'ぼうけん クリア！'}</h1>

      <div className="result-main">
        <div className="result-mon">
          <Mon id={partnerId} size={portrait ? monSize : 230} bob />
        </div>
        <div className="result-card">
          <div className="result-medals">
            <MedalIcon size={64} />
            <span className="result-plus">+{shownMedals}</span>
          </div>
          <ul className="result-list">
            <li>
              <span>いっぱつ せいかい</span>
              <b>
                {summary.firstTry} / {summary.total}
              </b>
            </li>
            <li>
              <span>さいだい コンボ</span>
              <b>{summary.maxCombo}</b>
            </li>
          </ul>
        </div>
        {isBoss && (
          <div className="result-mon">
            <Mon id={BOSS_ID} size={portrait ? monSize : 210} bob gems={9} />
          </div>
        )}
      </div>

      <div className="result-gems" ref={gemsRef}>
        {MULTIPLIERS.map((b, i) => {
          const before = summary.before[b]?.level ?? 0;
          const after = summary.after[b]?.level ?? 0;
          const shown = gemStep > i ? after : before;
          const up = gemStep > i && after > before;
          return (
            <span key={b} className={`home-gem${up ? ' gem-up' : ''}`}>
              <Gem index={i} level={shown} size={portrait ? 44 : 50} />
              <span className="home-gem-text">
                {DAN}×{b}
              </span>
              {up && <span className="gem-up-mark">UP!</span>}
            </span>
          );
        })}
      </div>

      {summary.bossJustUnlocked && <p className="result-notice">ほうせきが ぜんぶ ひかった！ ぬしの ゴッチが めを さました…！</p>}

      <div className="result-buttons">
        {canGacha && (
          <button className="btn btn-gacha btn-ready btn-big" onClick={() => go('gacha')}>
            ガチャを まわす！
          </button>
        )}
        {summary.bossJustUnlocked ? (
          <button className="btn btn-primary btn-big" onClick={() => startBattle('boss')}>
            ぬしに ちょうせん！
          </button>
        ) : (
          <button className="btn btn-primary btn-big" onClick={() => startBattle('adventure')}>
            もういちど ぼうけん
          </button>
        )}
        <button className="btn btn-big" onClick={() => go('home')}>
          ホームへ
        </button>
      </div>
    </div>
  );
}
