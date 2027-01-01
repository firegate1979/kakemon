import { useLayoutEffect, useRef, useState } from 'react';
import { TeamPowerPanel } from '../components/ChallengeBadges';
import { MonsterFilterBar, MonsterListEmpty } from '../components/MonsterFilterBar';
import { PartyEquipment, PartyEquipmentButton } from '../components/PartyEquipment';
import { PartyFusionTabs } from '../components/PartyFusionTabs';
import { PartyMonsterStatus } from '../components/PartyMonsterStatus';
import { PlusBadge } from '../components/PowerUpStats';
import { Backdrop, MedalCounter, RarityStars, TypeBadge, TypeDot } from '../components/ui';
import { isBossId, MONS, PARTNERS, partnerMonId, rarityOf, typeOf } from '../data/monsters';
import { stageOf } from '../data/stages';
import { coverage, matchup, MATCHUP_MARK } from '../engine/affinity';
import { evolvableBases, fusionNeed, plusOf } from '../engine/fusion';
import { KIWAMI_RECIPES } from '../engine/kiwami';
import { filterAndSortMonsters, isFilterActive, nextSortMode, zukanNoOf, type RarityFilter, type SortMode, type TypeFilter } from '../engine/monsterFilter';
import { canPlaceMember, hasRoom, PARTY_POOL, PARTY_SIZE, teamPower, teamStats } from '../engine/party';
import { learnedPartnerSkills, PARTNER_SKILLS } from '../engine/partnerSkills';
import { unitOf } from '../engine/scale';
import { MYTH_RECIPES } from '../engine/shinwa';
import { wallName } from '../engine/wall';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { nextWallOf, recommendFor, useGame } from '../store/gameStore';
import { defeatedBossIds, partyMine } from '../store/saveData';
import './PartyScreen.css';

type SubView = 'roster' | 'status' | 'gear';

