import { useEffect, useState, type CSSProperties } from 'react';
import { DailyCapsule } from '../components/daily';
import { HomeIcon, StonesIcon } from '../components/icons';
import { Backdrop, CrownIcon, Gem, MedalCounter } from '../components/ui';
import { BOSS_ID, MONS, partnerMonId } from '../data/monsters';
import { nextPlayableDan, stageOf } from '../data/stages';
import { clearedToday, MAX_DAILY_TICKETS } from '../engine/daily';
import { masteredCount } from '../engine/mastery';
import { BOSS_TILE, QUEST_STEPS, questCleared, questPosition, questTiles, tileTier, type QuestTile } from '../engine/quest';
import { MULTIPLIERS } from '../engine/types';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { BADGE_DROP, piecePoint, questLayout, roadPath, TILE_DEPTH, tileBox, type QuestLayout } from '../layout/questLayout';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { masteryOf, stageProgress } from '../store/saveData';
import { useToday } from '../store/useToday';

/** さいごに 見せた コマの 位置（しまごと）。もどって きた時に すすんでいたら、そこから ぴょんと とぶ。保存は しない。 */
const shownAt = new Map<number, number>();

/** マスの まるい 台。 */
function TileDisc({ w, h, tone }: { w: number; h: number; tone: string }) {
  const d = TILE_DEPTH; // 台の あつみ
  return (
    <svg className={`quest-disc quest-disc-${tone}`} viewBox={`0 0 ${w} ${h + d}`} width={w} height={h + d} aria-hidden="true">
      <ellipse className="quest-disc-side" cx={w / 2} cy={h / 2 + d - 2} rx={w / 2 - 3} ry={h / 2 - 3} />
      <ellipse className="quest-disc-top" cx={w / 2} cy={h / 2} rx={w / 2 - 3} ry={h / 2 - 3} />
      <ellipse className="quest-disc-shine" cx={w / 2} cy={h / 2 - 2} rx={w / 2 - 16} ry={h / 2 - 11} />
    </svg>
  );
}

/** おおモヤ（中ボスの ような マスに いる モヤモヤ）。 */
function MoyaArt({ size }: { size: number }) {
  return (
    <svg className="quest-moya" viewBox="0 0 64 56" width={size} height={Math.round((size * 56) / 64)} aria-hidden="true">
      <path
        d="M12 46 C3 46 1 34 9 31 C4 22 13 13 22 17 C24 6 40 5 43 16 C52 12 61 20 56 30 C63 33 62 46 52 46 Z"
        fill="#9d8fd0"
        stroke="#241445"
        strokeWidth={3.2}
        strokeLinejoin="round"
      />
      <path d="M17 24 C18 19 23 18 26 21 M36 15 C39 11 45 13 45 18" fill="none" stroke="#cfc6f0" strokeWidth={3} strokeLinecap="round" />
      <ellipse cx={24} cy={33} rx={5.5} ry={6.5} fill="#fff" stroke="#241445" strokeWidth={2.4} />
      <ellipse cx={40} cy={33} rx={5.5} ry={6.5} fill="#fff" stroke="#241445" strokeWidth={2.4} />
      <circle cx={25.5} cy={34.5} r={2.6} fill="#241445" />
      <circle cx={38.5} cy={34.5} r={2.6} fill="#241445" />
      <path d="M17 25 L28 28 M47 25 L36 28" fill="none" stroke="#241445" strokeWidth={3} strokeLinecap="round" />
      <path d="M28 42 Q32 39 36 42" fill="none" stroke="#241445" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  );
}

/** クリアの はた。 */
function FlagArt({ size }: { size: number }) {
  return (
    <svg className="quest-flag" viewBox="0 0 44 56" width={Math.round((size * 44) / 56)} height={size} aria-hidden="true">
      <path d="M12 52 V6" fill="none" stroke="#241445" strokeWidth={5} strokeLinecap="round" />
      <path d="M12 52 V6" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M13 7 L40 16 L13 27 Z" fill="#ff5d8f" stroke="#241445" strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M21 12.500 L22.400 15.400 L25.600 15.800 L23.200 17.900 L23.900 21 L21 19.400 L18.100 21 L18.800 17.900 L16.400 15.800 L19.600 15.400 Z" fill="#fff6c2" />
      <ellipse cx={12} cy={52} rx={7} ry={2.6} fill="#241445" opacity={0.25} />
    </svg>
  );
}

