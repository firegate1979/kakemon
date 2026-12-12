import { DailyCapsule, StampCard } from '../components/daily';
import { AdventureIcon, BookIcon, FriendsIcon, FusionIcon, GachaIcon, IslandIcon, StonesIcon } from '../components/icons';
import { Backdrop, Gem, MedalCounter } from '../components/ui';
import { BOSS_ID, MONS, partnerMonId, WILD_IDS, ZUKAN_TOTAL } from '../data/monsters';
import { stageOf } from '../data/stages';
import { canDrawNext, clearedToday, dailyPhase, MAX_DAILY_TICKETS } from '../engine/daily';
import { canFuseAny, evolvableBases } from '../engine/fusion';
import { GACHA_COST, ownedCount } from '../engine/gacha';
import { masteredCount } from '../engine/mastery';
import { PARTY_SIZE } from '../engine/party';
import { MULTIPLIERS } from '../engine/types';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { defeatedBossIds, masteryOf, openDans, stageProgress } from '../store/saveData';
import { useToday } from '../store/useToday';

export function HomeScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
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
  const progress = stageProgress(save, dan);
  const mastery = masteryOf(save, dan);
  const bossId = island.bossId ?? BOSS_ID;
  const found = ownedCount(save.collection, WILD_IDS) + 1 + defeatedBossIds(save).length;
  // ほかにも ひらいた しまが ある（しまえらびに「！」）
  const islands = openDans(save).length;
  const lit = masteredCount(mastery);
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

        {progress.bossUnlocked ? (
          <button className="btn btn-boss" onClick={() => startBattle('boss')}>
            <Mon id={bossId} size={76} gems={9} />
            <span>
              <span className="btn-main">ぬしバトル</span>
              <span className="btn-sub">{progress.bossDefeated ? `${MONS[bossId].name}と もういちど` : `${MONS[bossId].name}が まっている！`}</span>
            </span>
          </button>
        ) : (
          <div className="btn btn-boss btn-locked">
            <Mon id={bossId} size={76} silhouette />
            <span>
              <span className="btn-main">ぬしバトル</span>
              <span className="btn-sub">ほうせきを 9こ ひからせよう（{lit}/9）</span>
            </span>
          </div>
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
          <button className={`btn btn-fusion${canEvolve ? ' btn-ready' : ''}`} onClick={() => go('fusion')}>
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
