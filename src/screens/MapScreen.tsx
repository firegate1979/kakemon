import { useState } from 'react';
import { CrownIcon, Gem, MedalCounter, TypeBadge } from '../components/ui';
import { MONS } from '../data/monsters';
import { prevDan, STAGES, type StageDef } from '../data/stages';
import { ownedCount } from '../engine/gacha';
import { MULTIPLIERS } from '../engine/types';
import { useStage } from '../layout/StageContext';
import { tallness } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { hasSaveData, masteryOf, stageProgress } from '../store/saveData';

type IslandState = 'open' | 'fog' | 'soon';

/**
 * しまえらび（ちず）: 10この しまが 順番に ならぶ（よこむき 5×2・たてむき 2×5。スクロールなし）。
 * - ひらいた しまを タップすると、その しまの すごろくマップへ 直接 すすむ（はじめての しまは とびいしから）。ぬしを たおすと 次の しまの モヤが はれる。
 * - 1まいに: だんの 数・ばしょの 名前・ぞくせい・ほうせき 9こ・ぬし（かげ／おうかん）・ずかんの すすみぐあい。
 */
export function MapScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const selectIsland = useGame((s) => s.selectIsland);
  const { portrait, h } = useStage();
  const [note, setNote] = useState<string | null>(null);
  const k = portrait ? tallness(h) : 0;
  const artSize = portrait ? Math.round(64 + 30 * k) : 92;
  const gemSize = portrait ? 17 : 17;

  const stateOf = (s: StageDef): IslandState => (!s.playable ? 'soon' : stageProgress(save, s.dan).unlocked ? 'open' : 'fog');

  const onPick = (s: StageDef) => {
    const state = stateOf(s);
    if (state === 'open') {
      selectIsland(s.dan);
      return;
    }
    const before = prevDan(s.dan);
    setNote(
      state === 'soon'
        ? 'この しまは まだ モヤの 中。もうすこし まってね！'
        : before !== null
          ? `${before}のしまの ぬしを たおすと モヤが はれるよ！`
          : 'まだ モヤの 中だよ',
    );
  };

  return (
    <div className="screen map-screen">
      <div className="map-sea" aria-hidden="true" />
      <header className="home-head">
        <h1 className="home-title outlined">しまえらび</h1>
        <MedalCounter value={save.medals} />
      </header>

      <div className="map-grid">
        {STAGES.map((s, i) => {
          const state = stateOf(s);
          const progress = stageProgress(save, s.dan);
          const mastery = masteryOf(save, s.dan);
          const here = state === 'open' && s.dan === save.currentDan;
          const total = s.wildIds.length + (s.bossId ? 1 : 0);
          const found = ownedCount(save.collection, s.wildIds) + (progress.bossDefeated ? 1 : 0);
          return (
            <button
              key={s.dan}
              className={`map-card map-card-${state} map-theme-${s.theme}${here ? ' map-card-here' : ''}`}
              onClick={() => onPick(s)}
              aria-label={state === 'open' ? `${s.name} ${s.place}` : `${s.name}（まだ モヤの 中）`}
            >
              <span className="map-step">{i + 1}</span>
              <span className={`map-name${s.dan >= 10 ? ' map-name-wide' : ''}`}>
                <b>{s.dan}</b>のしま
              </span>
              {state === 'open' ? (
                <>
                  <span className="map-place">{s.place}</span>
                  <span className="map-boss">
                    {s.bossId && <Mon id={s.bossId} size={artSize} silhouette={!progress.bossDefeated} gems={9} bob={here} />}
                    {progress.bossDefeated && (
                      <span className="map-crown" aria-label="ぬしを たおした">
                        <CrownIcon size={portrait ? 26 : 30} />
                      </span>
                    )}
                    {progress.bossDefeated && s.bossId && <span className="map-boss-name">{MONS[s.bossId].name}</span>}
                  </span>
                  <span className="map-info">
                    <TypeBadge type={s.type} />
                    <span className="map-zukan" aria-label={`ずかん ${found} / ${total}`}>
                      <span className="map-zukan-label">ずかん</span>
                      <svg className="map-zukan-icon" viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
                        <path d="M3 5 C6 3.500 9 3.500 12 5.500 C15 3.500 18 3.500 21 5 V19 C18 17.500 15 17.500 12 19.500 C9 17.500 6 17.500 3 19 Z" fill="#fff" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
                        <path d="M12 5.500 V19.500" stroke="#241445" strokeWidth={2} />
                      </svg>
                      <b>{found}</b>/{total}
                    </span>
                  </span>
                  <span className="map-gems" aria-label={`ほうせき ${MULTIPLIERS.filter((b) => (mastery[b]?.level ?? 0) >= 2).length} / 9`}>
                    {MULTIPLIERS.map((b, gi) => (
                      <Gem key={b} index={gi} level={mastery[b]?.level ?? 0} size={gemSize} />
                    ))}
                  </span>
                  {here && <span className="map-here">いま ここ</span>}
                </>
              ) : (
                <>
                  <span className="map-fog" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="map-mystery">？</span>
                  <span className="map-lock">{state === 'soon' ? 'じゅんびちゅう' : 'モヤモヤ…'}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {note && (
        <p key={note} className="map-note" onAnimationEnd={() => setNote(null)}>
          {note}
        </p>
      )}

      <button className="btn btn-small map-back" onClick={() => go(hasSaveData(save) ? 'home' : 'title')}>
        {hasSaveData(save) ? 'ホームへ' : 'もどる'}
      </button>
    </div>
  );
}