function tileLabel(tile: QuestTile, bossName: string): string {
  if (tile.kind === 'stones') return 'とびいしで れんしゅう';
  if (tile.kind === 'boss') return tile.state === 'ahead' ? 'ぬしバトル（まだ モヤの 中）' : `ぬしバトル ${bossName}`;
  const name = `${tile.kind === 'moya' ? `おおモヤの マス ${tile.index}` : `ぼうけんマス ${tile.index}`}・てきの つよさ ${tileTier(tile.index).level}`;
  return tile.state === 'done' ? `${name}（クリア）` : tile.state === 'now' ? `${name}（つぎは ここ）` : `${name}（まだ 先）`;
}

/** てきの つよさ（1〜6）: 小さな モヤの つぶが ならぶ。おくの マスほど 多い。 */
function TierPips({ level, size = 9 }: { level: number; size?: number }) {
  return (
    <span className={`quest-tier quest-tier-${level >= 5 ? 'high' : level >= 3 ? 'mid' : 'low'}`} aria-hidden="true">
      {Array.from({ length: QUEST_STEPS }, (_, i) => (
        <i key={i} className={i < level ? 'on' : undefined} style={{ width: size, height: size }} />
      ))}
    </span>
  );
}

/**
 * ぼうけんマップ: いまの しまを すごろくの ように すすむ。
 * とびいし → ぼうけんマス 6こ（3つめ と 6つめ は おおモヤ）→ おくの ぬし。
 * コマ（あいぼう）は おぼえ度で すすみ、ひかっている マスを タップすると すぐ バトル（いつもの 12問）。
 * おくの マスほど てきが つよい（モヤと モヤモヤだま）。ぬしバトルは おくの ぬしの マスから だけ。
 */
