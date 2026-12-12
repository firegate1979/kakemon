import { useState, type CSSProperties } from 'react';
import { Backdrop, Hearts, RarityStars, RoleChips, RoleList, TypeBadge } from '../components/ui';
import { BOSS_ID, MONS, PARTNERS, rarityOf, RARITY_LABEL, rolesOf, WILD_IDS, type Rarity } from '../data/monsters';
import { useStage } from '../layout/StageContext';
import { tallness } from '../layout/stage';
import { Mon } from '../monsters/Mon';
import { isSeen } from '../engine/drops';
import { useGame } from '../store/gameStore';
import { defeatedBossIds } from '../store/saveData';

interface Entry {
  key: string;
  /** いま見せる すがた */
  monId: string;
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
  /** しんか前後を切りかえられる（あいぼう） */
  forms?: [string, string];
}

/** ずかん（1ページ: あいぼう・ぬし・やせい12ひき＝★1 5ひき・★2 4ひき・★3 3ひき）。 */
export function ZukanScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const line = PARTNERS[save.partner ?? 'fire'];
  const { portrait, h: stageH } = useStage();
  // たてむき: のっぽな画面ほど、一覧のマスと くわしい絵を大きくする
  const k = portrait ? tallness(stageH) : 0;
  const cellH = Math.round(104 + 38 * k);
  const artSize = Math.round(150 + 80 * k);
  const rootVars = portrait
    ? ({ '--z-cell-h': `${cellH}px`, '--z-detail-top': `${86 + cellH * 3 + 10 * 2 + 20}px`, '--z-art': `${artSize}px` } as CSSProperties)
    : undefined;

  const bossFound = defeatedBossIds(save).includes(BOSS_ID);
  const entries: Entry[] = [
    {
      key: 'partner',
      monId: line.forms[save.partnerStage - 1],
      label: 'あいぼう',
      found: true,
      seen: true,
      count: 0,
      hasShiny: false,
      kizuna: null,
      forms: save.partnerStage === 2 ? line.forms : undefined,
    },
    { key: BOSS_ID, monId: BOSS_ID, label: 'ぬし', found: bossFound, seen: bossFound, count: 0, hasShiny: false, kizuna: null },
    ...WILD_IDS.map((id) => {
      const c = save.collection[id];
      const rarity = rarityOf(id);
      return {
        key: id,
        monId: id,
        label: `★${rarity} ${RARITY_LABEL[rarity]}`,
        found: (c?.count ?? 0) > 0,
        seen: isSeen(save.collection, id),
        count: c?.count ?? 0,
        hasShiny: !!c?.shiny,
        kizuna: c?.kizuna ?? 0,
        rarity,
      };
    }),
  ];

  const [selected, setSelected] = useState('partner');
  const [shiny, setShiny] = useState(false);
  const [formIdx, setFormIdx] = useState<0 | 1>(save.partnerStage === 2 ? 1 : 0);

  const entry = entries.find((e) => e.key === selected) ?? entries[0];
  const viewId = entry.forms ? entry.forms[formIdx] : entry.monId;
  const mon = MONS[viewId];
  const foundCount = entries.filter((e) => e.found).length;
  const showShiny = shiny && entry.hasShiny;

  const select = (key: string) => {
    setSelected(key);
    setShiny(false);
  };

  return (
    <div className="screen zukan-screen" style={rootVars}>
      <Backdrop variant="night" />
      <header className="home-head">
        <h1 className="home-title outlined">かけモン ずかん</h1>
        <span className="zukan-count">
          みつけた <b>{foundCount}</b> / {entries.length}
        </span>
      </header>

      <div className="zukan-grid">
        {entries.map((e, i) => (
          <button
            key={e.key}
            className={`zukan-cell${selected === e.key ? ' zukan-cell-on' : ''}${e.found ? '' : ' zukan-cell-unknown'}${!e.found && e.seen ? ' zukan-cell-seen' : ''}${e.rarity ? ` zukan-cell-r${e.rarity}` : ''}`}
            onClick={() => select(e.key)}
          >
            <span className="zukan-no">No.{i + 1}</span>
            <Mon id={e.monId} size={portrait ? Math.round(58 + 26 * k) : 88} silhouette={!e.seen} gems={9} className={!e.found && e.seen ? 'mon-seen' : undefined} />
            <span className="zukan-cell-name">{e.seen ? MONS[e.monId].name : '？？？'}</span>
            {e.count > 1 && <span className="zukan-cell-count">×{e.count}</span>}
            {e.rarity && (
              <span className="zukan-cell-stars">
                <RarityStars rarity={e.rarity} size={portrait ? 12 : 15} />
              </span>
            )}
            {e.hasShiny && <span className="zukan-kira">キラ</span>}
          </button>
        ))}
      </div>

      <aside className="zukan-detail">
        <span className={`zukan-label${entry.rarity ? ` zukan-label-r${entry.rarity}` : ''}`}>
          {entry.rarity ? <RarityStars rarity={entry.rarity} size={18} label /> : entry.label}
        </span>
        <div className="zukan-art">
          <Mon key={`${viewId}-${showShiny}`} id={viewId} size={portrait ? artSize - 16 : 220} silhouette={!entry.seen} shiny={showShiny} bob={entry.found} gems={9} aura className={`pop-in${!entry.found && entry.seen ? ' mon-seen' : ''}`} />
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
              {entry.forms && (
                <button className="btn btn-small" onClick={() => setFormIdx((v) => (v === 0 ? 1 : 0))}>
                  {formIdx === 1 ? 'しんかまえを みる' : 'しんかごを みる'}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="zukan-name">{entry.seen ? mon.name : '？？？'}</p>
            <p className="zukan-desc">
              {entry.seen
                ? 'ぼうけんで であった！ モヤを はらすと なかまに なって くれるかも。'
                : entry.key === BOSS_ID
                ? '5のしまの どこかに いる ぬし。ほうせきを ぜんぶ ひからせると…？'
                : entry.rarity === 3
                  ? 'でんせつの かけモン。メダルガチャを つづけると かならず あえる！'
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
