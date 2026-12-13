import { monsterPower } from '../engine/scale';
import { useEffect, useRef, useState } from 'react';
import { PlusBadge, PowerUpStats } from '../components/PowerUpStats';
import { MonsterFilterBar, MonsterListEmpty } from '../components/MonsterFilterBar';
import { Backdrop, Hearts, RarityStars, RoleChips, RoleList, SkillBox, TypeBadge } from '../components/ui';
import { isBossId, LEGEND_IDS, MYTH_IDS, MONS, PARTNERS, rarityOf, RARITY_LABEL, rolesOf, ZUKAN_TOTAL, type PartnerStage, type Rarity } from '../data/monsters';
import { STAGE_ORDER, stageOf } from '../data/stages';
import { isSeen } from '../engine/drops';
import { kiwamiRecipe } from '../engine/kiwami';
import {
  filterAndSortMonsters,
  nextSortMode,
  zukanNoOf,
  type FilterableMonster,
  type RarityFilter,
  type SortMode,
  type TypeFilter,
} from '../engine/monsterFilter';
import { ANNIVERSARY_COUNT, MYTH_HINT, ZUKAN_COMPLETE_MEDALS, zukanFound } from '../engine/shinwa';
import { unitOf } from '../engine/scale';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { defeatedBossIds } from '../store/saveData';

interface Entry extends FilterableMonster {
  key: string;
  id: string;
  /** いま見せる すがた */
  monId: string;
  /** ずかんの ばんごう（あいぼうは 1。しまの 子の あとに でんせつが つづく） */
  no: number;
  label: string;
  found: boolean;
  /** ぼうけんで であった（まだ なかまでは ない）: うすい すがたと なまえが 見える */
  seen: boolean;
  /** いま いる数（やせい・でんせつは 所持数、あいぼう・ぬしは 1/0） */
  count: number;
  hasShiny: boolean;
  kizuna: number | null;
  /** レア度（やせい・でんせつ） */
  rarity?: Rarity;
  /** ぬしの しま（だん） */
  bossOf?: number;
  /** ★4 でんせつ（がったいで しか 会えない） */
  legend?: boolean;
  /** あいぼう（しんかまえ・しんかご） */
  partner?: boolean;
}

/**
 * ずかん: しまタブなしで 全かけモンを 一覧＋縦スクロール。
 * あいぼう / ★4 / ★3 / ★2 / ★1 / ぬし × ぞくせい フィルター＋No./★/かず ソートで 100体規模でも すぐ さがせる。
 */
