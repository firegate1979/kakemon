import { useState } from 'react';
import { WorldMapArt } from '../components/WorldMapArt';
import { BookIcon, HomeIcon } from '../components/icons';
import { CrownIcon } from '../components/ui';
import { ShopMedals } from '../components/ShopNavigation';
import { CONTINENT_MONS } from '../data/continentMons';
import { TYPE_COLOR } from '../data/monsters';
import { prevDan, stageOf, STAGES } from '../data/stages';
import { ownedCount } from '../engine/gacha';
import { useStage } from '../layout/StageContext';
import { MAP_HIT, worldMapLayout } from '../layout/worldMap';
import { useGame } from '../store/gameStore';
import { hasSaveData, stageProgress } from '../store/saveData';

const REGIONS = ['はじまりの しまじま', 'でんせつの たいりく'] as const;

export function MapScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const selectIsland = useGame((s) => s.selectIsland);
  const { portrait, h } = useStage();
  const [note, setNote] = useState<string | null>(null);
  const [continent, setContinent] = useState(save.currentDan > 10);
  const layout = worldMapLayout(continent, portrait, h);
  const open = new Set(STAGES.filter((s) => s.playable && stageProgress(save, s.dan).unlocked).map((s) => s.dan));
  const next = STAGES.find((s) => open.has(s.dan) && !stageProgress(save, s.dan).bossDefeated)?.dan;
  const home = hasSaveData(save);

  function pick(dan: number) {
    if (open.has(dan)) {
      selectIsland(dan);
      return;
    }
    const previous = prevDan(dan);
    setNote(!stageOf(dan).playable ? 'もうすこし まってね！'
      : previous === null ? 'まだ モヤの 中だよ' : `${previous}のしまの ぬしを たおすと モヤが はれるよ！`);
  }

  return (
    <div className={`screen map-screen${continent ? ' map-continent' : ''}`}>
      <header className="world-map-head">
        <button type="button" className="world-map-home" onClick={() => go(home ? 'home' : 'title')}>
          <HomeIcon size={24} />{home ? 'ホーム' : 'もどる'}
        </button>
        <h1>ぼうけんの ちず</h1>
        <ShopMedals value={save.medals} />
        <nav className="map-pages" aria-label="ちずの ページ">
          {REGIONS.map((region, i) => (
            <button key={region} type="button" aria-pressed={continent === Boolean(i)}
              onClick={() => { setContinent(Boolean(i)); setNote(null); }}>{region}</button>
          ))}
        </nav>
      </header>

      <section className="world-map" aria-label={REGIONS[Number(continent)]} style={{ width: layout.width, height: layout.height }}>
        <WorldMapArt layout={layout} continent={continent} portrait={portrait} open={open} />
        {layout.nodes.map(({ dan, x, y }) => {
          const stage = stageOf(dan);
          const progress = stageProgress(save, dan);
          const here = dan === save.currentDan && open.has(dan);
          const target = dan === next;
          const locked = !open.has(dan);
          const roster = CONTINENT_MONS[dan as keyof typeof CONTINENT_MONS];
          const collectible = roster ? [...stage.wildIds, roster.legendId, roster.kiwamiId] : stage.wildIds;
          const total = collectible.length + Number(!!stage.bossId);
          const found = ownedCount(save.collection, collectible) + Number(progress.bossDefeated);
          const status = locked ? (stage.playable ? 'モヤの 中' : 'じゅんびちゅう')
            : [here && 'いま ここ', target && 'つぎの ぼうけん', progress.bossDefeated && 'ぬしを たおした', `ずかん ${found}/${total}`].filter(Boolean).join('、');
          return (
            <button key={dan} type="button" data-dan={dan} data-locked={locked} aria-current={here ? 'location' : undefined}
              aria-label={`${dan}のだん ${stage.place}、${stage.type}、${status}`}
              className="world-map-node" onClick={() => pick(dan)}
              style={{ left: x - MAP_HIT.width / 2, top: y - MAP_HIT.top, width: MAP_HIT.width, height: MAP_HIT.top + MAP_HIT.bottom }}>
              <span className="world-map-node-info" aria-hidden="true">
                <span className={`world-map-pin${here ? ' world-map-pin-here' : ''}`} style={{ background: locked ? undefined : TYPE_COLOR[stage.type] }}>
                  {dan}
                  {target && <svg className="world-map-flag" viewBox="0 0 34 34"><path d="M8 31V4h23l-7 7 7 8H8" fill="#ffdc65" stroke="#233255" strokeWidth="2.6" strokeLinejoin="round" /></svg>}
                  {progress.bossDefeated && <span className="world-map-crown"><CrownIcon size={26} /></span>}
                </span>
                <span className="world-map-caption">
                  <span className="world-map-place">{stage.place}</span>
                  <span className="world-map-meta">
                    {locked ? <span>{stage.playable ? '◆ モヤの中' : 'じゅんびちゅう'}</span> : <>
                      <span className="world-map-type" style={{ background: TYPE_COLOR[stage.type] }}>{stage.type}</span>
                      <span className="world-map-zukan"><BookIcon size={16} /> {found}/{total}</span>
                    </>}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </section>
      <footer className="world-map-footer">
        <p role="status" className={note ? 'world-map-message' : undefined}>
          {note ?? 'しまを タップして ぼうけんへ！'}
        </p>
      </footer>
    </div>
  );
}
