import { Backdrop, Gem, MedalCounter } from '../components/ui';
import { BOSS_ID, MONS, partnerMonId, WILD_IDS } from '../data/monsters';
import { GACHA_COST, ownedCount } from '../engine/gacha';
import { masteredCount } from '../engine/mastery';
import { DAN, MULTIPLIERS } from '../engine/types';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

export function HomeScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const startBattle = useGame((s) => s.startBattle);

  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const partner = MONS[partnerId];
  const canGacha = save.medals >= GACHA_COST;
  const found = ownedCount(save.collection, WILD_IDS) + 1 + (save.bossDefeated ? 1 : 0);
  const lit = masteredCount(save.mastery);
  const stage = useStage();
  // たてむきは、画面の高さに合わせて あいぼうの大きさを変える
  const partnerSize = stage.portrait ? Math.round(clamp(stage.h - 700, 190, 300)) : 300;

  return (
    <div className="screen home-screen">
      <Backdrop variant="day" />
      <header className="home-head">
        <button className="home-title outlined" onClick={() => go('title')}>
          5のしま
        </button>
        <MedalCounter value={save.medals} />
      </header>

      <div className="home-partner">
        <Mon id={partnerId} size={partnerSize} bob />
        <div className="name-plate">{partner.name}</div>
      </div>

      <nav className="home-menu">
        <button className="btn btn-primary btn-adventure" onClick={() => startBattle('adventure')}>
          <span className="btn-main">ぼうけん</span>
          <span className="btn-sub">やせいの かけモンと 12もん</span>
        </button>

        {save.bossUnlocked ? (
          <button className="btn btn-boss" onClick={() => startBattle('boss')}>
            <Mon id={BOSS_ID} size={76} gems={9} />
            <span>
              <span className="btn-main">ぬしバトル</span>
              <span className="btn-sub">{save.bossDefeated ? 'ゴッチと もういちど' : 'ゴッチが まっている！'}</span>
            </span>
          </button>
        ) : (
          <div className="btn btn-boss btn-locked">
            <Mon id={BOSS_ID} size={76} silhouette />
            <span>
              <span className="btn-main">ぬしバトル</span>
              <span className="btn-sub">ほうせきを 9こ ひからせよう（{lit}/9）</span>
            </span>
          </div>
        )}

        <div className="home-row">
          <button className={`btn btn-gacha${canGacha ? ' btn-ready' : ''}`} onClick={() => go('gacha')}>
            <span className="btn-main">ガチャ</span>
            <span className="btn-sub">{canGacha ? 'まわせるよ！' : `あと ${GACHA_COST - save.medals}メダル`}</span>
          </button>
          <button className="btn btn-zukan" onClick={() => go('zukan')}>
            <span className="btn-main">ずかん</span>
            <span className="btn-sub">{found}/7 ひき</span>
          </button>
          <button className="btn btn-stones" onClick={() => go('intro')}>
            <span className="btn-main">とびいし</span>
            <span className="btn-sub">5とび</span>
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
            <Gem index={i} level={save.mastery[b]?.level ?? 0} size={stage.portrait ? 40 : 46} />
            <span className="home-gem-text">
              {DAN}×{b}
            </span>
          </span>
        ))}
      </footer>
    </div>
  );
}
