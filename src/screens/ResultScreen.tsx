import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { StampCard } from '../components/daily';
import { ChestIcon } from '../components/icons';
import { Backdrop, BagIcon, CrownIcon, Gem, HeartIcon, MedalCounter, MedalIcon, RarityStars } from '../components/ui';
import { BOSS_ID, MONS, partnerMonId, rarityOf } from '../data/monsters';
import { stageOf } from '../data/stages';
import { canDrawNext, STAMP_CARD_SIZE } from '../engine/daily';
import { DUNGEON_THEME_DEFS } from '../engine/dungeon';
import { MULTIPLIERS } from '../engine/types';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

export function ResultScreen() {
  const save = useGame((s) => s.save);
  const summary = useGame((s) => s.summary);
  const go = useGame((s) => s.go);
  const [shownMedals, setShownMedals] = useState(0);
  const [gemStep, setGemStep] = useState(0); // 何こ目の ほうせきまで 新しい色を見せたか
  const { portrait, h: stageH } = useStage();
  const gemsRef = useRef<HTMLDivElement>(null);

  const earned = summary?.medals ?? 0;
  // きょうの なかま（バッグの中）: さいしょに まとめて あける。あけおわってから メダルを 数える
  const drops = summary?.drops ?? [];
  const [opened, setOpened] = useState(0);
  const [dropsDone, setDropsDone] = useState(drops.length === 0);
  const dropRefs = useRef<(HTMLLIElement | null)[]>([]);
  const allOpen = opened >= drops.length;

  useEffect(() => {
    if (dropsDone || allOpen) return;
    // 1ぴきずつ ポンッと あく（タップで ぜんぶ あく）
    const timer = window.setTimeout(() => setOpened((n) => n + 1), opened === 0 ? 650 : 520);
    return () => window.clearTimeout(timer);
  }, [dropsDone, allOpen, opened]);

  useEffect(() => {
    if (dropsDone || opened === 0) return;
    const d = drops[opened - 1];
    const at = stagePoint(dropRefs.current[opened - 1], 0.5, 0.4);
    if (at && d) fx()?.stars(at[0], at[1], d.isNew ? 14 : 8, d.isNew ? 0.9 : 0.6, d.isNew ? ['#ffe066', '#ffffff', '#ff8fb4', '#6ac6ff'] : ['#ffe066', '#ffffff']);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, dropsDone]);
  const daily = summary?.daily;
  // きょうの スタンプを ポンッと おすのは、メダルを 数えた あと
  const [stamped, setStamped] = useState(false);
  const stampRef = useRef<HTMLLIElement>(null);
  const freshStamp = daily?.granted ?? false;
  const stampNo = daily?.stampNo ?? 0;

  useEffect(() => {
    if (!freshStamp || !dropsDone) return;
    const timer = window.setTimeout(() => {
      setStamped(true);
      const cell = stampRef.current?.querySelectorAll('.stamp-cell')[stampNo - 1];
      const at = stagePoint(cell, 0.5, 0.5);
      if (at) fx()?.stars(at[0], at[1], 8, 0.6, ['#ff8f7a', '#ffd23f', '#ffffff']);
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [freshStamp, stampNo, dropsDone]);

  useEffect(() => {
    if (!dropsDone) return;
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
  }, [earned, dropsDone]);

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
  const canGacha = canDrawNext(save);
  const freeGacha = save.dailyTickets > 0;
  const isBoss = summary.mode === 'boss';
  const dan = summary.dan;
  const bossId = stageOf(dan).bossId ?? BOSS_ID;
  const dupDrop = drops.some((d) => d.count > 1);
  // ぬしを たおして ひらいた 次の しま
  const newIsland = summary.unlockedDan !== null && summary.unlockedDan !== undefined ? stageOf(summary.unlockedDan) : null;
  const review = summary.review;
  // きょうの ダンジョン: はじめての クリアは たからばこ（れんしゅうは きろく だけ）
  const dungeon = summary.dungeon;
  const dungeonTheme = dungeon ? DUNGEON_THEME_DEFS[dungeon.theme] : null;
  const dungeonFirst = !!dungeon && dungeon.first && !dungeon.practice;
  const stampBonus = summary.daily.medalBonus;
  // いま おした スタンプは、おす前の カードから 見せる
  const stampsShown = freshStamp && !stamped ? summary.stamps - 1 : summary.stamps;
  // 7こ そろった おしらせ（ぬしの おしらせと かさなる時は ボタンの 小さい字に まかせる）
  const stampFull = stamped && stampNo === STAMP_CARD_SIZE && !summary.bossJustUnlocked && !newIsland && !dungeon;
  // たてむき: おしらせ・ボタンが多いときは、かけモンを小さくして1画面におさめる
  const monSize = portrait
    ? Math.round(clamp(stageH - 618 - (summary.bossJustUnlocked || newIsland || dungeon ? 68 : 0) - (canGacha ? 74 : 0) - 46 - (summary.review ? 50 : 0) - (freshStamp && stampNo === STAMP_CARD_SIZE && !summary.bossJustUnlocked && !newIsland && !dungeon ? 68 : 0), 110, isBoss ? 200 : 260))
    : 0;

  return (
    <div className={`screen result-screen${dungeon ? ' result-night' : ''}`}>
      <Backdrop variant={dungeon ? 'night' : 'day'} theme={stageOf(dan).theme} />
      <header className="home-head">
        <span />
        <MedalCounter value={save.medals - earned - (stamped ? 0 : stampBonus) + shownMedals} />
      </header>

      <h1 className="screen-title result-title outlined">{isBoss ? 'ぬしバトル クリア！' : dungeon ? (dungeonFirst && dungeonTheme ? `${dungeonTheme.name} クリア！` : 'れんしゅう クリア！') : 'ぼうけん クリア！'}</h1>

      <div className="result-main">
        <div className="result-mon result-team" style={{ width: portrait ? monSize : 230, height: portrait ? monSize : 230 }}>
          <Mon id={partnerId} size={portrait ? monSize : 230} bob />
          {summary.party.map((id, i) => (
            <span key={id} className={`home-ally home-ally-${i}`}>
              <Mon id={id} size={Math.round((portrait ? monSize : 230) * 0.36)} shiny={!!save.collection[id]?.shiny} aura bob style={{ animationDelay: `${0.3 + i * 0.35}s` }} />
            </span>
          ))}
        </div>
        <div className="result-card">
          <div className="result-medals">
            <MedalIcon size={64} />
            <span className="result-plus">+{shownMedals}</span>
            {summary.crown && (
              <span className="result-crown">
                <CrownIcon size={portrait ? 34 : 38} />
                <span>
                  ノーダウン
                  <br />
                  おうかん
                </span>
              </span>
            )}
          </div>
          <ul className="result-stats">
            <li>
              <span>
                いっぱつ
                <br />
                せいかい
              </span>
              <b>
                {summary.firstTry}
                <small> / {summary.total}</small>
              </b>
            </li>
            <li>
              <span>
                さいだい
                <br />
                コンボ
              </span>
              <b>{summary.maxCombo}</b>
            </li>
            <li className="result-stat-cleared">
              <span>
                はらした
                <br />
                かず
              </span>
              <b>{summary.cleared}</b>
            </li>
            <li className="result-stat-genki">
              <span>
                げんき
                <br />
                ボーナス
              </span>
              <b>
                <HeartIcon size={22} />+{summary.genkiBonus}
              </b>
            </li>
          </ul>
          <ul className="result-list">
            <li className="result-stamp" ref={stampRef}>
              <span>きょうの スタンプ</span>
              <b>
                <StampCard stamps={stampsShown} fresh={stamped ? stampNo : 0} today={stamped} size={26} />
              </b>
            </li>
          </ul>
        </div>
        {isBoss && (
          <div className="result-mon">
            <Mon id={bossId} size={portrait ? monSize : 210} bob gems={9} />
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
                {dan}×{b}
              </span>
              {up && <span className="gem-up-mark">UP!</span>}
            </span>
          );
        })}
      </div>

      {review && (
        <p className="result-review">
          <span>{review.dan}のだんの おさらい</span>
          <b>
            {review.firstTry}
            <small> / {review.total}</small>
          </b>
        </p>
      )}

      {dungeon && (
        <p className="result-notice result-notice-dungeon">
          {dungeonFirst ? (
            <>
              <ChestIcon size={portrait ? 30 : 36} />
              たからばこ <b>+{dungeon.chest}</b>
              {dungeon.themeBonus > 0 && (
                <>
                  ・メダル2ばい <b>+{dungeon.themeBonus}</b>
                </>
              )}
              ・ちか <b>{dungeon.floors}</b>かい{dungeon.newBest ? '（しんきろく！）' : ''}
            </>
          ) : (
            <>
              ちか <b>{dungeon.floors}</b>かい まで おりた！{dungeon.newBest ? '（しんきろく！）' : ''} たからばこは また あした
            </>
          )}
        </p>
      )}

      {summary.bossJustUnlocked && !dungeon && <p className="result-notice">ほうせきが ぜんぶ ひかった！ ぬしの {MONS[bossId].name}が めを さました…！</p>}

      {newIsland && (
        <p className="result-notice result-notice-island">
          モヤが はれて <b>{newIsland.name}</b>（{newIsland.place}）が ひらいた！
        </p>
      )}

      {stampFull && <p className="result-notice result-notice-stamp">スタンプが 7こ そろった！ つぎの きょうの ガチャは いろちがい かくてい！</p>}

      <div className={`result-buttons${freeGacha ? ' result-buttons-daily' : ''}`}>
        {freeGacha ? (
          <button className="btn btn-gacha btn-ready btn-big btn-daily-gacha" onClick={() => go('gacha')}>
            きょうの ガチャを まわす！
            {save.shinyBoost && <small>いろちがい かくてい！</small>}
          </button>
        ) : (
          canGacha && (
            <button className="btn btn-gacha btn-ready btn-big" onClick={() => go('gacha')}>
              ガチャを まわす！
            </button>
          )
        )}
        {summary.bossJustUnlocked ? (
          <button className="btn btn-primary btn-big" onClick={() => go('quest')}>
            ぬしの マスへ！
          </button>
        ) : newIsland ? (
          <button className="btn btn-primary btn-big" onClick={() => go('map')}>
            つぎの しまへ！
          </button>
        ) : (
          <button className="btn btn-primary btn-big" onClick={() => go('quest')}>
            ぼうけんマップへ
          </button>
        )}
        <button className="btn btn-big" onClick={() => go('home')}>
          ホームへ
        </button>
      </div>

      {/* きょうの なかま: バッグに 入った子を まとめて あける */}
      {!dropsDone && (
        <div className="overlay drops-overlay" onPointerDown={() => !allOpen && setOpened(drops.length)}>
          <div className="dialog drops-dialog">
            <p className="dialog-title drops-title">
              <BagIcon size={46} />
              きょうの なかま
            </p>
            <ul className={`drops-list drops-list-${drops.length}`}>
              {drops.map((d, i) => {
                const open = i < opened;
                return (
                  <li
                    key={`${d.id}-${i}`}
                    className={`drop-card drop-card-r${rarityOf(d.id)}${open ? ' drop-card-open' : ''}`}
                    ref={(el) => {
                      dropRefs.current[i] = el;
                    }}
                  >
                    {open ? (
                      <>
                        <Mon id={d.id} size={portrait ? 104 : 128} shiny={false} aura bob className="pop-in" />
                        <span className="drop-card-name">{MONS[d.id].name}</span>
                        <RarityStars rarity={rarityOf(d.id)} size={portrait ? 16 : 20} />
                        <span className={`drop-card-tag${d.isNew ? ' drop-card-new' : ''}`}>{d.isNew ? 'NEW!' : `いま ${d.count}ひき`}</span>
                      </>
                    ) : (
                      <span className="drop-card-bag">
                        <BagIcon size={portrait ? 76 : 92} />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="drops-note">{allOpen ? (dupDrop ? 'あまりの子は「がったい」の そざいに なるよ！' : '「なかま」で いっしょに いく子を えらべるよ！') : 'だれが 入っているかな…？'}</p>
            <div className="dialog-buttons">
              <button className="btn btn-primary btn-big" onClick={() => setDropsDone(true)} disabled={!allOpen}>
                やったね！
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
