import { PowerComparison } from '../components/PowerComparison';
import type { DefeatAdvice } from '../engine/defeatAdvice';
import { sfx as sound } from '../audio/sfx';
import { HapticButton } from '../components/HapticButton';
import { ChallengerGauge, EnemyStarBadge } from '../components/ChallengeBadges';
import { shopItem } from '../engine/shop';
import { EquipmentRewardDialog } from '../components/EquipmentReward';
import gsap from 'gsap';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StampCard } from '../components/daily';
import { ChestIcon, DiceIcon } from '../components/icons';
import { ShopMedals } from '../components/ShopNavigation';
import { shopOpen } from '../engine/shop';
import { Backdrop, BagIcon, CrownIcon, MedalIcon, RarityStars } from '../components/ui';
import { BOSS_ID, evolvesTo, MONS, partnerMonId, rarityOf } from '../data/monsters';
import { stageOf } from '../data/stages';
import { canDrawNext, nextDrawShiny, STAMP_CARD_SIZE, ticketCount } from '../engine/daily';
import { DUNGEON_THEME_DEFS } from '../engine/dungeon';
import { evolvableBases } from '../engine/fusion';
import { GACHA_COST } from '../engine/gacha';
import { KUKU_REWARD } from '../engine/shinwa';
import { ShinwaBirth } from './ShinwaFusion';
import { NUSHI_TILE, wallEnemyId, wallName } from '../engine/wall';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

function adviceCopy(advice: DefeatAdvice, dan: number, revenge: number): { speech: string; label: string } {
  switch (advice.kind) {
    case 'guard': return { speech: `${advice.type}の ${MONS[advice.id].name}を いれよう！ こうげきを ガードできるよ。`, label: 'なかまに いれる' };
    case 'scout': return { speech: `${advice.dan}のしま で ${advice.type}の なかまを さがそう！`, label: `${advice.dan}のしまへ` };
    case 'big-special': return { speech: (advice.burst ? 'だいひっさつ' : 'ひっさつ') + 'を おおきな こたえ（×7〜×9）で つかおう！', label: 'もういちど' };
    case 'power': return { speech: 'しんか・いれかえで ちからを あげよう！ おおきな こたえで ひっさつも つかってね。', label: 'なかま・へんせい' };
    case 'party': return { speech: 'あいている せきに なかまを つれて いこう！', label: 'なかま' };
    case 'recommend': return { speech: `${advice.party.map((id) => MONS[id].name).join('・')}と いくと、もっと モヤを はらせるよ！`, label: 'おすすめに する' };
    case 'fusion': return { speech: `${MONS[advice.id].name}を がったいで ${evolvesTo(advice.id) ? "しんか" : "パワーアップ"}しよう！`, label: 'がったい' };
    case 'shop': return { speech: `おみせの「${advice.name}」で つよく なれるよ！`, label: 'おみせ' };
    case 'practice': return { speech: `⚡ はやうちで ダメージ 1.5ばい！ ${dan}のだんを れんしゅうしよう。`, label: 'ぼうけんで れんしゅう' };
    case 'skill': return { speech: 'ゲージが たまったら ひっさつボタンを おしてみよう！', label: 'もういちど' };
    case 'retry': return { speech: revenge > 0 ? `リベンジ！ つぎは モヤが ${revenge}% うすいよ！` : 'あと すこし！ もういちど やってみよう！', label: 'もういちど' };
  }
}

function followAdvice(advice: DefeatAdvice) {
  const game = useGame.getState();
  switch (advice.kind) {
    case 'guard': game.setPendingJoin(advice.id); game.go('party'); break;
    case 'scout': game.selectIsland(advice.dan); break;
    case 'power':
    case 'party': game.go('party'); break;
    case 'recommend':
      useGame.setState({ save: { ...game.save, party: advice.party } });
      game.go('party');
      break;
    case 'fusion': game.setFusionBase(advice.id); game.go('fusion'); break;
    case 'shop': game.go('shop'); break;
    case 'practice': game.startBattle('adventure'); break;
    default: game.startBattle(game.battleMode, game.battleVenue);
  }
}

