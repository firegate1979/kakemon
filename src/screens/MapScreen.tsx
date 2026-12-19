import { omiyageExpanded, templeUnlocked } from '../engine/advanced';
import { Mon } from '../monsters/Mon';
import { frontierDan, isGraduated, nextPreviewDan } from '../engine/challenge';
import { PARTNER_SKILLS } from '../engine/partnerSkills';
import { SHOP_ITEMS, shopWins } from '../engine/shop';
import { sosDans, SOS_MEDAL_CAP } from '../engine/reviewCare';
import { divisionUnlocked } from '../engine/division';
import { monsterPowerForDan } from '../engine/scale';
import { rarityOf } from '../data/monsters';
import { useEffect, useRef, useState } from 'react';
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
import { beforePlay } from '../cloud/kakeCloud';
import { useGame } from '../store/gameStore';
import { hasSaveData, stageProgress } from '../store/saveData';

const REGIONS = ['はじまりの しまじま', 'でんせつの たいりく'] as const;

export function MapScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const startBattle = useGame((s) => s.startBattle);
  const selectIsland = useGame((s) => s.selectIsland);
  const { portrait, h } = useStage();
  const [note, setNote] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [continent, setContinent] = useState(save.currentDan > 10 || useGame.getState().battleVenue.kind === 'temple');
  const [templePreview, setTemplePreview] = useState(false);
  const templeDialog = useRef<HTMLDialogElement>(null);
  const templeOpen = templeUnlocked(save);
  const layout = worldMapLayout(continent, portrait, h);
  const open = new Set(STAGES.filter((s) => s.playable && stageProgress(save, s.dan).unlocked).map((s) => s.dan));
  const next = frontierDan(save);
  const sos = new Set(sosDans(save));
  const previewDan = nextPreviewDan(save);
  const previewStage = previewDan === null ? null : stageOf(previewDan);
  const previewRare = previewStage?.wildIds.find((id) => rarityOf(id) === 3);
  const wins = shopWins(save.stages);
  const weapon = SHOP_ITEMS.find((item) => item.slot === 'weapon' && item.wins > wins);
  const skill = PARTNER_SKILLS.find((item) => item.clears > wins);
  const boost = previewDan === null ? 0 : Math.round((monsterPowerForDan(previewDan) - 1) * 100);

  useEffect(() => {
    if (preview && !dialog.current?.open) dialog.current?.showModal();
    if (!preview && dialog.current?.open) dialog.current.close();
  }, [preview]);
  useEffect(() => {
    if (templePreview && !templeDialog.current?.open) templeDialog.current?.showModal();
    if (!templePreview && templeDialog.current?.open) templeDialog.current.close();
  }, [templePreview]);
  const home = hasSaveData(save);

  function pick(dan: number) {
    if (open.has(dan)) {
      beforePlay(() => selectIsland(dan)); // ぼうけんへ: pull the family cloud first
      return;
    }
    if (dan === previewDan) {
      setPreview(true);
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
        <WorldMapArt layout={layout} continent={continent} portrait={portrait} open={open} templeOpen={templeOpen} />
        {layout.nodes.map(({ dan, x, y }) => {
          const stage = stageOf(dan);
          const progress = stageProgress(save, dan);
          const here = dan === save.currentDan && open.has(dan);
          const target = dan === next;
          const locked = !open.has(dan);
          const peek = dan === previewDan;
          const graduated = isGraduated(save, dan);
          const roster = CONTINENT_MONS[dan as keyof typeof CONTINENT_MONS];
          const collectible = roster ? [...stage.wildIds, roster.legendId, roster.kiwamiId] : stage.wildIds;
          const total = collectible.length + Number(!!stage.bossId);
          const found = ownedCount(save.collection, collectible) + Number(progress.bossDefeated);
          const status = locked ? (peek ? 'つぎのしま チラみせ' : stage.playable ? 'モヤの 中' : 'じゅんびちゅう')
            : [here && 'いま ここ', target && 'さいぜんせん ボーナス', sos.has(dan) ? 'SOS！ モヤが ふえたよ！ おたすけボーナス' : graduated && 'マスターそつぎょう', `ずかん ${found}/${total}`].filter(Boolean).join('、');
          return (
            <button key={dan} type="button" data-dan={dan} data-locked={locked} aria-current={here ? 'location' : undefined}
              aria-label={`${dan}のだん ${stage.place}、${stage.type}、${status}`}
              className="world-map-node" data-frontier={target} data-preview={peek} onClick={() => pick(dan)}
              style={{ left: x - MAP_HIT.width / 2, top: y - MAP_HIT.top, width: MAP_HIT.width, height: MAP_HIT.top + MAP_HIT.bottom }}>
              <span className="world-map-node-info" aria-hidden="true">
                <span className={`world-map-pin${here ? ' world-map-pin-here' : ''}`} style={{ background: locked ? undefined : TYPE_COLOR[stage.type] }}>
                  {dan}
                  {peek && stage.bossId && <span className="map-peek-silhouette"><Mon id={stage.bossId} size={31} silhouette />{previewRare && <Mon id={previewRare} size={24} silhouette />}</span>}
                  {target && <svg className="world-map-flag" viewBox="0 0 34 34"><path d="M8 31V4h23l-7 7 7 8H8" fill="#ffdc65" stroke="#233255" strokeWidth="2.6" strokeLinejoin="round" /></svg>}
                  {sos.has(dan) ? <span className="world-map-sos">⚡ SOS！</span>
                    : graduated && <span className="world-map-crown"><CrownIcon size={26} /></span>}
                </span>
                <span className="world-map-caption">
                  <span className="world-map-place">{stage.place}</span>
                  <span className="world-map-meta">
                    {locked ? <span>{peek ? '🔭 チラみせ' : stage.playable ? '◆ モヤの中' : 'じゅんびちゅう'}</span> : <>
                      <span className="world-map-type" style={{ background: target ? '#a94e09' : TYPE_COLOR[stage.type] }}>{target ? '🌟ボーナス' : stage.type}</span>
                      <span className="world-map-zukan"><BookIcon size={16} /> {found}/{total}</span>
                    </>}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
        {layout.temple && <button type="button" className="temple-pin" data-open={templeOpen}
          style={{ left: layout.temple.x, top: layout.temple.y }} onClick={() => setTemplePreview(true)}>
          <strong>👑 てっぺん神殿</strong>
          <span>{templeOpen ? (save.advanced.templeCleared ? 'クリア！' : 'ちょうせん！') : 'きわみの しんでん'}</span>
        </button>}
      </section>
      <dialog ref={templeDialog} className="map-peek-dialog temple-dialog" aria-labelledby="temple-title" onCancel={() => setTemplePreview(false)}>
        <h2 id="temple-title">👑 てっぺんしんでん</h2>
        {templeOpen ? <>
          <p><b>{save.advanced.m3Full || omiyageExpanded(save.advanced.m3) ? '11×11〜19×19' : '11×11〜15×15'}</b><br />おみやげざんで ちょうせん！</p>
          <p>🌈 しんわのかけら・レアそうびの チャンス<br />🔥 チャレンジャーほし</p>
          <button type="button" className="btn btn-primary" onClick={() => startBattle('adventure', { kind: 'temple' })}>ちょうせんする！</button>
          <button type="button" className="btn" onClick={() => setTemplePreview(false)}>ちずへ もどる</button>
        </> : <>
          <p>でんせつの たいりくを せいはすると ひらく<br /><b>19×19 の きわみステージ！</b></p>
          <button type="button" className="btn btn-primary" onClick={() => setTemplePreview(false)}>ちずへ もどる</button>
        </>}
      </dialog>
      {previewStage && <dialog ref={dialog} className="map-peek-dialog" aria-labelledby="map-peek-title" onCancel={() => setPreview(false)}>
        <h2 id="map-peek-title">🔭 {previewStage.name} チラみせ</h2>
        <div className="map-peek-art" aria-label="ぬしと レアなかま">
          {previewStage.bossId && <Mon id={previewStage.bossId} size={125} silhouette bob={!save.reducedFx} />}
          {previewRare && <Mon id={previewRare} size={92} silhouette bob={!save.reducedFx} />}
        </div>
        <b>{previewStage.place}</b>
        {boost > 0 && <p className="power-increase">⚔ つぎの しまの なかまは パワー ▲UP! (+{boost}%)</p>}
        <ul>
          {weapon && <li>⚔ ぬしに あと {weapon.wins - wins}かつと「{weapon.name}」が おみせに！</li>}
          {skill && <li>✨ ぬしに あと {skill.clears - wins}かつと あいぼうの「{skill.name}」！</li>}
          {!divisionUnlocked(save.stages) && <li>➗ 2と5のしまの ぬしに かつと わりざん！</li>}
          <li>🎁 12もん やりきると はつじょうりく タマゴ！</li>
        </ul>
        <button type="button" className="btn btn-primary" onClick={() => setPreview(false)}>ちずへ もどる</button>
      </dialog>}
      <footer className="world-map-footer">
        <p role="status" className={note ? 'world-map-message' : undefined}>
          {note ?? (layout.nodes.some(({ dan }) => sos.has(dan)) ? `⚡ SOS！ モヤが ふえたよ！ おたすけ クリアで メダル ${SOS_MEDAL_CAP}まい` : 'しまを タップして ぼうけんへ！')}
        </p>
      </footer>
    </div>
  );
}
