import { TeamPowerPanel } from '../components/ChallengeBadges';
import { EquipmentStars } from '../components/EquipmentReward';
import { SHOP_SLOTS, SLOT_LABELS, shopItem } from '../engine/shop';
import { useEffect, useRef, useState } from 'react';
import { PlusBadge, PowerUpStats } from '../components/PowerUpStats';
import { MonsterFilterBar, MonsterListEmpty } from '../components/MonsterFilterBar';
import { HeaderMedalButton, PartyFusionTabs } from '../components/PartyFusionTabs';
import { Backdrop, Hearts, PowerBadge, RarityStars, RoleChips, RoleIcon, RoleList, SkillBox, TypeBadge, TypeDot } from '../components/ui';
import { isBossId, isLegendId, MONS, PARTNERS, partnerMonId, rarityOf, rolesOf, typeOf, type MonType } from '../data/monsters';
import { homeDanOf, stageOf } from '../data/stages';
import { coverage, matchup, MATCHUP_MARK, strongAgainst, TRIANGLE, weakAgainst } from '../engine/affinity';
import { canBeBase, fusionNeed, evolvableBases, plusOf, pointsOf, powerUpRule } from '../engine/fusion';
import {
  filterAndSortMonsters,
  isFilterActive,
  nextSortMode,
  zukanNoOf,
  type FilterableMonster,
  type RarityFilter,
  type SortMode,
  type TypeFilter,
} from '../engine/monsterFilter';
import { canPlaceMember, hasRoom, isInParty, PARTY_POOL, PARTY_SIZE, teamPower, teamStats } from '../engine/party';
import { learnedPartnerSkills, PARTNER_SKILLS } from '../engine/partnerSkills';
import { defeatedBossIds } from '../store/saveData';
import { unitOf } from '../engine/scale';
import { wallName } from '../engine/wall';
import { fx } from '../fx/particles';
import { KIWAMI_RECIPES } from '../engine/kiwami';
import { MYTH_RECIPES } from '../engine/shinwa';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { nextWallOf, recommendFor, useGame } from '../store/gameStore';
import { partyMine } from '../store/saveData';

/**
 * なかま画面: あいぼう（固定）＋ なかま2体を えらぶ。
 * まよわないように「おすすめ」1タップで つよい子が ならぶ。
 * 「パーティの ちから」4本メーター（⚔ついげき・❤げんき・🛡まもり・✨ひっさつ）で 編成の つよさが 見える。
 * ぬしは たおした あとに なかまに できる。★×ぞくせい フィルターと 並びかえで すぐ さがせる。
 */