export function ResultScreen() {
  const save = useGame((s) => s.save);
  const summary = useGame((s) => s.summary);
  const selectIsland = useGame((s) => s.selectIsland);
  const go = useGame((s) => s.go);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const [kukuShown, setKukuShown] = useState(false);
  const [shownMedals, setShownMedals] = useState(0);
  const [equipmentShown, setEquipmentShown] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const { portrait, h: stageH } = useStage();

  const earned = summary?.medals ?? 0;
  // きょうの なかま（バッグの中）: さいしょに まとめて あける。あけおわってから メダルを 数える
  const drops = summary?.drops ?? [];
  const [opened, setOpened] = useState(0);
  const [dropsDone, setDropsDone] = useState(drops.length === 0);
  const dropRefs = useRef<(HTMLLIElement | null)[]>([]);
  const allOpen = opened >= drops.length;
  const heardDrops = useRef(0);

  useEffect(() => {
    if (dropsDone || allOpen) return;
    // 1ぴきずつ ポンッと あく（タップで ぜんぶ あく）
    const timer = window.setTimeout(() => setOpened((n) => n + 1), opened === 0 ? 650 : 520);
    return () => window.clearTimeout(timer);
  }, [dropsDone, allOpen, opened]);

  useEffect(() => {
    if (dropsDone || opened === 0) return;
    if (drops.slice(heardDrops.current, opened).some((drop) => drop.isNew)) sound.newMon();
    heardDrops.current = opened;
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

  const wall = summary?.wall ?? null;
  const wallLost = !!wall && !wall.won;
  const retreated = summary?.retreated === true;
  const shopUnlocked = shopOpen(save.stages, save.shop);
  const wallWonHere = !!wall && wall.won;
  const heardMilestone = useRef(false);
  useEffect(() => {
    if (heardMilestone.current || !dropsDone || summary?.kukuJoined) return;
    if (!summary?.graduatedDans?.length && !wall?.rewardMon?.isNew) return;
    heardMilestone.current = true;
    sound.newMon();
  }, [dropsDone, summary, wall]);

  useEffect(() => {
    if (!dropsDone) return;
    if (!retreated) fx()?.confetti(80);
    const proxy = { v: 0 };
    const tween = gsap.to(proxy, {
      v: earned,
      duration: Math.min(1.2, 0.3 + earned * 0.03),
      delay: 0.35,
      ease: 'power1.out',
      onUpdate: () => setShownMedals(Math.round(proxy.v)),
    });
    return () => {
      tween.kill();
    };
  }, [earned, dropsDone, retreated]);

  const partyButton = (
    <HapticButton reduced={save.reducedFx} className="btn btn-party btn-big" onClick={() => go('party')}>
      なかま・へんせい
    </HapticButton>
  );

  if (!summary) {
    return (
      <div className="screen result-screen">
        <Backdrop variant="day" />
        <div className="result-buttons">
          {partyButton}
          <button className="btn btn-primary btn-big" onClick={() => go('home')}>
            ホームへ
          </button>
        </div>
      </div>
    );
  }

  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const canGacha = canDrawNext(save);
  const freeGacha = ticketCount(save) > 0;
  const canEvolve = evolvableBases(save.collection, save.evoPoints, save.plus, save.directEvoPoints).length > 0;
  const isBoss = summary.mode === 'boss';
  const dan = summary.dan;
  const defeat = summary.defeat;
  const advice = defeat ? adviceCopy(defeat.advice, dan, wall?.revengeNext ?? 0) : null;
  const bossId = stageOf(dan).bossId ?? BOSS_ID;
  const dupDrop = drops.some((d) => d.count > 1);
  // ぬしを たおして ひらいた 次の しま
  const newIsland = summary.unlockedDan !== null && summary.unlockedDan !== undefined ? stageOf(summary.unlockedDan) : null;
  const review = summary.review;
  const scout = save.upwardInvites ? summary.scoutDan : undefined;
  // きょうの ダンジョン: はじめての クリアは たからばこ（れんしゅうは きろく だけ）
  const dungeon = summary.dungeon;
  const dungeonTheme = dungeon ? DUNGEON_THEME_DEFS[dungeon.theme] : null;
  const dungeonFirst = !!dungeon && dungeon.first && !dungeon.practice;
  const stampBonus = summary.daily.medalBonus;
  // いま おした スタンプは、おす前の カードから 見せる
  const stampsShown = freshStamp && !stamped ? summary.stamps - 1 : summary.stamps;
  const wallNotice = wallLost || (wallWonHere && !!wall?.firstWin && (!!wall.rewardMon || summary.bossJustUnlocked));
  // 7こ そろった おしらせ（ぬしの おしらせと かさなる時は ボタンの 小さい字に まかせる）
  const stampFull = stamped && stampNo === STAMP_CARD_SIZE && !summary.bossJustUnlocked && !newIsland && !dungeon && !wallNotice;
  let notice: { className: string; content: ReactNode } | null = null;
  if (wallLost && wall) {
    notice = {
      className: 'result-notice result-notice-revenge',
      content:
        wall.revengeNext > 0
          ? wall.revengeMax
            ? `リベンジ さいだい！ つぎは モヤが ${wall.revengeNext}% うすいよ！`
            : `つぎは リベンジ！ モヤが ${wall.revengeNext}% うすく なるよ！`
          : 'メダルは ぜんぶ もちかえり！ そだてて また いどもう！',
    };
  } else if (retreated) {
    notice = {
      className: 'result-notice result-notice-revenge',
      content: <>きろくは のこるよ！<br />つぎの ぼうけんは モヤが 10% うすいよ！</>,
    };
  } else if (wallWonHere && wall?.firstWin && wall.rewardMon) {
    notice = {
      className: 'result-notice result-notice-wall',
      content: <>はじめて クリア！ <b>{MONS[wall.rewardMon.id].name}（★2）</b>が なかまに！</>,
    };
  } else if (dungeon) {
    notice = {
      className: 'result-notice result-notice-dungeon',
      content: dungeonFirst ? (
        <>
          <ChestIcon size={portrait ? 30 : 36} />
          きょうの たからばこ・ちか <b>{dungeon.floors}</b>かい
          {dungeon.recordBonus > 0 && <>・しんきろく <b>+{dungeon.recordBonus}</b></>}
        </>
      ) : (
        <>
          ちか <b>{dungeon.floors}</b>かい まで おりた！{dungeon.recordBonus > 0 && <>・しんきろく <b>+{dungeon.recordBonus}</b></>}
        </>
      ),
    };
  } else if (summary.bossJustUnlocked) {
    notice = {
      className: 'result-notice',
      content: `${dan}のだん ぜんぶ おぼえた！ ぬしの ${MONS[bossId].name}が めを さました…！`,
    };
  } else if (newIsland) {
    notice = {
      className: 'result-notice result-notice-island',
      content: (
        <>
          モヤが はれて <b>{newIsland.name}</b>（{newIsland.place}）が ひらいた！
        </>
      ),
    };
  } else if (summary.strongBonus > 0) {
    notice = {
      className: 'result-notice result-notice-wall',
      content: (
        <>
          つよいモヤ クリア！ ボーナス <b>メダル +{summary.strongBonus}</b>！
        </>
      ),
    };
  } else if (stampFull) {
    notice = {
      className: 'result-notice result-notice-stamp',
      content: 'スタンプが 7こ そろった！ つぎの きょうの ガチャは いろちがい かくてい！',
    };
  }
  // たてむき: おしらせ・ボタンが多いときは、かけモンを小さくして1画面におさめる
  const monSize = portrait
    ? Math.round(clamp(stageH - 580 - (scout !== undefined ? 86 : 0) - (summary.landfall || summary.graduatedDans?.length ? 42 : 0) - (notice ? 68 : 0) - (!retreated && canGacha ? 74 : 0) - 46 - (summary.review ? 50 : 0) - (summary.mythShardsEarned > 0 || summary.kukuJoined || summary.bossMarksEarned ? 45 : 0) - (summary.diceEarned > 0 ? 40 : 0) - (retreated ? 30 : 0), 110, isBoss ? 200 : 260))
    : 0;

  return (
    <div className={`screen result-screen${dungeon ? ' result-night' : ''}${retreated ? ' result-retreat' : ''}${defeat ? ' result-with-advice' : ''}${scout !== undefined ? ' result-with-scout' : ''}`}>
      <Backdrop variant={wallLost ? 'boss' : dungeon ? 'night' : 'day'} theme={stageOf(dan).theme} />
      <header className="home-head">
        {retreated ? (
          <HapticButton reduced={save.reducedFx} className="btn btn-small" onClick={() => go('quest')}>
            マップへ
          </HapticButton>
        ) : (
          <span />
        )}
        <ShopMedals value={save.medals - earned - (stamped ? 0 : stampBonus) + shownMedals} />
      </header>

      <h1 className="screen-title result-title outlined">
        {defeat
          ? `おしい！ あと HP ${defeat.remaining} だったよ！`
          : retreated
          ? 'てったい！'
          : wallWonHere
            ? wall.tile === NUSHI_TILE
              ? 'ぬしバトル クリア！'
              : `${wallName(wall.tile)}を はらした！`
            : summary.temple ? 'てっぺんしんでん クリア！' : dungeon
              ? dungeonFirst && dungeonTheme
                ? `${dungeonTheme.name} クリア！`
                : 'れんしゅう クリア！'
              : 'ぼうけん クリア！'}
      </h1>

      <div className="result-challenge" aria-live="polite">
        {summary.graduatedDans?.map((graduated) => <strong key={graduated} className="graduation-ribbon">🎓 {graduated}のしま マスターそつぎょう！</strong>)}
        {summary.landfall && <strong className="landfall-result">🎁 はつじょうりく タマゴばこ <br />{MONS[summary.landfall.id].name}が なかまに！</strong>}
        {summary.rescuedIsland && <strong className="graduation-ribbon">⚡ モヤが はれたよ！ おたすけ だいせいこう！</strong>}
        {summary.guest && <strong className="graduation-ribbon">
          ✨ {MONS[summary.guest.id].name}{summary.guest.joined ? 'が ひとあしさきに なかまに！'
            : summary.guest.medals > 0 ? 'から メダル +' + summary.guest.medals + '！' : 'が あそびに きたよ！'}
        </strong>}
        {summary.starVictory && <strong className="graduation-ribbon">👑 ★5 げきは！</strong>}
        {retreated && !defeat && (summary.enemyStars ?? 1) >= 3 && <div className="challenge-reward">
          <EnemyStarBadge stars={summary.enemyStars!} compact /> なかまを そだてて リベンジしよう！
        </div>}
        <ChallengerGauge stars={save.challengerStars} gained={summary.challengerEarned} />
        {summary.challengeEquipment && <span className="challenge-reward">🔥 {shopItem(summary.challengeEquipment.id)?.name} ゲット！</span>}
        {summary.challengeShard && <span className="challenge-reward">🔥 🌈しんわの かけら +1</span>}
      </div>

      {scout !== undefined && (
        <section className="scout-invite" aria-label="あいぼうの おさそい">
          <Mon id={partnerId} size={64} className="scout-partner" bob={!save.reducedFx} />
          <div className="scout-bubble">
            <p>{dan}のだん バッチリだね！ ✨ つぎの しまに つよい かけモンを みつけたよ！</p>
            <button className="btn scout-button" onClick={() => selectIsland(scout)}>
              🌟 {scout}のしまへ いってみる！
            </button>
          </div>
        </section>
      )}

      <div className="result-main">
        {!defeat && <div className="result-mon result-team" style={{ width: portrait ? monSize : 230, height: portrait ? monSize : 230 }}>
          <Mon id={partnerId} equipment={save.shop.equipment} size={portrait ? monSize : 230} bob />
          {summary.party.map((id, i) => (
            <span key={id} className={`home-ally home-ally-${i}`}>
              <Mon id={id} size={Math.round((portrait ? monSize : 230) * 0.36)} shiny={!!save.collection[id]?.shiny} aura bob style={{ animationDelay: `${0.3 + i * 0.35}s` }} />
            </span>
          ))}
        </div>}
        <div className="result-card">
          <div className="result-medals">
            <MedalIcon size={64} />
            <span className="result-plus">+{shownMedals}</span>
            {summary.crown && !retreated && (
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
          {(summary.quickHits > 0 || summary.preyClears > 0) && (
            <div className="result-battle-bonuses">
              {summary.quickHits > 0 && <span>⚡ はやうち {summary.quickHits}かい</span>}
              {summary.preyClears > 0 && <span>🎯 にがてこくふく {summary.preyClears}もん</span>}
            </div>
          )}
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
              {wallLost ? (
                <>
                  <span>
                    のこり
                    <br />
                    モヤ
                  </span>
                  <b>{wall.remaining}</b>
                </>
              ) : (
                <>
                  <span>
                    はらした
                    <br />
                    かず
                  </span>
                  <b>{summary.cleared}</b>
                </>
              )}
            </li>
          </ul>
          <ul className="result-list">
            {summary.diceEarned > 0 && (
              <li className="result-dice">
                <span className="result-dice-label">
                  <DiceIcon size={portrait ? 26 : 30} />
                  すごろく サイコロ
                  {summary.noMissDice && <small className="result-dice-nomiss">ノーミス！</small>}
                </span>
                <b>+{summary.diceEarned}</b>
              </li>
            )}
            {(summary.kukuJoined || summary.mythShardsEarned > 0 || !!summary.bossMarksEarned) && (
              <li className="result-shinwa">
                {summary.kukuJoined && <strong>ククノカミが なかまに！</strong>}
                {!!summary.bossMarksEarned && <span>ぬしの しるし <strong>+{summary.bossMarksEarned}</strong></span>}
                {summary.mythShardsEarned > 0 && <span>しんわの かけら <strong>+{summary.mythShardsEarned}</strong></span>}
              </li>
            )}
            <li className="result-stamp" ref={stampRef}>
              <span>きょうの スタンプ</span>
              <b>
                <StampCard stamps={stampsShown} fresh={stamped ? stampNo : 0} today={stamped} size={26} />
              </b>
            </li>
          </ul>
        </div>
        {!defeat && (wall || isBoss) && (
          <div className="result-mon result-wall-mon">
            <Mon
              id={wall ? wallEnemyId(dan, wall.tile) : bossId}
              size={portrait ? monSize : 210}
              bob={!wallLost}
              gems={!wall || wall.tile === NUSHI_TILE ? 9 : undefined}
              shiny={(!wall || wall.tile === NUSHI_TILE) && summary.party.includes(bossId)}
            />
            {wallWonHere && wall?.rewardMon && (
              <span className="result-wall-got">{wall.rewardMon.isNew ? 'NEW! なかまに なった！' : 'なかまに なった！'}</span>
            )}
          </div>
        )}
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

      {notice && !defeat && <p className={notice.className}>{notice.content}</p>}

      {defeat && advice ? (
        <section className="defeat-advice" aria-label="あいぼうの さくせん" inert={!dropsDone}>
          {defeat.cause === 'hp' && <p className="defeat-escape">げんきが なくなった！</p>}
          {defeat.questionLimitReached && <p className="defeat-escape">ぬしが モヤの おくへ かくれた！</p>}
          <div className="defeat-hp" role="meter" aria-label="てきの のこりHP" aria-valuenow={defeat.remaining} aria-valuemax={defeat.maxHp}>
            <span style={{ width: `${100 * defeat.remaining / Math.max(1, defeat.maxHp)}%` }} />
          </div>
          <PowerComparison recommended={defeat.recommendedPower} power={defeat.power} />
          <div className="defeat-speech">
            <Mon id={partnerId} equipment={save.shop.equipment} size={72} />
            <div>
              <b>つぎの いって</b>
              <p>{advice.speech}</p>
            </div>
          </div>
          <HapticButton reduced={save.reducedFx} className="btn btn-primary btn-big" onClick={() => followAdvice(defeat.advice)}>
            {advice.label}
          </HapticButton>
        </section>
      ) : retreated ? (
        <div className="result-buttons" inert={!dropsDone || tipsOpen}>
          {partyButton}
          <button className="btn btn-primary btn-big" onClick={() => setTipsOpen(true)}>
            ヒント
            <small>つぎの いって</small>
          </button>
          {wallLost && <button
            className={`btn btn-fusion btn-big${canEvolve ? ' btn-ready' : ''}`}
            onClick={() => {
              setFusionBase(null);
              go('fusion');
            }}
          >
            がったい
            <small>{canEvolve ? 'しんか できる！' : 'つよく する'}</small>
          </button>}
          <button className={`btn btn-gacha btn-big${canGacha ? ' btn-ready' : ''}`} onClick={() => go('gacha')}>
            ガチャ
            <small>{freeGacha ? 'デイリー かくりつ2ばい！' : canGacha ? 'まわせるよ！' : `あと ${GACHA_COST - save.medals}メダル`}</small>
          </button>
          {shopUnlocked && (
            <button className="btn btn-gacha btn-big" onClick={() => go('shop')}>おみせ<small>そうびで つよく</small></button>
          )}
        </div>
      ) : (
        <div className="result-buttons" inert={!dropsDone}>
          {partyButton}
          {freeGacha ? (
            <button className="btn btn-gacha btn-ready btn-big btn-daily-gacha" onClick={() => go('gacha')}>
              デイリーガチャ！
              <small>{nextDrawShiny(save) ? 'かくりつ2ばい・いろちがい！' : 'タダ・★2★3 かくりつ2ばい！'}</small>
            </button>
          ) : (
            canGacha && (
              <button className="btn btn-gacha btn-ready btn-big" onClick={() => go('gacha')}>
                ガチャを まわす！
              </button>
            )
          )}
          {summary.temple ? (
            <button className="btn btn-primary btn-big" onClick={() => go('map')}>たいりくの ちずへ</button>
          ) : summary.bossJustUnlocked ? (
            <HapticButton reduced={save.reducedFx} className="btn btn-primary btn-big" onClick={() => go('quest')}>
              ぬしの マスへ！
            </HapticButton>
          ) : newIsland ? (
            <button className="btn btn-primary btn-big" onClick={() => go('map')}>
              つぎの しまへ！
            </button>
          ) : save.dice > 0 ? (
            <HapticButton reduced={save.reducedFx} className="btn btn-primary btn-big btn-ready" onClick={() => go('quest')}>
              すごろくで サイコロ！
              <small>サイコロ ×{save.dice}</small>
            </HapticButton>
          ) : (
            <HapticButton reduced={save.reducedFx} className="btn btn-primary btn-big" onClick={() => go('quest')}>
              ぼうけんマップへ
            </HapticButton>
          )}
          <button className="btn btn-big" onClick={() => go('home')}>
            ホームへ
          </button>
        </div>
      )}

      {tipsOpen && (
        <div className="overlay">
          <div className="dialog result-tips" role="dialog" aria-modal="true" aria-labelledby="result-tips-title">
            <h2 id="result-tips-title" className="dialog-title">つぎの いって</h2>
            <p>わからない ときは、こたえる まえに「ヒント」を おそう。カウンターも はんぶんに なるよ。</p>
            <p>❤の なかまで げんきを かいふく。🛡の なかまで カウンターを ふせごう。</p>
            <div className="dialog-buttons">
              <button className="btn btn-primary" onClick={() => setTipsOpen(false)}>わかった！</button>
            </div>
          </div>
        </div>
      )}

      {/* きょうの なかま: バッグに 入った子を まとめて あける */}
      {!dropsDone && (
        <div className="overlay drops-overlay" onPointerDown={() => !allOpen && setOpened(drops.length)}>
          <div className="dialog drops-dialog">
            <p className="dialog-title drops-title">
              <BagIcon size={46} />
              {retreated ? 'ついてきてくれた！' : 'きょうの なかま'}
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
            <div className="dialog-buttons drops-actions">
              {allOpen && partyButton}
              <button className="btn btn-primary btn-big" onClick={() => setDropsDone(true)} disabled={!allOpen}>
                やったね！
              </button>
            </div>
          </div>
        </div>
      )}
      {summary.kukuJoined && dropsDone && !kukuShown && <ShinwaBirth id={KUKU_REWARD} close={() => setKukuShown(true)} />}
      {summary.equipmentReward && dropsDone && (!summary.kukuJoined || kukuShown) && !equipmentShown && (
        <EquipmentRewardDialog
          boss
          rewards={[summary.equipmentReward]}
          close={() => setEquipmentShown(true)}
          openParty={() => go('party')}
        />
      )}
    </div>
  );
}