export function QuestScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const startBattle = useGame((s) => s.startBattle);
  const stage = useStage();
  const layout: QuestLayout = questLayout(stage);
  const today = useToday();
  const [note, setNote] = useState<string | null>(null);

  const dan = save.currentDan;
  const island = stageOf(dan);
  const progress = stageProgress(save, dan);
  const mastery = masteryOf(save, dan);
  const lit = masteredCount(mastery);
  const cleared = questCleared(mastery, progress.bossUnlocked, progress.questBest);
  const tiles = questTiles(cleared, progress.bossDefeated);
  const at = questPosition(cleared);
  const bossId = island.bossId ?? BOSS_ID;
  const bossTile = tiles[BOSS_TILE];
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const dailyOpen = !clearedToday(save, today) && save.dailyTickets < MAX_DAILY_TICKETS;
  const next = progress.bossDefeated ? nextPlayableDan(dan) : null;
  // つぎの しまへの あんない: ひらいたばかり（まだ ぬしを たおしていない）しまが ある時 だけ
  const nextOpen = next !== null && stageProgress(save, next).unlocked && !stageProgress(save, next).bossDefeated;

  // コマ: まえに 見た時より すすんでいたら、まえの マスから ぴょんと とんで くる
  const [pieceAt, setPieceAt] = useState(() => {
    const before = shownAt.get(dan);
    return before !== undefined && before < at && !save.reducedFx ? before : at;
  });
  const [hopping, setHopping] = useState(false);
  useEffect(() => {
    shownAt.set(dan, at);
    if (pieceAt === at) return;
    const timer = window.setTimeout(() => {
      setHopping(true);
      setPieceAt(at);
    }, 650);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dan, at]);

  const piece = piecePoint(layout, pieceAt);
  const landed = () => {
    if (!hopping) return;
    setHopping(false);
    fx()?.stars(piece.x, piece.y - layout.pieceSize * 0.5, 16, 0.9, ['#ffe066', '#ffffff', '#ff8fb4', '#6ac6ff']);
  };

  const onTile = (tile: QuestTile) => {
    if (tile.kind === 'stones') return go('intro');
    if (tile.kind === 'boss') {
      if (tile.state === 'ahead') return setNote(`ほうせきを 9こ ひからせると ぬしと たたかえるよ（いま ${lit}こ）`);
      return startBattle('boss');
    }
    if (tile.state === 'ahead') return setNote('ひかっている マスから じゅんばんに いこう！');
    // マスで かわるのは てきの つよさ だけ（出題・12問は 同じ）
    startBattle('adventure', { kind: 'quest', tile: tile.index });
  };

  const box = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });
  const gemSize = stage.portrait ? 27 : 31;

  return (
    <div className={`screen quest-screen quest-theme-${island.theme}`}>
      <Backdrop variant="day" theme={island.theme} />
      <div className="quest-veil" aria-hidden="true" />

      <header className="home-head">
        <h1 className="home-title outlined">{island.name}</h1>
        <button className="btn btn-small quest-home" onClick={() => go('home')}>
          <HomeIcon size={stage.portrait ? 30 : 34} />
          ホームへ
        </button>
        <MedalCounter value={save.medals} />
      </header>

      {/* 道: すすんだ ところは きいろ、まだの ところは しろ */}
      <svg className="quest-road" viewBox={`0 0 ${stage.w} ${stage.h}`} width={stage.w} height={stage.h} aria-hidden="true">
        {tiles.slice(1).map((tile) => {
          const d = roadPath(layout.tiles[tile.index - 1], layout.tiles[tile.index]);
          const walked = tile.index <= at;
          return (
            <g key={tile.index} className={walked ? 'quest-road-walked' : 'quest-road-ahead'}>
              <path className="quest-road-edge" d={d} />
              <path className="quest-road-fill" d={d} />
              <path className="quest-road-dots" d={d} />
            </g>
          );
        })}
      </svg>

      {/* おくの マスから 先に かく（てまえの マスが 上に かさなる） */}
      {tiles
        .slice()
        .sort((a, b) => layout.tiles[a.index].y - layout.tiles[b.index].y)
        .map((tile) => {
          const boss = tile.kind === 'boss';
          const here = tile.index === pieceAt;
          const b = tileBox(layout, tile.index, here);
          const tone = boss ? `boss-${tile.state}` : tile.kind === 'moya' && tile.state !== 'done' ? `moya-${tile.state}` : tile.state;
          return (
            <button
              key={tile.index}
              className={`quest-tile quest-tile-${tile.kind} quest-tile-${tile.state}${here ? ' quest-tile-here' : ''}`}
              style={box(b)}
              onClick={() => onTile(tile)}
              aria-label={tileLabel(tile, MONS[bossId].name)}
            >
              {tile.state === 'now' && <span className="quest-ring" style={{ width: (boss ? layout.bossTileW : layout.tileW) + 26, height: layout.tileH + 22 }} aria-hidden="true" />}
              <TileDisc w={boss ? layout.bossTileW : layout.tileW} h={layout.tileH} tone={tone} />
              {boss ? (
                <span className="quest-boss" style={{ bottom: layout.tileH / 2 + TILE_DEPTH + BADGE_DROP - 8 }}>
                  <Mon id={bossId} size={layout.bossSize} silhouette={tile.state === 'ahead'} gems={tile.state === 'ahead' ? undefined : 9} bob={tile.state !== 'ahead'} />
                  {tile.state === 'ahead' && (
                    <span className="quest-boss-fog" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  )}
                  {tile.state === 'done' && (
                    <span className="quest-boss-crown">
                      <CrownIcon size={Math.round(layout.bossSize * 0.26)} />
                    </span>
                  )}
                </span>
              ) : (
                <span className={`quest-prop${here ? ' quest-prop-side' : ''}`} style={{ bottom: layout.tileH / 2 + TILE_DEPTH + BADGE_DROP - 4 }}>
                  {tile.kind === 'stones' && <StonesIcon size={layout.propSize} />}
                  {tile.kind !== 'stones' && tile.state === 'done' && <FlagArt size={Math.round(layout.propSize * 0.86)} />}
                  {tile.kind === 'moya' && tile.state !== 'done' && <MoyaArt size={here ? Math.round(layout.propSize * 0.74) : layout.propSize} />}
                </span>
              )}
              <span className="quest-badge">
                {tile.kind === 'stones' ? (
                  'とびいし'
                ) : boss ? (
                  <>
                    ぬし
                    {tile.state === 'ahead' && (
                      <span className="quest-badge-gems">
                        <Gem index={0} level={2} size={18} />
                        {lit}/9
                      </span>
                    )}
                  </>
                ) : tile.state === 'done' ? (
                  <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
                    <path d="M12 2 L15 8.800 L22.300 9.600 L16.800 14.500 L18.400 21.700 L12 18 L5.600 21.700 L7.200 14.500 L1.700 9.600 L9 8.800 Z" fill="#ffd23f" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
                  </svg>
                ) : (
                  tile.index
                )}
                {!boss && tile.kind !== 'stones' && <TierPips level={tileTier(tile.index).level} size={stage.portrait ? 6 : 7} />}
              </span>
            </button>
          );
        })}

      {/* コマ（あいぼう）: いま ちょうせんする マスに 立つ */}
      <div
        className={`quest-piece${hopping ? ' quest-piece-hop' : ''}${pieceAt === BOSS_TILE ? ' quest-piece-boss' : ''}`}
        style={{ left: piece.x - layout.pieceSize / 2, top: piece.y - layout.pieceSize, width: layout.pieceSize, height: layout.pieceSize }}
        onTransitionEnd={landed}
      >
        <span className="quest-piece-body">
          <Mon id={partnerId} size={layout.pieceSize} bob={!hopping} />
        </span>
        {!hopping && pieceAt === at && !progress.bossDefeated && <span className="quest-tap">{at === BOSS_TILE ? 'ちょうせん！' : 'タップ！'}</span>}
      </div>

      {/* ほうせき: ひかると コマが すすむ */}
      <div className="quest-info" style={box(layout.info)}>
        {!stage.portrait && <p className="quest-info-place">{island.place}</p>}
        <p className="quest-info-title">
          {progress.bossDefeated ? (
            'ぬしを たおした！'
          ) : bossTile.state === 'now' ? (
            'ぬしが まっている！'
          ) : (
            <>
              ぬしまで あと <b>{BOSS_TILE - at}</b>マス
            </>
          )}
        </p>
        <div className="quest-info-gems" aria-label={`ほうせき ${lit} / 9`}>
          {MULTIPLIERS.map((m, i) => (
            <Gem key={m} index={i} level={mastery[m]?.level ?? 0} size={gemSize} />
          ))}
        </div>
        {!stage.portrait && <p className="quest-info-note">ほうせきが ひかると コマが すすむよ</p>}
      </div>

      {/* 下の ひとこと: つぎに やること */}
      {note ? (
        <p key={note} className="quest-hint quest-hint-note" style={box(layout.hint)} onAnimationEnd={() => setNote(null)}>
          {note}
        </p>
      ) : nextOpen ? (
        <button className="btn btn-primary quest-hint quest-hint-next" style={box(layout.hint)} onClick={() => go('map')}>
          つぎの しまへ いこう！
        </button>
      ) : (
        <p className="quest-hint" style={box(layout.hint)}>
          {progress.bossDefeated ? (
            <b>すきな マスで また あそべるよ（おくほど つよい）</b>
          ) : bossTile.state === 'now' ? (
            <b>ぬしを タップで ちょうせん！</b>
          ) : (
            <>
              <span className="quest-hint-text">
                <b>ひかる マスを タップ！</b>
                <span>{dailyOpen ? '12もん クリアで きょうの ガチャ！' : tileTier(at).big ? 'おおモヤの マスは てきが つよいぞ！' : 'おくの マスほど てきが つよいよ'}</span>
              </span>
              {dailyOpen && <DailyCapsule fog size={stage.portrait ? 44 : 42} />}
            </>
          )}
        </p>
      )}
    </div>
  );
}