export function PartyScreen() {
  const { portrait } = useStage();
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
  const [subView, setSubView] = useState<SubView>('roster');
  const [selected, setSelected] = useState<string | null>(pendingJoin);
  const [statusId, setStatusId] = useState<string | null>(null);
  const [swapping, setSwapping] = useState<string | null>(pendingJoin);
  const [swapBase, setSwapBase] = useState<string | null>(pendingSwapBase);
  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sort, setSort] = useState<SortMode>('rarity');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const rosterRef = useRef<HTMLDivElement>(null);
  const subScrollRef = useRef<HTMLDivElement>(null);
  const rosterPosition = useRef(0);

  useLayoutEffect(() => () => setPendingJoin(null), [setPendingJoin]);
  useLayoutEffect(() => {
    if (subView === 'roster' && rosterRef.current) rosterRef.current.scrollTop = rosterPosition.current;
  }, [subView, rarity, sort, typeFilter]);
  useLayoutEffect(() => {
    if (subView === 'status' && subScrollRef.current) subScrollRef.current.scrollTop = 0;
  }, [statusId, subView]);

  const { party } = save;
  const here = stageOf(save.currentDan);
  const mine = partyMine(save);
  const owned = PARTY_POOL.filter((id) => (mine[id]?.count ?? 0) > 0)
    .map((id) => ({ id, no: zukanNoOf(id), count: mine[id]?.count ?? 1 }));
  const filters = { rarity, type: typeFilter, sort };
  const filtered = filterAndSortMonsters(owned, filters);
  const evolvable = new Set(evolvableBases(mine, save.evoPoints, save.plus, save.directEvoPoints));
  const partner = save.partner ?? 'fire';
  const partnerId = partnerMonId(partner, save.partnerStage);
  const clears = defeatedBossIds(save).length;
  const partnerSkills = learnedPartnerSkills(clears);
  const nextSkill = PARTNER_SKILLS.find((skill) => skill.clears > clears);
  const recommended = recommendFor(save);
  const isRecommended = recommended.length === party.length && recommended.every((id) => party.includes(id));
  const nextWall = nextWallOf(save);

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

  const activeId = subView === 'status' ? statusId : selected;
  const active = activeId ? MONS[activeId] : undefined;
  const activeInTeam = !!activeId && party.includes(activeId);
  const swapBaseSlot = swapping && swapBase ? party.indexOf(swapBase) : -1;
  const swapMessage = swapping && (swapBaseSlot >= 0 ? `${MONS[party[swapBaseSlot]].name} と こうたい しよう！`
    : rarityOf(swapping) === 5 && party.some((id) => rarityOf(id) === 5) ? '★5は 1ぴき。★5の子と こうたい！'
    : 'どっちと こうたい する？');
  const canJoinImmediately = !!activeId && hasRoom(party) && canPlaceMember(party, activeId);

  function cancelSwap() {
    setSwapping(null);
    setSwapBase(null);
  }

  function navigate(view: SubView) {
    if (subView === 'roster') rosterPosition.current = rosterRef.current?.scrollTop ?? 0;
    cancelSwap();
    setSubView(view);
  }

  function pick(id: string | null) {
    setSelected(id === selected ? null : id);
    cancelSwap();
  }

  function celebrate() {
    fx()?.stars(portrait ? 270 : 330, portrait ? 190 : 210, 12, 0.8);
  }

  function changeMembership() {
    if (!activeId) return;
    if (swapping) {
      cancelSwap();
    } else if (activeInTeam) {
      leaveParty(activeId);
    } else if (canJoinImmediately) {
      joinParty(activeId);
      celebrate();
    } else {
      setSwapping(activeId);
    }
  }

  function onSlot(slot: number) {
    if (swapping) {
      swapParty(slot, swapping);
      cancelSwap();
      celebrate();
    } else if (party[slot]) {
      pick(party[slot]);
    }
  }

  function pageStatus(direction: number) {
    if (!filtered.length) return;
    const index = filtered.findIndex(({ id }) => id === statusId);
    const next = index < 0 ? (direction > 0 ? 0 : filtered.length - 1) : (index + direction + filtered.length) % filtered.length;
    setStatusId(filtered[next].id);
    cancelSwap();
  }

  function fusionAction(id: string) {
    const need = fusionNeed(id, plusOf(save.plus, id));
    const kiwami = KIWAMI_RECIPES.some((recipe) => recipe.base === id);
    const myth = kiwami || MYTH_RECIPES.some((recipe) => recipe.bases.some((base) => base === id));
    return {
      myth: !need && myth,
      label: evolvable.has(id) ? '▲ しんか させる ▶' : need ? 'がったいへ ▶' : kiwami ? 'きわみへ ▶' : myth ? 'しんわへ ▶' : 'がったいへ ▶',
      base: need || myth ? id : null,
    };
  }

  const team = (preview: boolean) => (
    <section className={`party-lineup${preview ? ' party-lineup-preview' : ''}`} aria-label="チーム">
      <div className="party-member party-member-partner">
        <span className="party-member-role">あいぼう</span>
        {!preview && <PartyEquipmentButton onClick={() => navigate('gear')} />}
        <Mon id={partnerId} equipment={save.shop.equipment} size={preview ? 130 : 72} />
        <b className="party-full-name">{MONS[partnerId].name}</b>
      </div>
      {Array.from({ length: PARTY_SIZE }, (_, slot) => {
        const id = party[slot];
        const content = <>
          <span className="party-member-role">なかま {slot + 1}</span>
          {id ? (
            <>
              <Mon id={id} size={preview ? 82 : 72} shiny={!!save.collection[id]?.shiny} gems={isBossId(id) ? 9 : undefined} />
              <b className="party-full-name">{MONS[id].name} <PlusBadge plus={plusOf(save.plus, id)} /></b>
            </>
          ) : <span className="party-member-empty">あき</span>}
        </>;
        const eligible = !!swapping && canPlaceMember(party, swapping, slot);
        return preview ? <div key={slot} className="party-member">{content}</div> : (
          <button key={slot} type="button"
            className={`party-member${eligible ? ' party-swap-ready' : ''}${eligible && swapBaseSlot === slot ? ' party-swap-focus' : ''}`}
            aria-pressed={!!id && selected === id} disabled={swapping ? !eligible : !id} onClick={() => onSlot(slot)}>
            {content}
          </button>
        );
      })}
    </section>
  );

  const membershipLabel = swapping ? 'こうたいを やめる' : activeInTeam ? 'おやすみ する'
    : subView === 'status' && !canJoinImmediately ? 'こうたいする' : '🌟 いっしょに いく！';
  const membershipButton = <button type="button" className="party-control party-control-primary" onClick={changeMembership}>{membershipLabel}</button>;
  const powerDelta = power.total - comparison.previous.total;
  const fusion = statusId ? fusionAction(statusId) : null;

  return (
    <div className="screen party-screen party-clean">
      <Backdrop variant="day" />
      <div className="party-layout">
        {subView === 'roster' ? (
          <>
            <header className="party-header">
              <PartyFusionTabs active="party" />
              <div className="party-header-controls">
                <button type="button" className="party-control party-medals" aria-label={`メダル ${save.medals}まい・ガチャへ`} onClick={() => go('gacha')}>
                  <MedalCounter value={save.medals} />
                </button>
                <button type="button" className="party-control" onClick={() => go('home')}>ホーム</button>
              </div>
            </header>
            <div className="party-overview">
              {team(false)}
              <div className="party-summary">
                <div aria-live="polite">⭐ チームパワー <b>{power.total}</b> {powerDelta > 0 && <strong className="party-power-gain">▲+{powerDelta}</strong>}</div>
                <button type="button" className="party-control" onClick={() => navigate('gear')}>⚔ そうび・つよさ ▶</button>
              </div>
            </div>
            {swapMessage && <p className="party-swap-prompt" role="status">{swapMessage}</p>}
            <MonsterFilterBar rarity={rarity} type={typeFilter} sort={sort} rarityOptions={['all', 5, 4, 3, 2, 1, 'boss']}
              onRarityChange={(value) => { rosterPosition.current = 0; setRarity(value); }}
              onTypeChange={(value) => { rosterPosition.current = 0; setTypeFilter(value); }}
              onSortToggle={() => { rosterPosition.current = 0; setSort((value) => nextSortMode(value, ['rarity', 'count'])); }}
              compact={{ open: drawerOpen, onToggle: () => setDrawerOpen(!drawerOpen) }}
              count={filtered.length} total={owned.length} />
            <div className="roster-scroll party-roster-scroll" data-scroll ref={rosterRef}>
              {filtered.length ? (
                <section className="party-monster-grid" aria-label="なかまの いちらん">
                  {filtered.map(({ id }) => {
                    const type = typeOf(id);
                    const mark = matchup(type, here.type);
                    const inTeam = party.includes(id);
                    return (
                      <button key={id} type="button" className="party-monster-card" data-rarity={rarityOf(id)} data-monster-id={id}
                        aria-label={`${MONS[id].name}${inTeam ? '（なかま）' : ''}`} aria-pressed={selected === id} onClick={() => pick(id)}>
                        <span className="party-card-markers">
                          <span className="party-card-affinity" aria-label={mark === 'good' ? `${type}（この しまで つよい）` : type}>
                            <TypeDot type={type} size={22} />{mark === 'good' && <b>◎</b>}
                          </span>
                          <span className="party-inline">
                            {inTeam && <span className="party-tag">なかま</span>}
                            {evolvable.has(id) && <span className="party-evolve-marker" aria-label="しんか できる">▲</span>}
                          </span>
                        </span>
                        <Mon id={id} size={78} shiny={!!save.collection[id]?.shiny} gems={isBossId(id) ? 9 : undefined} />
                        <span className="party-card-name party-full-name">{MONS[id].name}</span>
                        <RarityStars rarity={rarityOf(id)} size={15} />
                      </button>
                    );
                  })}
                </section>
              ) : (
                <MonsterListEmpty filtered={isFilterActive(filters)} emptyText="まだ なかまが いないよ。ぼうけんや ガチャで みつけよう！"
                  onReset={() => { rosterPosition.current = 0; setRarity('all'); setTypeFilter('all'); }} />
              )}
            </div>
            {active && activeId ? (
              <footer className="party-selection-bar">
                <div className="party-selection-identity">
                  <Mon id={activeId} size={48} shiny={!!save.collection[activeId]?.shiny} />
                  <div>
                    <b className="party-selection-name party-full-name">{active.name} <PlusBadge plus={plusOf(save.plus, activeId)} /></b>
                    <div className="party-inline"><TypeBadge type={active.type} /><RarityStars rarity={rarityOf(activeId)} size={15} /></div>
                  </div>
                  <button type="button" className="party-control party-close-selection" aria-label="えらんだ なかまを とじる" onClick={() => pick(null)}>×</button>
                </div>
                <div className="party-footer-actions">
                  {membershipButton}
                  <button type="button" className="party-control" onClick={() => { setStatusId(activeId); navigate('status'); }}>🔍 つよさを みる ▶</button>
                </div>
              </footer>
            ) : (
              <footer className="party-footer-actions">
                {owned.length ? (
                  <button type="button" className="party-control" onClick={() => { autoParty(); cancelSwap(); }} disabled={isRecommended}>
                    ✨ おすすめ <small>{isRecommended ? 'いまが おすすめ！' : nextWall !== null ? `${wallName(nextWall)}に 合わせる` : 'つよい子を 自動でえらぶ'}</small>
                  </button>
                ) : <button type="button" className="party-control" onClick={() => go('gacha')}>ガチャへ</button>}
                <button type="button" className="party-control party-control-primary" onClick={() => go('quest')}>ぼうけんへ！</button>
              </footer>
            )}
          </>
        ) : (
          <>
            <header className="party-header">
              <button type="button" className="party-control" onClick={() => navigate('roster')}>‹ なかまに もどる</button>
              {subView === 'gear' ? (
                <button type="button" className="party-control" onClick={() => go('shop')}>🏪 おみせへ いく</button>
              ) : (
                <div className="party-header-controls">
                  <button type="button" className="party-control" disabled={!filtered.length || (filtered.length === 1 && filtered[0].id === statusId)} onClick={() => pageStatus(-1)}>◀ まえ</button>
                  <button type="button" className="party-control" disabled={!filtered.length || (filtered.length === 1 && filtered[0].id === statusId)} onClick={() => pageStatus(1)}>つぎ ▶</button>
                </div>
              )}
            </header>
            {subView === 'gear' ? (
              <div className="roster-scroll party-sub-scroll" data-scroll role="region" aria-label="そうびと チームの つよさ">
                <div className="party-sub-grid">
                  <div className="party-sub-column">
                    <section className="party-surface party-team-stats">
                      <h2>チーム全体の ちから</h2>
                      {team(true)}
                      <TeamPowerPanel power={power} previous={comparison.previous} />
                      <details className="party-affinity-guide">
                        <summary>
                          あいてとの あいしょう {coverage(PARTNERS[partner].type, party.map(typeOf)).map(({ enemy, mark }) => (
                            <span key={enemy} className="party-card-affinity" aria-label={enemy}><TypeDot type={enemy} size={20} />{mark === 'even' ? '・' : MATCHUP_MARK[mark]}</span>
                          ))}
                        </summary>
                        <p>ほのおは くさに、くさは みずに、みずは ほのおに つよいよ。</p>
                        <p>◎ ついげきが 2ばい。てきの こうげきも ガード！</p>
                        <p>△ ついげきが ちいさくなるよ。ひかり・やみは どの あいてにも ふつう。</p>
                      </details>
                    </section>
                    <section className="party-surface">
                      <h2>あいぼうの おぼえた わざ</h2>
                      <ul className="party-skill-list" aria-label="おぼえた わざ">
                        {partnerSkills.map((skill) => <li key={skill.id}>{skill.name} <b>ゲージ {skill.cost}</b></li>)}
                      </ul>
                      {nextSkill && <p>あと{nextSkill.clears - clears}しま クリアで「{nextSkill.name}」を おぼえる！</p>}
                    </section>
                  </div>
                  <PartyEquipment />
                </div>
              </div>
            ) : statusId && fusion && (
              <>
                <div className="roster-scroll party-sub-scroll" data-scroll ref={subScrollRef} role="region" aria-label="なかまの つよさ">
                  <div className="party-sub-grid">
                    <PartyMonsterStatus id={statusId} inTeam={activeInTeam} canEvolve={evolvable.has(statusId)} />
                  </div>
                </div>
                {swapMessage && (
                  <div className="party-swap-choices">
                    <p className="party-swap-prompt" role="status">{swapMessage}</p>
                    <div className="party-footer-actions">
                      {party.map((id, slot) => (
                        <button key={id} type="button" className="party-control party-swap-ready"
                          disabled={!canPlaceMember(party, statusId, slot)} onClick={() => onSlot(slot)}>{MONS[id].name} と こうたい</button>
                      ))}
                    </div>
                  </div>
                )}
                <footer className="party-footer-actions">
                  {membershipButton}
                  <button type="button" className="party-control" onClick={() => {
                    setFusionBase(fusion.base, fusion.myth);
                    go('fusion');
                  }}>{fusion.label}</button>
                </footer>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
