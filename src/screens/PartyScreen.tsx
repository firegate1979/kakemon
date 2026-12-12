import { useEffect, useState } from 'react';
import { Backdrop, Hearts, PowerBadge, RarityStars, RoleChips, RoleIcon, RoleList, TypeBadge } from '../components/ui';
import { IslandTabs } from '../components/IslandTabs';
import { PartyFusionTabs } from '../components/PartyFusionTabs';
import { evolvesTo, isBossId, isLegendId, LEGEND_IDS, MONS, PARTNERS, partnerMonId, rarityOf, ROLE_NAME, rolesOf, TYPE_COLOR, typeOf, type MonType } from '../data/monsters';
import { homeDanOf, PLAYABLE_DANS, stageOf } from '../data/stages';
import { unitOf } from '../engine/scale';
import { coverage, matchup, MATCHUP_MARK, strongAgainst, TRIANGLE, weakAgainst } from '../engine/affinity';
import { bestMaterials, canBeBase, EVO_NEED, evolvableBases, pointsOf } from '../engine/fusion';
import { hasRoom, isInParty, PARTY_POOL, PARTY_SIZE, powerMeters, teamStats } from '../engine/party';
import { wallName } from '../engine/wall';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { clamp } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { nextWallOf, recommendFor, useGame } from '../store/gameStore';
import { partyMine, stageProgress } from '../store/saveData';

/**
 * なかま画面: あいぼう（固定）＋ なかま2体を えらぶ。
 * まよわないように「おすすめ」1タップで つよい子が ならぶ。
 * 「パーティの ちから」4本メーター（⚔ついげき・❤げんき・🛡まもり・✨ひっさつ）で 編成の つよさが 見える。
 * ぬしは たおした あとに なかまに できる。しまが ふえたら、しまの タブで 子を きりかえる。
 */
const sel0Type = (id: string | null): MonType | null => (id ? typeOf(id) : null);

/** ぞくせいの まる（ほのお・みず・くさ）。 */
/** 小さい まるの 中の しるし（ほのお＝ほのお・くさ＝はっぱ・みず＝しずく）。字が 入らない 大きさの時に つかう。 */
const TYPE_ICON: Partial<Record<MonType, string>> = {
  ほのお: 'M12.5 2c.8 3.6 5.5 6 5.5 11.2a6 6 0 0 1-12 0c0-2.4 1.1-4.2 2.4-5.4.2 1.9.9 3 2 3.3C10.200 7.800 10.700 4.900 12.500 2z',
  くさ: 'M4.500 19.500C4.500 10.500 10.500 4.500 20 4.500c0 9.500-6 15-15.500 15zM7.500 16.500l6.500-6.500',
  みず: 'M12 2.500c4.200 5 6.500 8.300 6.500 11.500a6.500 6.500 0 0 1-13 0c0-3.200 2.300-6.500 6.500-11.500z',
  ひかり: 'M12 2.500l2.700 6.300 6.800.600-5.200 4.500 1.600 6.700L12 17l-5.900 3.600 1.600-6.700-5.200-4.500 6.800-.600z',
  やみ: 'M15.500 3a9.200 9.200 0 1 0 5.500 13.800A7.600 7.600 0 0 1 15.500 3z',
};

function TypeDot({ type, size = 30 }: { type: MonType; size?: number }) {
  const icon = size < 44 ? TYPE_ICON[type] : undefined;
  return (
    <span className="type-dot" style={{ background: TYPE_COLOR[type], width: size, height: size, fontSize: Math.round(size * (type.length >= 3 ? 0.28 : 0.36)) }} aria-label={type}>
      {icon ? (
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} aria-hidden="true">
          <path d={icon} fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" fillRule="evenodd" />
        </svg>
      ) : (
        type
      )}
    </span>
  );
}

