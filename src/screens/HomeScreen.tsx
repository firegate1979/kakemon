import { ChallengerGauge } from '../components/ChallengeBadges';
import { useSceneBgm } from '../audio/useBgm';
import { frontierDan } from '../engine/challenge';
import { useState } from 'react';
import { DailyCapsule, StampCard } from '../components/daily';
import { HapticButton } from '../components/HapticButton';
import { AdventureIcon, BookIcon, ChestIcon, DungeonIcon, FriendsIcon, FusionIcon, GachaIcon, ThemeIcon } from '../components/icons';
import { ShopMedals } from '../components/ShopNavigation';
import { Backdrop, MedalIcon } from '../components/ui';
import { MONS, partnerMonId, WILD_IDS, ZUKAN_TOTAL } from '../data/monsters';
import { stageOf } from '../data/stages';
import { clearedToday, dailyPhase, MAX_DAILY_TICKETS, nextDrawShiny, ticketCount } from '../engine/daily';
import { dungeonMedalCap, dungeonPhase, dungeonThemeDef, tomorrowTheme } from '../engine/dungeon';
import { canFuseAny, evolvableBases } from '../engine/fusion';
import { canDraw, GACHA_COST, ownedCount } from '../engine/gacha';
import { PARTY_SIZE } from '../engine/party';
import { KIWAMI_RECIPES, kiwamiStatus } from '../engine/kiwami';
import { ANNIVERSARY_COUNT, MYTH_COST, MYTH_RECIPES, mythRequirementsMet, zukanFound } from '../engine/shinwa';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { defeatedBossIds, partyMine } from '../store/saveData';
import { ParentHoldButton } from '../components/ParentHoldButton';
import { ParentMenu } from './ParentMenu';
import { kakeCloud } from '../cloud/kakeCloud';
import { CloudBadge } from '../cloud/ui';
import { useToday } from '../store/useToday';
import {FestivalInvite} from './FestivalScreen';

