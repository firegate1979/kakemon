import { useState, type CSSProperties } from 'react';
import { Backdrop, Hearts, RarityStars, RoleChips, RoleList, TypeBadge } from '../components/ui';
import { isBossId, LEGEND_IDS, MONS, PARTNERS, rarityOf, RARITY_LABEL, rolesOf, ZUKAN_TOTAL, type Rarity } from '../data/monsters';
import { STAGE_ORDER, stageOf } from '../data/stages';
import { useStage } from '../layout/StageContext';
import { tallness } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { isSeen } from '../engine/drops';
import { useGame } from '../store/gameStore';
import { defeatedBossIds, stageProgress } from '../store/saveData';

interface Entry {
  key: string;
  /** いま見せる すがた */
  monId: string;
  /** ずかんの ばんごう（あいぼうは 1。しまの 子の あとに でんせつが つづく） */
  no: number | null;
  label: string;
  found: boolean;
  /** ぼうけんで であった（まだ なかまでは ない）: うすい すがたと なまえが 見える */
  seen: boolean;
  /** いま いる数（やせいだけ） */
  count: number;
  hasShiny: boolean;
  kizuna: number | null;
  /** レア度（やせいだけ） */
  rarity?: Rarity;
  /** ぬしの しま（だん） */
  bossOf?: number;
  /** ★4 でんせつ（がったいで しか 会えない） */
  legend?: boolean;
}

/** タブ: あいぼう / しま（だん）/ でんせつ。 */
type Tab = 'partner' | 'legend' | number;

/** でんせつの ずかん ばんごうの はじまり（ぜんぶの しまの 子の あと）。 */
function legendFirstNo(): number {
  return STAGE_ORDER.reduce((no, d) => no + stageOf(d).wildIds.length + (stageOf(d).bossId ? 1 : 0), 2);
}

/** その しまの ずかん ばんごうの はじまり（あいぼう = 1。しまの 順番どおりに つづく）。 */
function firstNoOf(dan: number): number {
  let no = 2;
  for (const d of STAGE_ORDER) {
    if (d === dan) return no;
    const s = stageOf(d);
    no += s.wildIds.length + (s.bossId ? 1 : 0);
  }
  return no;
}

/**
 * ずかん（タブ: あいぼう／しまごと／でんせつ）。1ページは 14マスまで（スクロールなし）。
 * 5のしま = やせい12ひき＋ぬし、ほかの しま = やせい7ひき＋ぬし。でんせつ = ★4 の 5ひき（がったいで うまれる）。
 */