const sel0Type = (id: string | null): MonType | null => (id ? typeOf(id) : null);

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
  const { portrait } = useStage();
  // いま いる しまの あいて（やせいモンの 多くと ぬし）の ぞくせい。カードの ◎ / △ は これに たいする あいしょう
  const here = stageOf(save.currentDan);

  const party = save.party;
  // なかまに できる子: やせいモン ＋ たおした あとの ぬし ＋ ★4 でんせつ
  const mine = partyMine(save);
  const [chartOpen, setChartOpen] = useState(false);
  const ownedItems: FilterableMonster[] = PARTY_POOL
    .filter((id) => (mine[id]?.count ?? 0) > 0)
    .map((id) => ({ id, no: zukanNoOf(id), count: mine[id]?.count ?? 1 }));

  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sort, setSort] = useState<SortMode>('rarity');
  const rosterScrollRef = useRef<HTMLDivElement>(null);

  const filteredItems = filterAndSortMonsters(ownedItems, { rarity, type: typeFilter, sort });
  useEffect(() => {
    if (rosterScrollRef.current) rosterScrollRef.current.scrollTop = 0;
  }, [rarity, typeFilter, sort]);

  const [selected, setSelected] = useState<string | null>(pendingJoin ?? party[0] ?? filteredItems[0]?.id ?? null);
  // こうたい相手を えらんでいる子（ガチャの「いっしょに いく！」や がったいの「なかまに いれる」から来た時は 最初から）
  const [swapping, setSwapping] = useState<string | null>(pendingJoin);
  const [swapBase, setSwapBase] = useState<string | null>(pendingSwapBase);

  useEffect(() => () => setPendingJoin(null), [setPendingJoin]);

  const clears = defeatedBossIds(save).length;
  const partnerSkills = learnedPartnerSkills(clears);
  const nextSkill = PARTNER_SKILLS.find((skill) => skill.clears > clears);
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  // ちからの 数字は いま いる しまの たんい（だん × ○）
  const powerWith = (plus: typeof save.plus) => teamPower(teamStats(
    party, save.partnerStage, undefined, undefined, unitOf(save.currentDan), save.shop.equipment, plus));
  const power = powerWith(save.plus);
  const [comparison, setComparison] = useState(() => {
    const last = save.lastFusion;
    const previous = last && (last.plusAfter ?? 0) > (last.plusBefore ?? 0) &&
      save.plus[last.baseId] === last.plusAfter && party.includes(last.baseId)
      ? powerWith({ ...save.plus, [last.baseId]: last.plusBefore ?? 0 })
      : power;
    return { current: power, previous };
  });
  if (comparison.current.total !== power.total || comparison.current.attack !== power.attack ||
    comparison.current.hp !== power.hp || comparison.current.defense !== power.defense) {
    setComparison({ current: power, previous: comparison.current });
  }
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
  const evolvable = new Set(evolvableBases(mine, save.evoPoints, save.plus));
  const swapBaseSlot = swapping && swapBase ? party.indexOf(swapBase) : -1;
  const selCanBase = !!selected && canBeBase(selected);
  const selEvoPt = selCanBase && selected ? pointsOf(save.evoPoints, selected) : 0;
  const selCanEvo = !!selected && evolvable.has(selected);
  const level = selected ? plusOf(save.plus, selected) : 0;
  const max = selected ? powerUpRule(selected).max : 0;
  const need = selected ? fusionNeed(selected, level) : 0;
  const selCanKiwami = KIWAMI_RECIPES.some((r) => r.base === selected);
  const selCanMyth = selCanKiwami || MYTH_RECIPES.some((r) => r.bases.some((id) => id === selected));
  const showEvoBtn = need > 0 || selCanMyth;
  const nextWall = nextWallOf(save);

  const pick = (id: string) => {
    setSelected(id);
    setSwapping(null);
    setSwapBase(null);
  };

  const onJoin = () => {
    if (!selected) return;
    if (hasRoom(party) && canPlaceMember(party, selected)) {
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
    <div className={`screen party-screen${swapping ? ' is-swapping' : ''}`}>
      <Backdrop variant="day" />
      <header className="home-head">
        <PartyFusionTabs active="party" />
        {/* 3すくみ: あいての ぞくせいごとの あいしょう（タップで 図を ひらく） */}
        <button className="affinity-pill" onClick={() => setChartOpen(true)} aria-label="あいしょうの 図を みる">
          <span className="affinity-pill-label">あいて</span>
          {cover.map((c) => (
            <span key={c.enemy} className={`affinity-pill-item affinity-pill-${c.mark}`}>
              <TypeDot type={c.enemy} size={portrait ? 22 : 34} />
              <b>{c.mark === 'even' ? '・' : MATCHUP_MARK[c.mark]}</b>
            </span>
          ))}
          <span className="affinity-pill-help">？</span>
        </button>
        <div className="pf-head-right">
          <HeaderMedalButton />
          <button className="btn btn-small party-home" onClick={() => go('home')}>
            ホーム
          </button>
        </div>
      </header>

      <div className="party-main">
        <div className="party-left">
          <section className="party-team">
            <div className="party-slot party-slot-partner">
              <div className="party-slot-art">
                <Mon id={partnerId} equipment={save.shop.equipment} size={portrait ? 44 : 58} bob />
              </div>
              <div className="party-slot-meta">
                <span className="party-slot-label">あいぼう</span>
                <span className="party-slot-name">{MONS[partnerId].name}</span>
                <ul className="party-partner-skills" aria-label="おぼえた わざ">
                  {partnerSkills.map((skill) => <li key={skill.id}>{skill.name} <b>{skill.cost}</b></li>)}
                </ul>
                {nextSkill && <small className="party-partner-next"><span>あと{nextSkill.clears - clears}しま クリアで</span> <span>{nextSkill.name}を</span> <span>おぼえる！</span></small>}
              </div>
            </div>
            {Array.from({ length: PARTY_SIZE }, (_, slot) => {
              const id = party[slot];
              const blocked = !!swapping && !canPlaceMember(party, swapping, slot);
              const isSwapFocus = swapping && swapBaseSlot === slot;
              const isSwapAlt = swapping && swapBaseSlot >= 0 && swapBaseSlot !== slot;
              return (
                <button
                  key={slot}
                  className={`party-slot${id ? '' : ' party-slot-empty'}${id && selected === id ? ' party-slot-on' : ''}${isSwapFocus ? ' party-slot-swap-focus' : ''}${isSwapAlt ? ' party-slot-swap-alt' : ''}`}
                  onClick={() => onSlot(slot)}
                  disabled={blocked}
                >
                  {id && !swapping && evolvable.has(id) && (
                    <span className="party-slot-evolve" aria-label="しんか できる">
                      ▲
                    </span>
                  )}
                  {id ? (
                    <>
                      <div className="party-slot-art">
                        <Mon id={id} size={portrait ? 52 : 62} shiny={!!save.collection[id]?.shiny} gems={isBossId(id) ? 9 : undefined} aura bob style={{ animationDelay: `${0.2 + slot * 0.2}s` }} />
                      </div>
                      <div className="party-slot-meta">
                        <span className="party-slot-label">なかま {slot + 1}</span>
                        <span className="party-slot-name">{MONS[id].name} <PlusBadge plus={plusOf(save.plus, id)} /></span>
                        {rolesOf(id).length > 2 ? (
                          <span className="skill-chips">
                            <span className="skill-chip skill-chip-all">
                              {rolesOf(id).map((r) => (
                                <RoleIcon key={r.kind} kind={r.kind} size={portrait ? 12 : 14} />
                              ))}
                            </span>
                          </span>
                        ) : (
                          <RoleChips monId={id} roles={rolesOf(id)} size={portrait ? 12 : 14} />
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="party-slot-empty-inner">
                      <span className="party-slot-label">なかま {slot + 1}</span>
                      <span className="party-slot-plus">＋</span>
                    </div>
                  )}
                  {swapping && !blocked && (
                    <span className={`party-slot-swap${isSwapFocus ? ' party-slot-swap-main' : ''}`}>
                      {isSwapFocus ? 'ここを タップ！' : id ? 'こうたい' : 'ここに'}
                    </span>
                  )}
                </button>
              );
            })}
          </section>

          <button type="button" className="party-equipment" onClick={() => go('shop')}>
            <b>あいぼうの そうび ›</b>
            {SHOP_SLOTS.map((slot) => {
              const item = shopItem(save.shop.equipment[slot]);
              return item && (
                <span key={slot} className="equipment-frame" data-rarity={item.rarity} title={item.name}>
                  <span className="party-equipment-slot">{SLOT_LABELS[slot]}</span>
                  <EquipmentStars rarity={item.rarity} />
                </span>
              );
            })}
          </button>

          <div className="party-power" aria-label="パーティの ちから">
            {swapping ? (
              <b className="party-ask">
                {swapBaseSlot >= 0 && party[swapBaseSlot] ? `${MONS[party[swapBaseSlot]].name} と こうたい しよう！` : rarityOf(swapping) === 5 && party.some((id) => rarityOf(id) === 5) ? '★5は 1ぴき。★5の子と こうたい！' : 'だれと こうたい する？'}
              </b>
            ) : (
              <TeamPowerPanel power={power} previous={comparison.previous} />
            )}
          </div>

          <MonsterFilterBar
            rarity={rarity}
            type={typeFilter}
            sort={sort}
            onRarityChange={setRarity}
            onTypeChange={setTypeFilter}
            onSortToggle={() => setSort((s) => nextSortMode(s, ['rarity', 'count']))}
            rarityOptions={['all', 5, 4, 3, 2, 1, 'boss']}
            count={filteredItems.length}
            total={ownedItems.length}
            className="party-filter"
          />

          <div className="roster-scroll party-roster-scroll" data-scroll ref={rosterScrollRef}>
            {filteredItems.length === 0 ? (
              <MonsterListEmpty
                filtered={isFilterActive({ rarity, type: typeFilter })}
                emptyText="まだ なかまが いないよ。ぼうけんや ガチャで みつけよう！"
                onReset={() => {
                  setRarity('all');
                  setTypeFilter('all');
                }}
              />
            ) : (
              <section className="party-roster">
                {filteredItems.map(({ id }) => {
                  const inTeam = isInParty(party, id);
                  const boss = isBossId(id);
                  // この しまの あいてに つよい（◎）／にがて（△）
                  const mark = matchup(typeOf(id), here.type);
                  return (
                    <button
                      key={id}
                      className={`party-card party-card-${boss ? 'boss' : `r${rarityOf(id)}`}${selected === id ? ' party-card-on' : ''}`}
                      onClick={() => pick(id)}
                      aria-label={`${MONS[id].name}${inTeam ? '（なかま）' : ''}`}
                    >
                      <span
                        className={`party-card-type${mark === 'even' ? '' : ` party-card-type-${mark}`}`}
                        aria-label={mark === 'good' ? `${typeOf(id)}（この しまで つよい）` : mark === 'bad' ? `${typeOf(id)}（この しまは にがて）` : typeOf(id)}
                      >
                        <TypeDot type={typeOf(id)} size={portrait ? 20 : 21} />
                        {mark !== 'even' && <b>{MATCHUP_MARK[mark]}</b>}
                      </span>
                      <Mon id={id} size={portrait ? 44 : 46} shiny={!!save.collection[id]?.shiny} gems={boss ? 9 : undefined} />
                      {boss ? <span className="party-card-nushi">ぬし</span> : <RarityStars rarity={rarityOf(id)} size={11} />}
                      <PowerBadge monId={id} roles={rolesOf(id)} size={portrait ? 15 : 16} />
                      <PlusBadge plus={plusOf(save.plus, id)} />
                      {inTeam && <span className="party-card-in">なかま</span>}
                      {evolvable.has(id) && (
                        <span className={`party-card-evolve${inTeam ? ' party-card-evolve-below' : ''}`} aria-label="しんか できる">
                          ▲
                        </span>
                      )}
                    </button>
                  );
                })}
              </section>
            )}
          </div>
        </div>

        <aside className={`party-detail${selCanBase ? ' party-detail-has-evo' : ''}`}>
          {sel && selected ? (
            <>
              <div className="party-detail-art">
                <Mon key={selected} id={selected} size={portrait ? 74 : selCanBase ? 104 : 124} shiny={!!save.collection[selected]?.shiny} gems={isBossId(selected) ? 9 : undefined} aura bob className="pop-in" />
              </div>
              <div className="party-detail-info">
                <div className="party-detail-head">
                  <p className="party-detail-name">
                    {sel.name} <PlusBadge plus={level} /> <TypeBadge type={sel.type} />
                  </p>
                  <p className="party-detail-rank">
                    {isBossId(selected) ? <span className="party-detail-nushi">{stageOf(homeDanOf(selected) ?? save.currentDan).name}の ぬし</span> : <RarityStars rarity={rarityOf(selected)} size={portrait ? (isLegendId(selected) ? 14 : 16) : isLegendId(selected) ? 21 : 24} label={!portrait} />}
                  </p>
                </div>
                <p className="party-detail-affinity">
                  {selStrong && selWeak ? (
                    <>
                      <span className="affinity-good">
                        ◎ <TypeDot type={selStrong} size={portrait ? 17 : 20} /> {selStrong}に つよい
                      </span>
                      <span className="affinity-bad">
                        △ <TypeDot type={selWeak} size={portrait ? 17 : 20} /> {selWeak}に にがて
                      </span>
                    </>
                  ) : (
                    <span className="affinity-even">どの あいてにも ふつう</span>
                  )}
                </p>
                <div className="party-detail-stats">
                  {level > 0 ? (
                    <PowerUpStats id={selected} plus={level} unit={unitOf(save.currentDan)} />
                  ) : portrait || rolesOf(selected).length > 2 ? (
                    <RoleChips monId={selected} roles={rolesOf(selected)} size={portrait ? 14 : 20} />
                  ) : (
                    <RoleList monId={selected} roles={rolesOf(selected)} size={22} />
                  )}
                  <SkillBox monId={selected} compact={portrait} />
                  <p className="party-detail-kizuna">
                    キズナ <Hearts count={save.collection[selected]?.kizuna ?? 0} size={portrait ? 14 : 19} />
                  </p>
                </div>
              </div>
              {selCanBase && (
                <div className={`party-detail-evo${selCanEvo ? ' party-detail-evo-ready' : ''}`}>
                  <div className="party-detail-evo-head">
                    <span>{level === max ? 'MAX' : '+' + level + ' / +' + max}</span>
                    <span>{selCanEvo ? '▲ しんか できる！' : need > 0 ? (level === max ? 'しんか ' : '') + selEvoPt + '/' + need + 'pt' : 'きょうか かんりょう'}</span>
                  </div>
                  <div className="party-detail-evo-bar" aria-label={need > 0 ? 'ポイント ' + selEvoPt + ' / ' + need : 'きょうか かんりょう'}>
                    <span className="party-detail-evo-fill" style={{ width: `${need ? Math.min(100, (selEvoPt / need) * 100) : 100}%` }} />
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
                      setFusionBase(selected, !need && selCanMyth);
                      go('fusion');
                    }}
                  >
                    {selCanEvo ? 'しんか させる ▶' : need ? 'がったい ▶' : selCanKiwami ? 'きわみへ ▶' : 'しんわへ ▶'}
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
      </div>

      <footer className="party-buttons">
        {ownedItems.length > 0 ? (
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
                  <span className="gacha-nb">いまの しま（{here.name}）の</span> <span className="gacha-nb">あいてに つよい子</span>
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