export function PartyScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const pendingJoin = useGame((s) => s.pendingJoin);
  const pendingSwapBase = useGame((s) => s.pendingSwapBase);
  const setPendingJoin = useGame((s) => s.setPendingJoin);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const joinParty = useGame((s) => s.joinParty);
  const swapParty = useGame((s) => s.swapParty);
  const leaveParty = useGame((s) => s.leaveParty);
  const autoParty = useGame((s) => s.autoParty);
  const { portrait, h: stageH } = useStage();
  // たてむき: 高さに よゆうが あれば カードを 大きく する（CSS の --party-grow と 同じ 式）
  const grow = portrait ? Math.round(clamp((stageH - 900) * 0.2, 0, 40) / 2) : 0;
  // いま いる しまの あいて（やせいモンの 多くと ぬし）の ぞくせい。カードの ◎ / △ は これに たいする あいしょう
  const here = stageOf(save.currentDan);

  const party = save.party;
  // なかまに できる子: やせいモン ＋ たおした あとの ぬし
  const mine = partyMine(save);
  const [chartOpen, setChartOpen] = useState(false);
  const owned = PARTY_POOL.filter((id) => (mine[id]?.count ?? 0) > 0);
  const [selected, setSelected] = useState<string | null>(pendingJoin ?? party[0] ?? owned[0] ?? null);
  // こうたい相手を えらんでいる子（ガチャの「いっしょに いく！」や がったいの「なかまに いれる」から来た時は 最初から）
  const [swapping, setSwapping] = useState<string | null>(pendingJoin);
  const [swapBase, setSwapBase] = useState<string | null>(pendingSwapBase);

  useEffect(() => () => setPendingJoin(null), [setPendingJoin]);

  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  // ちからの 数字は いま いる しまの たんい（だん × ○）
  const meters = powerMeters(teamStats(party, save.partnerStage === 2, undefined, undefined, unitOf(save.currentDan)));
  // しまの タブ: ひらいた しま（と、もう 子が いる しま）。えらんでいる子の しまから はじまる
  const dans = PLAYABLE_DANS.filter((d) => stageProgress(save, d).unlocked || [...stageOf(d).wildIds, stageOf(d).bossId ?? ''].some((id) => (mine[id]?.count ?? 0) > 0));
  const [islandTab, setIslandTab] = useState<number>(() => {
    const home = selected ? homeDanOf(selected) : null;
    return home !== null && dans.includes(home) ? home : dans.includes(save.currentDan) ? save.currentDan : (dans[0] ?? save.currentDan);
  });
  // ★4 でんせつの タブ: がったいで でんせつが うまれたら あらわれる（しまには すんでいない）
  const hasLegend = LEGEND_IDS.some((id) => (mine[id]?.count ?? 0) > 0);
  const [legendTab, setLegendTab] = useState<boolean>(() => !!selected && isLegendId(selected));
  const showLegend = hasLegend && legendTab;
  const hasTabs = dans.length + (hasLegend ? 1 : 0) > 1;
  const tabStage = stageOf(islandTab);
  const rosterIds: readonly string[] = showLegend ? LEGEND_IDS : [...tabStage.wildIds, ...(tabStage.bossId ? [tabStage.bossId] : [])];
  // おすすめは あいぼうの ぞくせいも 見る（3すくみが かぶらない子を えらびやすい）
  const recommended = recommendFor(save);
  // 3すくみ: あいての ぞくせい 3つに たいする いまの パーティの あいしょう（◎ まもれる / △ にがて）
  const partnerType = PARTNERS[save.partner ?? 'fire'].type;
  const cover = coverage(partnerType, party.map((id) => typeOf(id)));
  const selStrong = sel0Type(selected) ? strongAgainst(sel0Type(selected)!) : null;
  const selWeak = sel0Type(selected) ? weakAgainst(sel0Type(selected)!) : null;
  const isRecommended = recommended.length === party.length && recommended.every((id) => party.includes(id));
  const sel = selected ? MONS[selected] : null;
  const selIn = selected ? isInParty(party, selected) : false;
  const evolvable = new Set(evolvableBases(save.collection, save.evoPoints));
  const swapBaseSlot = swapping && swapBase ? party.indexOf(swapBase) : -1;
  const selCanBase = !!selected && canBeBase(selected);
  const selEvoPt = selCanBase && selected ? pointsOf(save.evoPoints, selected) : 0;
  const selCanEvo = !!selected && evolvable.has(selected);
  const selHasMat = selCanBase && selected ? bestMaterials(save.collection, save.evoPoints, selected).length > 0 : false;
  const selEvoTarget = selCanBase && selected ? evolvesTo(selected) : null;
  const selTargetSeen = !!selEvoTarget && ((save.collection[selEvoTarget]?.count ?? 0) > 0 || save.collection[selEvoTarget]?.seen === true);
  const showEvoBtn = selCanEvo || selHasMat;
  const nextWall = nextWallOf(save);

  const pick = (id: string) => {
    setSelected(id);
    setSwapping(null);
    setSwapBase(null);
    const home = homeDanOf(id);
    setLegendTab(isLegendId(id));
    if (home !== null && dans.includes(home)) setIslandTab(home);
  };

  const onJoin = () => {
    if (!selected) return;
    if (hasRoom(party)) {
      joinParty(selected);
      fx()?.stars(portrait ? 270 : 330, portrait ? 190 : 210, 12, 0.8);
    } else {
      setSwapping(selected);
      setSwapBase(null);
    }
  };

  const onSlot = (slot: number) => {
    const id = party[slot];
    if (swapping) {
      swapParty(slot, swapping);
      setSelected(swapping);
      setSwapping(null);
      setSwapBase(null);
      fx()?.stars(portrait ? 270 : 330, portrait ? 190 : 210, 12, 0.8);
      return;
    }
    if (id) pick(id);
  };

  const onAuto = () => {
    autoParty();
    setSwapping(null);
    setSwapBase(null);
    setSelected(recommended[0] ?? selected);
  };

  return (
    <div className={`screen party-screen${swapping ? ' is-swapping' : ''}${hasTabs ? ' party-has-tabs' : ''}${showLegend ? ' party-legend-tab' : ''}`}>
      <Backdrop variant="day" />
      <header className="home-head">
        <PartyFusionTabs active="party" />
        {/* 3すくみ: あいての ぞくせいごとの あいしょう（タップで 図を ひらく） */}
        <button className="affinity-pill" onClick={() => setChartOpen(true)} aria-label="あいしょうの 図を みる">
          <span className="affinity-pill-label">あいて</span>
          {cover.map((c) => (
            <span key={c.enemy} className={`affinity-pill-item affinity-pill-${c.mark}`}>
              <TypeDot type={c.enemy} size={portrait ? 30 : 34} />
              <b>{c.mark === 'even' ? '・' : MATCHUP_MARK[c.mark]}</b>
            </span>
          ))}
          <span className="affinity-pill-help">？</span>
        </button>
        <button className="btn btn-small party-home" onClick={() => go('home')}>
          ホームへ
        </button>
      </header>

      <section className="party-team">
        <div className="party-slot party-slot-partner">
          <span className="party-slot-label">あいぼう</span>
          <Mon id={partnerId} size={portrait ? 90 : 112} bob />
          <span className="party-slot-name">{MONS[partnerId].name}</span>
        </div>
        {Array.from({ length: PARTY_SIZE }, (_, slot) => {
          const id = party[slot];
          const isSwapFocus = swapping && swapBaseSlot === slot;
          const isSwapAlt = swapping && swapBaseSlot >= 0 && swapBaseSlot !== slot;
          return (
            <button
              key={slot}
              className={`party-slot${id ? '' : ' party-slot-empty'}${id && selected === id ? ' party-slot-on' : ''}${isSwapFocus ? ' party-slot-swap-focus' : ''}${isSwapAlt ? ' party-slot-swap-alt' : ''}`}
              onClick={() => onSlot(slot)}
            >
              <span className="party-slot-label">なかま {slot + 1}</span>
              {id && !swapping && evolvable.has(id) && (
                <span className="party-slot-evolve" aria-label="しんか できる">
                  ▲
                </span>
              )}
              {id ? (
                <>
                  <Mon id={id} size={portrait ? 90 : 112} shiny={!!save.collection[id]?.shiny} gems={isBossId(id) ? 9 : undefined} aura bob style={{ animationDelay: `${0.2 + slot * 0.2}s` }} />
                  <span className="party-slot-name">{MONS[id].name}</span>
                  {rolesOf(id).length > 2 ? (
                    <span className="skill-chips">
                      <span className="skill-chip skill-chip-all">
                        {rolesOf(id).map((r) => (
                          <RoleIcon key={r.kind} kind={r.kind} size={portrait ? 16 : 19} />
                        ))}
                      </span>
                    </span>
                  ) : (
                    <RoleChips roles={rolesOf(id)} size={portrait ? 16 : 19} />
                  )}
                </>
              ) : (
                <span className="party-slot-plus">＋</span>
              )}
              {swapping && (
                <span className={`party-slot-swap${isSwapFocus ? ' party-slot-swap-main' : ''}`}>
                  {isSwapFocus ? 'ここを タップ！' : id ? 'こうたい' : 'ここに'}
                </span>
              )}
            </button>
          );
        })}
      </section>

      <div className="party-power" aria-label="パーティの ちから">
        {swapping ? (
          <b className="party-ask">
            {swapBaseSlot >= 0 && party[swapBaseSlot] ? `${MONS[party[swapBaseSlot]].name} と こうたい しよう！` : 'だれと こうたい する？'}
          </b>
        ) : (
          <>
            <span className="party-power-title">
              パーティの
              <br />
              ちから
            </span>
            {meters.map((m) => (
              <span key={m.kind} className={`power-meter power-meter-${m.kind}`} aria-label={`${ROLE_NAME[m.kind]} ${m.text}`}>
                <RoleIcon kind={m.kind} size={portrait ? 24 : 28} />
                <b key={m.text} className="power-meter-text">
                  {m.text}
                </b>
                <span className="power-meter-bar">
                  <span className="power-meter-fill" style={{ width: `${Math.round(m.ratio * 100)}%` }} />
                </span>
              </span>
            ))}
          </>
        )}
      </div>

      <IslandTabs
        dans={dans}
        value={islandTab}
        onChange={(d) => {
          setIslandTab(d);
          setLegendTab(false);
        }}
        className="party-tabs"
        legend={hasLegend ? { on: showLegend, onSelect: () => setLegendTab(true) } : undefined}
      />

      <section className="party-roster">
        {rosterIds.map((id) => {
          const have = (mine[id]?.count ?? 0) > 0;
          const inTeam = isInParty(party, id);
          const boss = isBossId(id);
          // この しまの あいてに つよい（◎）／にがて（△）
          const mark = have ? matchup(typeOf(id), here.type) : 'even';
          return (
            <button
              key={id}
              className={`party-card party-card-${boss ? 'boss' : `r${rarityOf(id)}`}${selected === id ? ' party-card-on' : ''}${have ? '' : ' party-card-unknown'}`}
              onClick={() => have && pick(id)}
              disabled={!have}
              aria-label={have ? `${MONS[id].name}${inTeam ? '（なかま）' : ''}` : 'まだ あっていない子'}
            >
              {have && (
                <span className={`party-card-type${mark === 'even' ? '' : ` party-card-type-${mark}`}`} aria-label={mark === 'good' ? `${typeOf(id)}（この しまで つよい）` : mark === 'bad' ? `${typeOf(id)}（この しまは にがて）` : typeOf(id)}>
                  <TypeDot type={typeOf(id)} size={portrait ? 20 : 24} />
                  {mark !== 'even' && <b>{MATCHUP_MARK[mark]}</b>}
                </span>
              )}
              <Mon id={id} size={showLegend ? (portrait ? 64 : 80) : hasTabs ? (portrait ? Math.min(56, 42 + grow) : 54) : portrait ? Math.min(56, 52 + grow) : 66} silhouette={!have} shiny={have && !!save.collection[id]?.shiny} gems={boss && have ? 9 : undefined} />
              {boss ? <span className="party-card-nushi">ぬし</span> : <RarityStars rarity={rarityOf(id)} size={showLegend ? (portrait ? 13 : 16) : portrait ? 11 : 14} />}
              {have ? <PowerBadge roles={rolesOf(id)} size={portrait ? 16 : 19} /> : <span className="power-badge power-badge-unknown">？</span>}
              {inTeam && <span className="party-card-in">なかま</span>}
              {have && evolvable.has(id) && (
                <span className={`party-card-evolve${inTeam ? ' party-card-evolve-below' : ''}`} aria-label="しんか できる">
                  ▲
                </span>
              )}
            </button>
          );
        })}
      </section>

      <aside className={`party-detail${selCanBase ? ' party-detail-has-evo' : ''}`}>
        {sel && selected ? (
          <>
            <div className="party-detail-art">
              <Mon key={selected} id={selected} size={portrait ? (selCanBase ? 108 : 118) : selCanBase ? 126 : 150} shiny={!!save.collection[selected]?.shiny} gems={isBossId(selected) ? 9 : undefined} aura bob className="pop-in" />
            </div>
            <div className="party-detail-info">
              <p className="party-detail-rank">
                {isBossId(selected) ? <span className="party-detail-nushi">{stageOf(homeDanOf(selected) ?? save.currentDan).name}の ぬし</span> : <RarityStars rarity={rarityOf(selected)} size={portrait ? (isLegendId(selected) ? 19 : 22) : isLegendId(selected) ? 23 : 26} label />}
              </p>
              <p className="party-detail-name">
                {sel.name} <TypeBadge type={sel.type} />
              </p>
              <p className="party-detail-affinity">
                {selStrong && selWeak ? (
                  <>
                    <span className="affinity-good">
                      ◎ <TypeDot type={selStrong} size={portrait ? 20 : 22} /> {selStrong}に つよい
                    </span>
                    <span className="affinity-bad">
                      △ <TypeDot type={selWeak} size={portrait ? 20 : 22} /> {selWeak}に にがて
                    </span>
                  </>
                ) : (
                  <span className="affinity-even">どの あいてにも ふつう</span>
                )}
              </p>
              {rolesOf(selected).length > 2 ? (
                <RoleChips roles={rolesOf(selected)} size={portrait ? 17 : 22} />
              ) : (
                <RoleList roles={rolesOf(selected)} size={portrait ? 22 : 26} />
              )}
              <p className="party-detail-kizuna">
                キズナ <Hearts count={save.collection[selected]?.kizuna ?? 0} size={portrait ? 18 : 20} />
              </p>
            </div>
            {selCanBase && selEvoTarget && (
              <div className={`party-detail-evo${selCanEvo ? ' party-detail-evo-ready' : ''}`}>
                <div className="party-detail-evo-head">
                  <span>{selCanEvo ? `▲ しんか できる！ (${selEvoPt}pt)` : `しんか ${selEvoPt}/${EVO_NEED} pt`}</span>
                  <span>→ {selTargetSeen ? MONS[selEvoTarget].name : '？？？'}</span>
                </div>
                <div className="party-detail-evo-bar" aria-label={`しんかポイント ${selEvoPt} / ${EVO_NEED}`}>
                  <span className="party-detail-evo-fill" style={{ width: `${Math.min(100, (selEvoPt / EVO_NEED) * 100)}%` }} />
                </div>
              </div>
            )}
            <div className="party-detail-actions">
              {selIn ? (
                <button className="btn party-action" onClick={() => leaveParty(selected)}>
                  おやすみ する
                </button>
              ) : (
                <button className={`btn btn-primary party-action${swapping ? ' btn-on' : ' btn-ready'}`} onClick={onJoin}>
                  {swapping ? 'うえの なかまを タップ！' : 'いっしょに いく！'}
                </button>
              )}
              {showEvoBtn && (
                <button
                  className={`btn party-evo-btn${selCanEvo ? ' party-evo-btn-ready' : ''}`}
                  onClick={() => {
                    setFusionBase(selected);
                    go('fusion');
                  }}
                >
                  {selCanEvo ? 'しんか させる ▶' : 'がったい ▶'}
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="party-empty">
            まだ なかまが いないよ。
            <br />
            ぼうけんや ガチャで みつけよう！
          </p>
        )}
      </aside>

      <footer className="party-buttons">
        {owned.length > 0 ? (
          <button className={`btn btn-big party-auto${isRecommended ? ' btn-locked' : ''}`} onClick={onAuto} disabled={isRecommended}>
            おすすめ
            <small>{isRecommended ? 'いまが おすすめ！' : nextWall !== null ? `${wallName(nextWall)}に 合わせる` : 'つよい子を えらぶ'}</small>
          </button>
        ) : (
          <button className="btn btn-gacha btn-big" onClick={() => go('gacha')}>
            ガチャへ
          </button>
        )}
        <button className="btn btn-primary btn-big party-start" onClick={() => go('quest')}>
          ぼうけんへ！
        </button>
      </footer>

      {chartOpen && (
        <div className="overlay" onClick={() => setChartOpen(false)}>
          <div className="dialog affinity-dialog" onClick={(e) => e.stopPropagation()}>
            <p className="dialog-title">あいしょう</p>
            <div className="affinity-chart" aria-label="ほのおは くさに つよい。くさは みずに つよい。みずは ほのおに つよい。">
              <svg viewBox="0 0 300 250" className="affinity-chart-arrows" aria-hidden="true">
                <defs>
                  <marker id="aff-arrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
                    <path d="M0 0 L10 5 L0 10 Z" fill="#241445" />
                  </marker>
                </defs>
                {/* ほのお（上）→ くさ（右下）→ みず（左下）→ ほのお */}
                <path d="M183 82 L226 158" stroke="#241445" strokeWidth={7} strokeLinecap="round" markerEnd="url(#aff-arrow)" fill="none" />
                <path d="M196 196 L104 196" stroke="#241445" strokeWidth={7} strokeLinecap="round" markerEnd="url(#aff-arrow)" fill="none" />
                <path d="M74 158 L117 82" stroke="#241445" strokeWidth={7} strokeLinecap="round" markerEnd="url(#aff-arrow)" fill="none" />
              </svg>
              {TRIANGLE.map((t, i) => (
                <span key={t} className={`affinity-chart-node affinity-chart-node-${i}`}>
                  <TypeDot type={t} size={84} />
                </span>
              ))}
              <span className="affinity-chart-word">
                やじるしの
                <br />
                さきに つよい
              </span>
            </div>
            <ul className="affinity-rules">
              <li>
                <b className="affinity-good">◎ とくい</b>
                <span>なかまの ついげきが 2ばい！ てきの こうげきも ガード！</span>
              </li>
              <li>
                <b className="affinity-bad">△ にがて</b>
                <span>ついげきが ちいさくなる。とくいな子と いっしょに いこう</span>
              </li>
              <li>
                <b className="affinity-even">ひかり・やみ</b>
                <span>どの あいてにも ふつう</span>
              </li>
              <li>
                <b className="affinity-good">カードの ◎</b>
                <span>
                  いまの しま（{here.name}）の あいてに つよい子
                </span>
              </li>
            </ul>
            <div className="dialog-buttons">
              <button className="btn btn-primary btn-big" onClick={() => setChartOpen(false)}>
                わかった！
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