export function ZukanScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const line = PARTNERS[save.partner ?? 'fire'];
  const { portrait, h: stageH } = useStage();
  // たてむき: のっぽな画面ほど、一覧のマスと くわしい絵を大きくする
  const k = portrait ? tallness(stageH) : 0;
  const cellH = Math.round(86 + 40 * k);
  const artSize = Math.round(140 + 84 * k);
  const rootVars = portrait
    ? ({ '--z-cell-h': `${cellH}px`, '--z-detail-top': `${164 + cellH * 3 + 10 * 2 + 16}px`, '--z-art': `${artSize}px` } as CSSProperties)
    : undefined;

  const beaten = defeatedBossIds(save);
  const [tab, setTab] = useState<Tab>(save.currentDan);

  const wildEntry = (id: string, no: number): Entry => {
    const c = save.collection[id];
    const rarity = rarityOf(id);
    return {
      key: id,
      monId: id,
      no,
      label: `★${rarity} ${RARITY_LABEL[rarity]}`,
      found: (c?.count ?? 0) > 0,
      seen: isSeen(save.collection, id),
      count: c?.count ?? 0,
      hasShiny: !!c?.shiny,
      kizuna: c?.kizuna ?? 0,
      rarity,
    };
  };

  const pageOf = (t: Tab): Entry[] => {
    if (t === 'partner') {
      // あいぼうは 1ぴき（しんかまえ・しんかごの 2つの すがた）
      return line.forms.map((id, i) => {
        const found = i === 0 || save.partnerStage === 2;
        return { key: id, monId: id, no: 1, label: i === 0 ? 'あいぼう' : 'あいぼう（しんか）', found, seen: found, count: 0, hasShiny: false, kizuna: null };
      });
    }
    if (t === 'legend') {
      // ★4 でんせつ: まだ 会っていない子は かげだけ 見える（どの ぞくせいかは 色で わかる）
      const first = legendFirstNo();
      return LEGEND_IDS.map((id, i) => {
        const c = save.collection[id];
        const found = (c?.count ?? 0) > 0;
        return { key: id, monId: id, no: first + i, label: `★4 ${RARITY_LABEL[4]}`, found, seen: found, count: c?.count ?? 0, hasShiny: !!c?.shiny, kizuna: null, rarity: 4 as Rarity, legend: true };
      });
    }
    const s = stageOf(t);
    const first = firstNoOf(t);
    const list = s.wildIds.map((id, i) => wildEntry(id, first + i));
    if (s.bossId) {
      const found = beaten.includes(s.bossId);
      list.push({ key: s.bossId, monId: s.bossId, no: first + s.wildIds.length, label: `${s.name}の ぬし`, found, seen: found, count: 0, hasShiny: false, kizuna: null, bossOf: t });
    }
    return list;
  };

  const entries = pageOf(tab);
  const [selected, setSelected] = useState<string | null>(null);
  const [shiny, setShiny] = useState(false);

  const entry = entries.find((e) => e.key === selected) ?? entries[0];
  const mon = MONS[entry.monId];
  const showShiny = shiny && entry.hasShiny;
  // みつけた数: あいぼう 1 ＋ やせい ＋ たおした ぬし ＋ でんせつ
  const foundCount =
    1 +
    STAGE_ORDER.reduce((n, d) => n + stageOf(d).wildIds.filter((id) => (save.collection[id]?.count ?? 0) > 0).length, 0) +
    beaten.length +
    LEGEND_IDS.filter((id) => (save.collection[id]?.count ?? 0) > 0).length;
  const pageFound = (t: Tab) => (t === 'partner' ? 1 : pageOf(t).filter((e) => e.found).length);
  const pageTotal = (t: Tab) => (t === 'partner' ? 1 : pageOf(t).length);

  const select = (key: string) => {
    setSelected(key);
    setShiny(false);
  };
  const openTab = (t: Tab) => {
    setTab(t);
    setSelected(null);
    setShiny(false);
  };

  const tabs: { tab: Tab; label: string; off: boolean; fog: boolean }[] = [
    { tab: 'partner', label: 'あいぼう', off: false, fog: false },
    ...STAGE_ORDER.map((d) => {
      const s = stageOf(d);
      return { tab: d as Tab, label: String(d), off: !s.playable, fog: !s.playable || !stageProgress(save, d).unlocked };
    }),
    { tab: 'legend', label: 'でんせつ', off: false, fog: false },
  ];

  return (
    <div className="screen zukan-screen zukan-tabbed" style={rootVars}>
      <Backdrop variant="night" />
      <header className="home-head">
        <h1 className="home-title outlined">かけモン ずかん</h1>
        <span className="zukan-count">
          みつけた <b>{foundCount}</b> / {ZUKAN_TOTAL}
        </span>
      </header>

      <div className="zukan-tabs" role="tablist" aria-label="ずかんの ページ">
        {tabs.map((t) => {
          const isDan = typeof t.tab === 'number';
          const total = pageTotal(t.tab);
          const done = (isDan || t.tab === 'legend') && !t.off && pageFound(t.tab) === total;
          return (
            <button
              key={String(t.tab)}
              role="tab"
              aria-selected={tab === t.tab}
              aria-label={isDan ? `${t.label}のしま` : t.label}
              disabled={t.off}
              className={`zukan-tab${isDan ? ' zukan-tab-dan' : ` zukan-tab-${t.tab}`}${tab === t.tab ? ' zukan-tab-on' : ''}${t.fog ? ' zukan-tab-fog' : ''}${done ? ' zukan-tab-done' : ''}`}
              onClick={() => openTab(t.tab)}
            >
              {t.off ? '？' : t.label}
            </button>
          );
        })}
      </div>

      <div className={`zukan-grid${entries.length <= 10 ? ' zukan-grid-few' : ''}${tab === 'legend' ? ' zukan-grid-legend' : ''}`}>
        {entries.map((e) => (
          <button
            key={e.key}
            className={`zukan-cell${entry.key === e.key ? ' zukan-cell-on' : ''}${e.found ? '' : ' zukan-cell-unknown'}${!e.found && e.seen ? ' zukan-cell-seen' : ''}${e.rarity ? ` zukan-cell-r${e.rarity}` : ''}${e.bossOf !== undefined ? ' zukan-cell-boss' : ''}`}
            onClick={() => select(e.key)}
          >
            <span className="zukan-no">{e.no === null ? 'No.？' : `No.${e.no}`}</span>
            <Mon id={e.monId} size={(portrait ? Math.round(44 + 28 * k) : 76) + (e.legend ? (portrait ? 20 : 24) : 0)} silhouette={!e.seen} gems={9} className={!e.found && e.seen ? 'mon-seen' : undefined} />
            <span className="zukan-cell-name">{e.seen ? MONS[e.monId].name : '？？？'}</span>
            {e.count > 1 && <span className="zukan-cell-count">×{e.count}</span>}
            {e.rarity && (
              <span className="zukan-cell-stars">
                <RarityStars rarity={e.rarity} size={portrait ? (e.rarity === 4 ? 11 : 12) : e.rarity === 4 ? 14 : 15} />
              </span>
            )}
            {e.bossOf !== undefined && <span className="zukan-cell-nushi">ぬし</span>}
            {e.hasShiny && <span className="zukan-kira">キラ</span>}
          </button>
        ))}
      </div>

      <aside className="zukan-detail">
        <span className={`zukan-label${entry.rarity ? ` zukan-label-r${entry.rarity}` : ''}`}>
          {entry.rarity ? <RarityStars rarity={entry.rarity} size={18} label /> : entry.label}
        </span>
        <div className="zukan-art">
          <Mon
            key={`${entry.monId}-${showShiny}`}
            id={entry.monId}
            size={portrait ? artSize - 16 : 200}
            silhouette={!entry.seen}
            shiny={showShiny}
            bob={entry.found}
            gems={9}
            aura
            className={`pop-in${!entry.found && entry.seen ? ' mon-seen' : ''}`}
          />
        </div>
        {entry.found ? (
          <>
            <p className="zukan-name">
              {mon.name} <TypeBadge type={mon.type} />
            </p>
            <p className="zukan-desc">{mon.desc}</p>
            {rolesOf(entry.monId).length > 0 && (
              <div className="zukan-skill">
                {/* ぬしは ロールが 4つ: ふだで ならべる */}
                {portrait || rolesOf(entry.monId).length > 2 ? (
                  <RoleChips roles={rolesOf(entry.monId)} size={22} />
                ) : (
                  <RoleList roles={rolesOf(entry.monId)} size={24} />
                )}
              </div>
            )}
            {entry.kizuna !== null && (
              <p className="zukan-kizuna">
                キズナ <Hearts count={entry.kizuna} size={portrait ? 20 : 22} />
                <span className="zukan-have">いま {entry.count}ひき</span>
              </p>
            )}
            <div className="zukan-toggles">
              {entry.hasShiny && (
                <button className={`btn btn-small${showShiny ? ' btn-on' : ''}`} onClick={() => setShiny((v) => !v)}>
                  {showShiny ? 'いつもの いろ' : 'いろちがいを みる'}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="zukan-name">
              {entry.seen ? mon.name : '？？？'}
              {entry.legend && (
                <>
                  {' '}
                  <TypeBadge type={mon.type} />
                </>
              )}
            </p>
            <p className="zukan-desc">
              {entry.legend
                ? `${mon.type}の でんせつの かけモン。${mon.type}の ★3 スーパーレアを ベースに「がったい」で 100ポイント ためると…？`
                : entry.seen
                  ? 'ぼうけんで であった！ モヤを はらすと なかまに なって くれるかも。'
                  : tab === 'partner'
                    ? 'あいぼうが しんかした すがた。ぬしを たおすと…？'
                    : isBossId(entry.monId)
                      ? `${stageOf(entry.bossOf ?? save.currentDan).name}の どこかに いる ぬし。ほうせきを ぜんぶ ひからせると…？`
                      : entry.rarity === 3
                        ? 'まぼろしの かけモン。メダルガチャを つづけると かならず あえる！'
                        : entry.rarity === 2
                          ? 'めずらしい かけモン。ぼうけんや ガチャで あえるかも！'
                          : 'まだ であっていない。ぼうけんや ガチャで あえるかも！'}
            </p>
          </>
        )}
      </aside>

      <button className="btn btn-big zukan-back" onClick={() => go('home')}>
        ホームへ
      </button>
    </div>
  );
}
