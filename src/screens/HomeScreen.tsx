import { useState } from 'react';
import { DailyCapsule, StampCard } from '../components/daily';
import { AdventureIcon, BookIcon, ChestIcon, DungeonIcon, FriendsIcon, FusionIcon, GachaIcon, IslandIcon, StonesIcon, ThemeIcon } from '../components/icons';
import { Backdrop, MedalIcon, Gem, MedalCounter } from '../components/ui';
import { LEGEND_IDS, MONS, partnerMonId, WILD_IDS, ZUKAN_TOTAL } from '../data/monsters';
import { stageOf } from '../data/stages';
import { canDrawNext, clearedToday, dailyPhase, MAX_DAILY_TICKETS } from '../engine/daily';
import { dungeonPhase, dungeonThemeDef, tomorrowTheme } from '../engine/dungeon';
import { canFuseAny, evolvableBases } from '../engine/fusion';
import { GACHA_COST, ownedCount } from '../engine/gacha';
import { PARTY_SIZE } from '../engine/party';
import { MULTIPLIERS } from '../engine/types';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { defeatedBossIds, masteryOf, openDans } from '../store/saveData';
import { useToday } from '../store/useToday';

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
  const cleared = clearedToday(save, today);
  const tickets = save.dailyTickets;
  const canGacha = canDrawNext(save);
  // いまの しま（だん）
  const dan = save.currentDan;
  const island = stageOf(dan);
  const mastery = masteryOf(save, dan);
  const found = ownedCount(save.collection, WILD_IDS) + ownedCount(save.collection, LEGEND_IDS) + 1 + defeatedBossIds(save).length;
  // ほかにも ひらいた しまが ある（しまえらびに「！」）
  const islands = openDans(save).length;
  // きょうの ダンジョン: 日がわりの テーマ（端末の ローカル日付）。さいしょの ぼうけんを おえると ひらく
  const theme = dungeonThemeDef(today);
  const dPhase = dungeonPhase(save, today, save.sessionCount > 0);
  const [dungeonOpen, setDungeonOpen] = useState(false);
  const enterDungeon = () => startBattle('adventure', { kind: 'dungeon', theme: theme.id, day: today, practice: dPhase === 'cleared' });
  // がったい: いますぐ しんか できる / ポイントを ためられる
  const canEvolve = evolvableBases(save.collection, save.evoPoints).length > 0;
  const canFuse = canFuseAny(save.collection);
  const stage = useStage();
  // たてむきは、画面の高さに合わせて あいぼうの大きさを変える
  const partnerSize = stage.portrait ? Math.round(clamp(stage.h - 776, 160, 300)) : 300;
  const party = save.party;
  const allySize = Math.round(partnerSize * 0.36);
  const ownedWild = ownedCount(save.collection, WILD_IDS);
  // なかまに できる子が いるのに、せきが あいている
  const partyHint = party.length < Math.min(PARTY_SIZE, ownedWild);
  // ボタンの 絵（字が 読めなくても 絵で えらべる）
  const iconSize = stage.portrait ? 46 : 64;

  return (
    <div className="screen home-screen">
      <Backdrop variant="day" theme={island.theme} />
      <header className="home-head">
        <button className="home-title outlined" onClick={() => go('title')}>
          {island.name}
        </button>
        {/* しまえらび（ちず）: ひらいた しまを 行き来する */}
        <button className="btn btn-small home-map" onClick={() => go('map')} aria-label={`しまえらび（ひらいた しま ${islands}）`}>
          <IslandIcon size={stage.portrait ? 34 : 40} />
          しまえらび
        </button>
        <MedalCounter value={save.medals} />
      </header>

      <div className="home-partner">
        <div className="home-team" style={{ width: partnerSize, height: partnerSize }}>
          <Mon id={partnerId} size={partnerSize} bob />
          {/* なかまは あいぼうの 足もとに ならぶ（タップで なかま画面） */}
          {party.map((id, i) => (
            <button key={id} className={`home-ally home-ally-${i}`} onClick={() => go('party')} aria-label={`なかまの ${MONS[id].name}`}>
              <Mon id={id} size={allySize} shiny={!!save.collection[id]?.shiny} aura bob style={{ animationDelay: `${0.3 + i * 0.35}s` }} />
            </button>
          ))}
          {phase === 'done' && <span className="home-bubble">また あした！</span>}
        </div>
        <div className="name-plate">{partner.name}</div>
        <StampCard stamps={save.stamps} today={cleared} size={stage.portrait ? 38 : 34} label="スタンプ" />
      </div>

      <nav className="home-menu">
        {/* ぼうけん: いまの しまの すごろくマップへ（マスを タップで バトル） */}
        <button className={`btn btn-primary btn-adventure${cleared ? '' : ' btn-adventure-daily'}`} onClick={() => go('quest')}>
          <span className="btn-art">
            <AdventureIcon size={stage.portrait ? 78 : 96} />
          </span>
          <span className="btn-main">ぼうけん</span>
          <span className="btn-sub">
            {cleared ? 'やせいの かけモンと 12もん' : tickets < MAX_DAILY_TICKETS ? '12もん クリアで きょうの ガチャ！' : '12もん クリアで スタンプ！'}
          </span>
          {/* きょうは まだ: モヤに つつまれた カプセル（クリアすると ガチャボタンへ うつる） */}
          {!cleared && tickets < MAX_DAILY_TICKETS && (
            <span className="daily-wait">
              <DailyCapsule fog size={stage.portrait ? 70 : 84} />
            </span>
          )}
        </button>

        {/* きょうの ダンジョン: 日がわりの テーマ。1日 1回 クリアで ごほうび（ぬしバトルは ぼうけんマップの おくへ） */}
        {dPhase === 'locked' ? (
          <div className="btn btn-dungeon btn-locked" aria-label="きょうの ダンジョン（ぼうけんを 1かい クリアすると ひらく）">
            <span className="btn-art">
              <DungeonIcon size={stage.portrait ? 64 : 76} />
            </span>
            <span className="btn-dungeon-text">
              <span className="btn-main">きょうの ダンジョン</span>
              <span className="btn-sub">ぼうけんを 1かい クリアすると ひらくよ</span>
            </span>
          </div>
        ) : (
          <button className={`btn btn-dungeon btn-dungeon-${theme.id}${dPhase === 'cleared' ? ' btn-dungeon-cleared' : ' btn-ready'}`} onClick={() => setDungeonOpen(true)}>
            <span className="btn-art">
              <DungeonIcon size={stage.portrait ? 64 : 76} />
            </span>
            <span className="btn-dungeon-text">
              <span className="btn-main">きょうの ダンジョン</span>
              {dPhase === 'cleared' ? (
                <span className="btn-sub">
                  <b className="dungeon-done">きょうは クリア！</b> あしたは {tomorrowTheme(today).name}
                </span>
              ) : (
                <span className="btn-sub">
                  <b className="dungeon-theme-name">{theme.name}</b> {theme.perk}
                </span>
              )}
            </span>
            <span className={`dungeon-emblem${dPhase === 'cleared' ? ' dungeon-emblem-done' : ''}`}>
              <ThemeIcon theme={theme.id} size={stage.portrait ? 48 : 58} />
              {dPhase === 'cleared' && (
                <svg className="dungeon-check" viewBox="0 0 24 24" width={stage.portrait ? 30 : 34} height={stage.portrait ? 30 : 34} aria-hidden="true">
                  <circle cx={12} cy={12} r={10} fill="#58c66a" stroke="#241445" strokeWidth={2.4} />
                  <path d="M6.5 12.5 L10.5 16.3 L17.5 8.3" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          </button>
        )}

        <div className="home-row home-row-5">
          <button className={`btn btn-gacha${canGacha ? ' btn-ready' : ''}${tickets > 0 ? ' btn-gacha-free' : ''}`} onClick={() => go('gacha')}>
            {tickets > 0 && (
              <span className="daily-badge">
                <DailyCapsule shiny={save.shinyBoost} size={stage.portrait ? 48 : 54} />
                {tickets > 1 && <b className="daily-badge-count">×{tickets}</b>}
              </span>
            )}
            <GachaIcon size={iconSize} />
            <span className="btn-main">ガチャ</span>
            <span className="btn-sub">{tickets > 0 ? 'タダで 1かい！' : canGacha ? 'まわせるよ！' : `あと ${GACHA_COST - save.medals}メダル`}</span>
          </button>
          <button className={`btn btn-party${partyHint ? ' btn-ready' : ''}`} onClick={() => go('party')}>
            <FriendsIcon size={iconSize} />
            <span className="btn-main">なかま</span>
            <span className="btn-sub">{ownedWild === 0 ? 'あいに いこう' : partyHint ? 'えらべるよ！' : `${party.length}/${PARTY_SIZE} ひき`}</span>
          </button>
          <button
            className={`btn btn-fusion${canEvolve ? ' btn-ready' : ''}`}
            onClick={() => {
              setFusionBase(null);
              go('fusion');
            }}
          >
            {canFuse && (
              <span className={`fusion-badge${canEvolve ? ' fusion-badge-evolve' : ''}`} aria-label={canEvolve ? 'しんか できる' : 'がったい できる'}>
                ！
              </span>
            )}
            <FusionIcon size={iconSize} />
            <span className="btn-main">がったい</span>
            <span className="btn-sub">{canEvolve ? 'しんか できる！' : canFuse ? 'できるよ！' : 'あまりの子で'}</span>
          </button>
          <button className="btn btn-zukan" onClick={() => go('zukan')}>
            <BookIcon size={iconSize} />
            <span className="btn-main">ずかん</span>
            <span className="btn-sub">
              {found}/{ZUKAN_TOTAL} ひき
            </span>
          </button>
          <button className="btn btn-stones" onClick={() => go('intro')}>
            <StonesIcon size={iconSize} />
            <span className="btn-main">とびいし</span>
            <span className="btn-sub">{dan}とび</span>
          </button>
        </div>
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
                  あしたは <b>{tomorrowTheme(today).name}</b>（{tomorrowTheme(today).perk}）
                  <br />
                  また あした あたらしい ダンジョンが ひらくよ
                </p>
                <p className="dungeon-dialog-note">れんしゅうは いつでも できるよ（たからばこは 1日 1かい）</p>
              </>
            ) : (
              <>
                <p className="dungeon-dialog-desc">{theme.desc}</p>
                <ul className="dungeon-rewards" aria-label="クリアの ごほうび">
                  <li>
                    <ChestIcon size={stage.portrait ? 38 : 44} />
                    <span>
                      たからばこ
                      <b>
                        <MedalIcon size={22} />+{theme.chest}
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

      <footer className="home-gems">
        <span className="home-gems-label">
          おぼえた
          <br />
          ほうせき
        </span>
        {MULTIPLIERS.map((b, i) => (
          <span key={b} className="home-gem">
            <Gem index={i} level={mastery[b]?.level ?? 0} size={stage.portrait ? 40 : 46} />
            <span className="home-gem-text">
              {dan}×{b}
            </span>
          </span>
        ))}
      </footer>
    </div>
  );
}