export function HomeScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const startBattle = useGame((s) => s.startBattle);

  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const partner = MONS[partnerId];
  // きょうの ガチャ: きょうは まだ / チケットあり / きょうは ひいた（日付は 端末の ローカル・0時で かわる）
  const today = useToday();
  const phase = dailyPhase(save, today);
  useSceneBgm('home', { rest: phase === 'done' });
  const cleared = clearedToday(save, today);
  const tickets = ticketCount(save);
  const shiny = nextDrawShiny(save);
  const canMedalGacha = canDraw(save);
  // いまの しま（だん）
  const dan = save.currentDan;
  const island = stageOf(dan);
  const found = zukanFound(save.collection, defeatedBossIds(save).length);
  // きょうの ダンジョン: 日がわりの テーマ（端末の ローカル日付）。さいしょの ぼうけんを おえると ひらく
  const arithmeticEnabled = save.sansuMode !== 'off';
  const theme = dungeonThemeDef(today, arithmeticEnabled);
  const tomorrow = tomorrowTheme(today, arithmeticEnabled);
  const dPhase = dungeonPhase(save, today, save.sessionCount > 0);
  const [dungeonOpen, setDungeonOpen] = useState(false);
  const [parentMenu, setParentMenu] = useState(false);
  const enterDungeon = () => startBattle('adventure', { kind: 'dungeon', theme: theme.id, day: today, practice: dPhase === 'cleared' });
  // がったい: いますぐ しんか できる / ポイントを ためられる
  const canEvolve = evolvableBases(save.collection, save.evoPoints, save.plus, save.directEvoPoints).length > 0;
  const canFuse = canFuseAny(partyMine(save), save.plus, save.evoPoints, save.directEvoPoints);
  const mythReady = MYTH_RECIPES.find((recipe) => mythShardsReady(recipe.target, recipe.bases))?.target
    ?? KIWAMI_RECIPES.find((recipe) => kiwamiStatus(save, recipe).ready)?.target;
  function mythShardsReady(target: string, bases: readonly string[]) {
    return save.mythShards >= MYTH_COST && bases.some((id) => mythRequirementsMet(save.collection, id, target));
  }
  const stage = useStage();
  // たてむきは、画面の高さに合わせて あいぼうの大きさを変える
  const partnerSize = stage.portrait ? Math.round(clamp(stage.h - 760, 165, 290)) : 286;
  const party = save.party;
  const allySize = Math.round(partnerSize * 0.38);
  const ownedWild = ownedCount(save.collection, WILD_IDS);
  // なかまに できる子が いるのに、せきが あいている
  const partyHint = party.length < Math.min(PARTY_SIZE, ownedWild);
  // そだてるドックの 絵（字が 読めなくても 絵で えらべる）
  const dockIconSize = stage.portrait ? 46 : 56;

  const frontier = frontierDan(save);
  return (
    <div className="screen home-screen">
      <Backdrop variant="day" theme={island.theme} />
      <header className="home-head">
        <div className="home-head-left">
          <button className="home-title outlined" onClick={() => go('title')}>
            {island.name}
          </button>
          <ParentHoldButton className="parent-hold-home" onOpen={() => setParentMenu(true)} />
          <CloudBadge cloud={kakeCloud} />
        </div>
        <div className="home-currencies">
          <ShopMedals value={save.medals} />
          <span className="home-shards">🌈 しんわの かけら <b>{save.mythShards}</b></span>
        </div>
      </header>

      {/* 上部（ごほうびエリア）: ガチャ（チケットがあれば デイリーガチャ専用ボタンが 光る） ＋ 7マス通算スタンプ */}
      <section className={`home-reward${tickets > 0 ? ' home-reward-has-daily' : ''}`} aria-label="ごほうび">
        {tickets > 0 ? (
          <div className="home-gacha-group">
            <button
              className={`btn btn-gacha btn-daily-hero btn-ready${shiny ? ' btn-gacha-shiny' : ''}`}
              onClick={() => go('gacha')}
            >
              <span className="daily-hero-icon">
                <DailyCapsule shiny={shiny} size={stage.portrait ? 48 : 54} />
                {tickets > 1 && <b className="daily-badge-count">×{tickets}</b>}
              </span>
              <span className="gacha-hero-body">
                <span className="gacha-hero-title">
                  <span className="btn-main">デイリーガチャ</span>
                  {shiny && <span className="gacha-hero-shiny-tag">いろちがい！</span>}
                </span>
                <span className="gacha-hero-pill">タダ・★2★3 が でやすい！</span>
              </span>
            </button>
            <button
              className={`btn btn-gacha btn-gacha-mini${canMedalGacha ? ' btn-gacha-can' : ''}`}
              onClick={() => go('gacha')}
              aria-label="メダルガチャ"
            >
              <GachaIcon size={stage.portrait ? 34 : 40} />
              <span className="btn-main">ガチャ</span>
              <span className="gacha-hero-pill">{canMedalGacha ? `${GACHA_COST}メダル` : `あと ${GACHA_COST - save.medals}`}</span>
            </button>
          </div>
        ) : (
          <button className={`btn btn-gacha btn-gacha-hero${canMedalGacha ? ' btn-gacha-can' : ''}`} onClick={() => go('gacha')}>
            <span className="gacha-hero-icon">
              <GachaIcon size={stage.portrait ? 54 : 60} />
            </span>
            <span className="gacha-hero-body">
              <span className="gacha-hero-title">
                <span className="btn-main">ガチャ</span>
              </span>
              <span className="gacha-hero-pill">{canMedalGacha ? 'まわせるよ！' : `あと ${GACHA_COST - save.medals}メダル`}</span>
            </span>
          </button>
        )}

        <div className="home-stamp-panel">
          <StampCard stamps={save.stamps} today={cleared} size={stage.portrait ? 42 : tickets > 0 ? 38 : 44} label="スタンプ" />
        </div>
      </section>

      {/* 中央（あそぶエリア）: あいぼう＆なかま2体 ＋ ぼうけん・きょうのダンジョン */}
      <section className="home-play" aria-label="あそぶ">
        <div className="home-partner">
          <div className="home-team" style={{ width: partnerSize, height: partnerSize }}>
            <Mon id={partnerId} equipment={save.shop.equipment} size={partnerSize} bob />
            {/* なかまは あいぼうの 足もとに ならぶ（タップで なかま画面） */}
            {party.map((id, i) => (
              <button key={id} className={`home-ally home-ally-${i}`} onClick={() => go('party')} aria-label={`なかまの ${MONS[id].name}`}>
                <Mon id={id} size={allySize} shiny={!!save.collection[id]?.shiny} aura bob style={{ animationDelay: `${0.3 + i * 0.35}s` }} />
              </button>
            ))}
            {phase === 'done' && <span className="home-bubble">また あした！</span>}
          </div>
          <div className="name-plate">{partner.name}</div>
        </div>

        <div className="home-menu home-play-actions">
          {/* ぼうけん: しまえらび地図へ（しまを タップで その島の すごろくマップへ） */}
          <button className={`btn btn-primary btn-adventure${cleared ? '' : ' btn-adventure-daily'}`} onClick={() => go('map')}>
            <span className="btn-art">
              <AdventureIcon size={stage.portrait ? 74 : 92} />
            </span>
            <span className="btn-main">ぼうけん</span>
            <span className="btn-sub">
              {frontier !== null ? `🌟 つぎは ${frontier}のしま！` : 'しまを えらんで ぼうけん！'}
            </span>
            {/* きょうは まだ: モヤに つつまれた カプセル（クリアすると ガチャボタンへ うつる） */}
            {!cleared && tickets < MAX_DAILY_TICKETS && (
              <span className="daily-wait">
                <DailyCapsule fog size={stage.portrait ? 64 : 78} />
              </span>
            )}
          </button>

          <ChallengerGauge stars={save.challengerStars} />

          {/* きょうの ダンジョン: 日がわりの テーマ。1日 1回 クリアで ごほうび（ぬしバトルは ぼうけんマップの おくへ） */}
          {dPhase === 'locked' ? (
            <div className="btn btn-dungeon btn-locked" aria-label="きょうの ダンジョン（ぼうけんを 1かい クリアすると ひらく）">
              <span className="btn-art">
                <DungeonIcon size={stage.portrait ? 60 : 72} />
              </span>
              <span className="btn-dungeon-text">
                <span className="btn-main">きょうの ダンジョン</span>
                <span className="btn-sub">ぼうけんを 1かい クリアすると ひらくよ</span>
              </span>
            </div>
          ) : (
            <button className={`btn btn-dungeon btn-dungeon-${theme.id}${dPhase === 'cleared' ? ' btn-dungeon-cleared' : ' btn-ready'}`} onClick={() => setDungeonOpen(true)}>
              <span className="btn-art">
                <DungeonIcon size={stage.portrait ? 60 : 72} />
              </span>
              <span className="btn-dungeon-text">
                <span className="btn-main">きょうの ダンジョン</span>
                {dPhase === 'cleared' ? (
                  <span className="btn-sub">
                    <b className="dungeon-done">きょうは クリア！</b> あしたは {tomorrow.name}
                  </span>
                ) : (
                  <span className="btn-sub">
                    <b className="dungeon-theme-name">{theme.name}</b> {theme.perk}
                  </span>
                )}
              </span>
              <span className={`dungeon-emblem${dPhase === 'cleared' ? ' dungeon-emblem-done' : ''}`}>
                <ThemeIcon theme={theme.id} size={stage.portrait ? 46 : 54} />
                {dPhase === 'cleared' && (
                  <svg className="dungeon-check" viewBox="0 0 24 24" width={stage.portrait ? 28 : 32} height={stage.portrait ? 28 : 32} aria-hidden="true">
                    <circle cx={12} cy={12} r={10} fill="#58c66a" stroke="#241445" strokeWidth={2.4} />
                    <path d="M6.5 12.5 L10.5 16.3 L17.5 8.3" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 下部（そだてるドック）: なかま・がったい・おみせ・ずかん */}
      <nav className="home-dock" aria-label="そだてる">
        <button className={`btn btn-party${partyHint ? ' btn-ready' : ''}`} onClick={() => go('party')}>
          <FriendsIcon size={dockIconSize} />
          <span className="home-dock-text">
            <span className="btn-main">なかま</span>
            {(ownedWild === 0 || partyHint) && (
              <span className="btn-sub">{ownedWild === 0 ? 'あいに いこう' : 'えらべるよ！'}</span>
            )}
          </span>
        </button>
        <button
          className={`btn btn-fusion${canEvolve || mythReady ? ' btn-ready' : ''}`}
          onClick={() => {
            setFusionBase(mythReady ?? null, !!mythReady);
            go('fusion');
          }}
        >
          {(canFuse || mythReady) && (
            <span className={`fusion-badge${canEvolve || mythReady ? ' fusion-badge-evolve' : ''}`} aria-label={canEvolve ? 'しんか できる' : 'がったい できる'}>
              {mythReady ? '★5！' : canEvolve ? 'しんか！' : '！'}
            </span>
          )}
          <FusionIcon size={dockIconSize} />
          <span className="home-dock-text">
            <span className="btn-main">がったい</span>
            <span className="btn-sub">{mythReady ? '★5に しんか！' : canEvolve ? 'しんか できる！' : canFuse ? 'できるよ！' : 'あまりの子で'}</span>
          </span>
        </button>
        <HapticButton className="btn btn-home-shop" reduced={save.reducedFx} onClick={() => go('shop')}>
          <span className="home-shop-icon" aria-hidden="true">🏪</span>
          <span className="btn-main">おみせ</span>
        </HapticButton>
        <button className="btn btn-zukan" onClick={() => go('zukan')}>
          <BookIcon size={dockIconSize} />
          <span className="home-dock-text">
            <span className="btn-main">ずかん</span>
            <span className="btn-sub">
              {save.zukanComplete ? '🏅 ずかんマスター' : found === ZUKAN_TOTAL ? '200たい きねん！'
                : found >= ANNIVERSARY_COUNT && !save.zukanAnniversary ? '100たい きねん！' : `${found}/${ZUKAN_TOTAL} ひき`}
            </span>
          </span>
        </button>
      </nav>

      {/* きょうの ダンジョンの 入り口: テーマと ごほうびを 見てから ちょうせん */}
      {dungeonOpen && dPhase !== 'locked' && (
        <div className="overlay" onClick={() => setDungeonOpen(false)}>
          <div className={`dialog dungeon-dialog dungeon-dialog-${theme.id}`} onClick={(e) => e.stopPropagation()}>
            <p className="dungeon-dialog-kicker">
              <DungeonIcon size={stage.portrait ? 40 : 46} />
              きょうの ダンジョン
            </p>
            <p className="dialog-title dungeon-dialog-title">
              <ThemeIcon theme={theme.id} size={stage.portrait ? 54 : 64} />
              {theme.name}
            </p>
            {dPhase === 'cleared' ? (
              <>
                <p className="dungeon-dialog-done">きょうは クリア！</p>
                <p className="dungeon-dialog-desc">
                  あしたは <b>{tomorrow.name}</b>（{tomorrow.perk}）
                  <br />
                  また あした あたらしい ダンジョンが ひらくよ
                </p>
                <p className="dungeon-dialog-note">れんしゅうは いつでも できるよ（メダル 4〜6まい）</p>
              </>
            ) : (
              <>
                <p className="dungeon-dialog-desc">{theme.desc}</p>
                <ul className="dungeon-rewards" aria-label="クリアの ごほうび">
                  <li>
                    <ChestIcon size={stage.portrait ? 38 : 44} />
                    <span>
                      きょうの しょかい
                      <b>
                        <MedalIcon size={22} />10〜{dungeonMedalCap(theme.id, true)}まい
                      </b>
                    </span>
                  </li>
                  {!cleared && (
                    <li>
                      <DailyCapsule size={stage.portrait ? 36 : 42} />
                      <span>
                        きょうの ガチャ
                        <b>{tickets < MAX_DAILY_TICKETS ? 'チケット＋スタンプ' : 'スタンプ'}</b>
                      </span>
                    </li>
                  )}
                </ul>
                <p className="dungeon-dialog-note">
                  12もん。モヤを はらすたびに ちかへ おりるよ
                  <br />
                  おくほど てきが つよく なる！
                </p>
              </>
            )}
            {save.dungeonBest > 0 && (
              <p className="dungeon-dialog-best">
                いちばん ふかく おりた きろく <b>ちか {save.dungeonBest}かい</b>
              </p>
            )}
            <div className="dialog-buttons">
              <button className={`btn btn-primary btn-big${dPhase === 'cleared' ? '' : ' btn-ready'}`} onClick={enterDungeon}>
                {dPhase === 'cleared' ? 'れんしゅうで もういちど' : 'ちょうせん！'}
              </button>
              <button className="btn btn-big" onClick={() => setDungeonOpen(false)}>
                {dPhase === 'cleared' ? 'とじる' : 'あとで'}
              </button>
            </div>
          </div>
        </div>
      )}
      {parentMenu && <ParentMenu onClose={() => setParentMenu(false)} />}
      {!parentMenu&&!dungeonOpen&&<FestivalInvite/>}
    </div>
  );
}