export function ZukanScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const claimAnniversary = useGame((s) => s.claimZukanAnniversary);
  const claimComplete = useGame((s) => s.claimZukanComplete);
  const [anniversaryOpen, setAnniversaryOpen] = useState(false);
  const [completionOpen, setCompletionOpen] = useState<boolean | null>(null);
  const line = PARTNERS[save.partner ?? 'fire'];
  const [partnerForm, setPartnerForm] = useState<PartnerStage>(save.partnerStage);
  const { portrait } = useStage();

  const beaten = defeatedBossIds(save);

  const wildEntry = (id: string): Entry => {
    const c = save.collection[id];
    const rarity = rarityOf(id);
    return {
      key: id,
      id,
      monId: id,
      no: zukanNoOf(id),
      label: `★${rarity} ${kiwamiRecipe(id) ? 'きわみ' : RARITY_LABEL[rarity]}`,
      found: (c?.count ?? 0) > 0,
      seen: isSeen(save.collection, id),
      count: c?.count ?? 0,
      hasShiny: !!c?.shiny,
      kizuna: c?.kizuna ?? 0,
      rarity,
    };
  };

  const allEntries: Entry[] = [
    {
      key: line.forms[0],
      id: line.forms[0],
      monId: line.forms[partnerForm - 1],
      no: 1,
      label: 'あいぼう',
      found: true,
      seen: true,
      count: 1,
      hasShiny: false,
      kizuna: null,
      partner: true,
    },
    ...STAGE_ORDER.flatMap((d) => {
      const s = stageOf(d);
      if (!s.playable) return [];
      const list: Entry[] = s.wildIds.map((id) => wildEntry(id));
      if (s.bossId) {
        const found = beaten.includes(s.bossId);
        list.push({
          key: s.bossId,
          id: s.bossId,
          monId: s.bossId,
          no: zukanNoOf(s.bossId),
          label: `${s.name}の ぬし`,
          found,
          seen: found,
          count: found ? 1 : 0,
          hasShiny: false,
          kizuna: null,
          bossOf: d,
        });
      }
      return list;
    }),
    ...LEGEND_IDS.map((id) => ({ ...wildEntry(id), legend: true })),
    ...MYTH_IDS.map(wildEntry),
  ];

  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sort, setSort] = useState<SortMode>('no');
  const gridScrollRef = useRef<HTMLDivElement>(null);

  const filteredEntries = filterAndSortMonsters(allEntries, { rarity, type: typeFilter, sort });
  useEffect(() => {
    if (gridScrollRef.current) gridScrollRef.current.scrollTop = 0;
  }, [rarity, typeFilter, sort]);

  const [selected, setSelected] = useState<string | null>(null);
  const [shiny, setShiny] = useState(false);

  const entry = allEntries.find((e) => e.key === selected) ?? filteredEntries[0] ?? allEntries[0];
  const mon = MONS[entry.monId];
  const level = save.plus[entry.monId] ?? 0;
  const showShiny = shiny && entry.hasShiny;
  // みつけた数: あいぼう 1 ＋ やせい ＋ たおした ぬし ＋ でんせつ
  const foundCount = zukanFound(save.collection, beaten.length);
  const complete = foundCount === ZUKAN_TOTAL;
  const showCompletion = completionOpen ?? (complete && !save.zukanComplete);

  const select = (key: string) => {
    setSelected(key);
    setShiny(false);
  };

  return (
    <div className="screen zukan-screen">
      <Backdrop variant="night" />
      <header className="home-head">
        <h1 className="home-title outlined">かけモン ずかん</h1>
        <span className="zukan-count">
          みつけた <b>{foundCount}</b> / {ZUKAN_TOTAL}
          {foundCount >= ANNIVERSARY_COUNT && !save.zukanAnniversary && (
            <button className="btn btn-small zukan-anniversary" onClick={() => setAnniversaryOpen(true)}>100たい きねん！</button>
          )}
          {(complete || save.zukanComplete) && (
            <button className="btn btn-small zukan-complete-badge" onClick={() => setCompletionOpen(true)}>
              {save.zukanComplete ? '🏅 ずかんマスター' : '200たい きねん！'}
            </button>
          )}
        </span>
      </header>

      <div className="zukan-main">
        <MonsterFilterBar
          rarity={rarity}
          type={typeFilter}
          sort={sort}
          onRarityChange={setRarity}
          onTypeChange={setTypeFilter}
          onSortToggle={() => setSort((s) => nextSortMode(s, ['no', 'rarity', 'count']))}
          rarityOptions={['all', 5, 4, 3, 2, 1, 'boss', 'partner']}
          count={filteredEntries.length}
          total={allEntries.length}
          className="zukan-filter"
        />

        <div className="roster-scroll zukan-grid-scroll" data-scroll ref={gridScrollRef}>
          {filteredEntries.length === 0 ? (
            <MonsterListEmpty
              filtered={true}
              onReset={() => {
                setRarity('all');
                setTypeFilter('all');
              }}
            />
          ) : (
            <div className="zukan-grid">
              {filteredEntries.map((e) => (
                <button
                  key={e.key}
                  className={`zukan-cell${entry.key === e.key ? ' zukan-cell-on' : ''}${e.found ? '' : ' zukan-cell-unknown'}${!e.found && e.seen ? ' zukan-cell-seen' : ''}${e.rarity ? ` zukan-cell-r${e.rarity}` : ''}${e.bossOf !== undefined ? ' zukan-cell-boss' : ''}`}
                  onClick={() => select(e.key)}
                >
                  <span className="zukan-no">{`No.${e.no}`}</span>
                  <Mon id={e.monId} size={portrait ? 44 : 64} silhouette={!e.seen} gems={9} className={!e.found && e.seen ? 'mon-seen' : undefined} />
                  <span className="zukan-cell-name">{e.seen ? MONS[e.monId].name : '？？？'}</span>
                  {e.found && <PlusBadge plus={save.plus[e.monId] ?? 0} />}
                  {e.count > 1 && <span className="zukan-cell-count">×{e.count}</span>}
                  {e.rarity && (
                    <span className="zukan-cell-stars">
                      <RarityStars rarity={e.rarity} size={portrait ? (e.rarity >= 4 ? 8 : 10) : e.rarity >= 4 ? 12 : 14} />
                    </span>
                  )}
                  {e.bossOf !== undefined && <span className="zukan-cell-nushi">ぬし</span>}
                  {e.hasShiny && <span className="zukan-kira">キラ</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className={entry.rarity === 5 ? 'zukan-detail zukan-detail-myth' : 'zukan-detail'}>
          <span className={`zukan-label${entry.rarity ? ` zukan-label-r${entry.rarity}` : ''}`}>
            {entry.rarity ? <RarityStars rarity={entry.rarity} size={18} label /> : entry.label}
          </span>
          <div className="zukan-art">
            <Mon
              key={`${entry.monId}-${showShiny}`}
              id={entry.monId}
              size={portrait ? 104 : 182}
              equipment={entry.partner ? save.shop.equipment : undefined}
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
                {mon.name} <PlusBadge plus={level} /> <TypeBadge type={mon.type} />
              </p>
              <p className="zukan-desc">{mon.desc}</p>
              {rolesOf(entry.monId).length > 0 && (
                <div className="zukan-skill">
                  {/* ぬしは ロールが 4つ: ふだで ならべる */}
                  {level > 0 ? (
                    <PowerUpStats id={entry.monId} plus={level} unit={unitOf(save.currentDan)} />
                  ) : portrait || rolesOf(entry.monId).length > 2 ? (
                    <RoleChips monId={entry.monId} roles={rolesOf(entry.monId)} size={22} />
                  ) : (
                    <RoleList monId={entry.monId} roles={rolesOf(entry.monId)} size={24} />
                  )}
                    {monsterPower(entry.monId) > 1 && <small className="power-increase">⚔ しまの パワー ▲UP! (+{Math.round((monsterPower(entry.monId) - 1) * 100)}%)</small>}
                  <SkillBox monId={entry.monId} compact={portrait} />
                </div>
              )}
              {entry.kizuna !== null && (
                <p className="zukan-kizuna">
                  キズナ <Hearts count={entry.kizuna} size={portrait ? 20 : 22} />
                  <span className="zukan-have">いま {entry.count}ひき</span>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="zukan-name">
                {entry.seen ? mon.name : '？？？'}
                {(entry.legend || entry.rarity === 5) && (
                  <>
                    {' '}
                    <TypeBadge type={mon.type} />
                  </>
                )}
              </p>
              <p className="zukan-desc">
                {entry.rarity === 5 ? MYTH_HINT[entry.monId] : entry.legend
                  ? `${mon.type}の でんせつの かけモン。${mon.type}の ★3 スーパーレアを ベースに「がったい」で +5(MAX) まで きたえて しんかさせると…？`
                  : entry.seen
                    ? 'ぼうけんで であった！ モヤを はらすと なかまに なって くれるかも。'
                    : entry.partner
                      ? 'あいぼうが しんかした すがた。ぬしを たおすと…？'
                      : isBossId(entry.monId)
                        ? `${stageOf(entry.bossOf ?? save.currentDan).name}の おくに いる ぬし。ぼうけんマップを すすむと…？`
                        : entry.rarity === 3
                          ? 'まぼろしの かけモン。メダルガチャを つづけると かならず あえる！'
                          : entry.rarity === 2
                            ? 'めずらしい かけモン。ぼうけんや ガチャで あえるかも！'
                            : 'まだ であっていない。ぼうけんや ガチャで あえるかも！'}
              </p>
            </>
          )}
          {(entry.found || entry.rarity === 5) && <div className="zukan-toggles">
            {entry.partner && save.partnerStage > 1 && (
              <button className="btn btn-small" onClick={() => setPartnerForm((form) => form === save.partnerStage ? 1 : form === 1 ? 2 : 3)}>
                すがた {partnerForm}/{save.partnerStage} を きりかえ
              </button>
            )}
            {entry.hasShiny && (
              <button className={`btn btn-small${showShiny ? ' btn-on' : ''}`} onClick={() => setShiny((v) => !v)}>
                {showShiny ? 'いつもの いろ' : 'いろちがいを みる'}
              </button>
            )}
            {entry.rarity === 5 && <button className="btn btn-small zukan-altar" onClick={() => {
              setFusionBase(entry.monId, true);
              go('fusion');
            }}>★5の さいだんへ</button>}
          </div>}
        </aside>

        <button className="btn btn-big zukan-back" onClick={() => go('home')}>
          ホームへ
        </button>
      </div>
      {showCompletion && (
        <div className="shinwa-dialog-back">
          <section className={`shinwa-dialog zukan-complete-dialog${save.reducedFx ? " reduced-fx" : ""}`} role="dialog" aria-modal="true" aria-labelledby="zukan-complete-title">
            <div className="zukan-anniversary-number" aria-hidden="true">200</div>
            <h2 id="zukan-complete-title">ずかん 200たい コンプリート！</h2>
            <p>🏅 しょうごう「ずかんマスター」</p>
            {!save.zukanComplete && <p>メダル ×{ZUKAN_COMPLETE_MEDALS}</p>}
            <button className="btn btn-primary" autoFocus onClick={() => {
              if (!save.zukanComplete && claimComplete()) setCompletionOpen(true);
              else setCompletionOpen(false);
            }}>{save.zukanComplete ? 'やったね！' : 'ごほうびを もらう'}</button>
          </section>
        </div>
      )}
      {anniversaryOpen && (
        <div className="shinwa-dialog-back">
          <section className="shinwa-dialog" role="dialog" aria-modal="true" aria-label="ずかん 100たい きねん">
            <div className="zukan-anniversary-number" aria-hidden="true">100</div>
            <h2>ずかん 100たい きねん！</h2>
            <p>しんわの かけら ×2</p>
            <p>いろちがい かくてい チケット ×1</p>
            {save.zukanAnniversary ? (
              <button className="btn btn-primary" onClick={() => setAnniversaryOpen(false)}>やったね！</button>
            ) : (
              <button className="btn btn-primary" autoFocus onClick={claimAnniversary}>ごほうびを もらう</button>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
