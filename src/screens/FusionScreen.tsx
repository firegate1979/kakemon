import { sfx as sound } from '../audio/sfx';
import { HapticButton, supportsNativeHapticSwitch } from '../components/HapticButton';
import { useSceneBgm } from '../audio/useBgm';
import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { PlusBadge, PowerUpStats } from '../components/PowerUpStats';
import { MonsterFilterBar, MonsterListEmpty } from '../components/MonsterFilterBar';
import { HeaderMedalButton, PartyFusionTabs } from '../components/PartyFusionTabs';
import { Backdrop, RarityStars, TypeBadge } from '../components/ui';
import { evolvesTo, isBossId, MONS, rarityOf, WILD_IDS } from '../data/monsters';
import { isSeen } from '../engine/drops';
import {
  bestMaterials,
  canBeBase,
  evolvableBases,
  fusionNeed,
  plusOf,
  powerUpRule,
  fusionError,
  initialFusionBase,
  isSameType,
  materialPoints,
  MAX_MATERIALS,
  pointsOf,
  previewFusion,
  sameTypeBonus,
  SAME_TYPE_BONUS,
  spareCount,
  type FusionPreview,
  type FusionRecord,
} from '../engine/fusion';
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
import { ShinwaFusion } from './ShinwaFusion';
import { hasRoom, isInParty, PARTY_POOL } from '../engine/party';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { partyMine } from '../store/saveData';
import { unitOf } from '../engine/scale';

/** ながおしの 長さ（まちがって おしても がったい しない）。 */
export const HOLD_MS = 1000;
/** がったいの えんしゅつ（タップで スキップ）。 */
const ANIM_SECONDS = 3;

interface Played {
  record: FusionRecord;
  preview: FusionPreview;
}

/**
 * がったい画面: ベース（しんか させたい子）＋ そざい（あまりの子 1〜2ひき）。
 * - そざいに できるのは「あまり」だけ。どの子も さいごの 1ぴきは ぜったいに へらない。
 * - ポイントが たまると +1。MAX の あとは しんかの ゲージに なる。
 * - 「ながおし 1びょう」で がったい。えんしゅつは 無音・タップで スキップ。
 */
export function FusionScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const fuseMons = useGame((s) => s.fuseMons);
  const fusionBase = useGame((s) => s.fusionBase);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const { portrait } = useStage();
  const reduced = save.reducedFx;
  const fusionAltar = useGame((s) => s.fusionAltar);
  const [showShinwa, setShowShinwa] = useState(fusionAltar);
  const { evoPoints, plus } = save;
  const collection = partyMine(save);
  const unit = unitOf(save.currentDan);

  const evolvable = evolvableBases(collection, evoPoints, plus);
  const evolvableSet = new Set(evolvable);

  // さいしょ: なかま画面から えらばれた子（fusionBase）がある時だけ ベースに 入れる。ふつうに ひらいた時は 未選択から
  const [baseId, setBaseId] = useState<string | null>(() => initialFusionBase(collection, fusionBase));
  const [materials, setMaterials] = useState<string[]>(() => (baseId ? bestMaterials(collection, evoPoints, baseId, plus) : []));
  useEffect(() => () => setFusionBase(null), [setFusionBase]);

  const countOf = (id: string) => collection[id]?.count ?? 0;
  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sort, setSort] = useState<SortMode>('count');
  const rosterScrollRef = useRef<HTMLDivElement>(null);

  const ownedItems: FilterableMonster[] = PARTY_POOL
    .filter((id) => countOf(id) > 0)
    .map((id) => ({ id, no: zukanNoOf(id), count: countOf(id) }));
  const filteredItems = filterAndSortMonsters(ownedItems, { rarity, type: typeFilter, sort });

  useEffect(() => {
    if (rosterScrollRef.current) rosterScrollRef.current.scrollTop = 0;
  }, [rarity, typeFilter, sort]);

  const [hold, setHold] = useState(0); // 0〜1
  const [played, setPlayed] = useState<Played | null>(null);
  useSceneBgm('home', { sparkle: played !== null });
  const holdRef = useRef<{ raf: number; start: number } | null>(null);

  const used = (id: string) => materials.filter((m) => m === id).length;
  const spareLeft = (id: string) => spareCount(collection, id) - used(id);
  // そざいが 2ひき えらんである時に ほかの子を おすと、さいごの そざいと 入れかえる
  const kept = materials.length < MAX_MATERIALS ? materials : materials.slice(0, -1);
  const canAdd = (id: string) => spareCount(collection, id) - kept.filter((m) => m === id).length > 0;
  const anySpare = WILD_IDS.some((id) => spareCount(collection, id) > 0);
  const anyBase = PARTY_POOL.some((id) => canBeBase(id) && countOf(id) > 0);

  const preview = baseId ? previewFusion(evoPoints, baseId, materials, plus) : null;
  const ready = !!baseId && fusionError(collection, baseId, materials, plus) === null;
  const willEvolve = !!preview && preview.evolutions > 0;
  const level = preview?.plusBefore ?? 0;
  const resultLevel = preview?.plusAfter ?? 0;
  const max = baseId ? powerUpRule(baseId).max : 0;
  const maxed = !!baseId && level === max;
  const evoTarget = baseId && maxed ? evolvesTo(baseId) : null;
  const targetId = evoTarget ?? baseId;
  const evoNeed = preview?.need ?? 0;
  const willPowerUp = resultLevel > level;
  const nextLabel = evoTarget ? 'しんか' : level + 1 === max ? '+' + max + ' MAX' : '+' + (level + 1);
  // ★3 ベース → ★4 でんせつ への しんか
  const toLegend = !!targetId && rarityOf(targetId) === 4;
  const before = preview?.before ?? 0;
  const shownTotal = preview ? preview.total : before;

  const [confirmedSelection, setConfirmedSelection] = useState<string | null>(null);
  const selection = JSON.stringify([baseId, materials]);
  const needsTap = !reduced && supportsNativeHapticSwitch();
  const canConfirm = needsTap && ready && !played && confirmedSelection === selection;

  const stopHold = () => {
    if (holdRef.current) cancelAnimationFrame(holdRef.current.raf);
    holdRef.current = null;
    setHold(0);
  };

  useEffect(() => () => {
    if (holdRef.current) cancelAnimationFrame(holdRef.current.raf);
  }, []);

  const doFuse = () => {
    if (!baseId || !preview) return;
    setConfirmedSelection(null);
    const record = fuseMons(baseId, materials);
    if (!record) return;
    setPlayed({ record, preview });
    setMaterials([]);
  };

  const startHold = () => {
    if (!ready || played || holdRef.current) return;
    const start = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / HOLD_MS);
      setHold(t);
      if (t >= 1) {
        holdRef.current = null;
        setHold(0);
        if (needsTap) setConfirmedSelection(selection);
        else doFuse();
        return;
      }
      holdRef.current = { raf: requestAnimationFrame(tick), start };
    };
    holdRef.current = { raf: requestAnimationFrame(tick), start };
  };

  const pickBase = (id: string) => {
    setConfirmedSelection(null);
    stopHold();
    setBaseId(id);
    setMaterials([]);
  };

  const onCard = (id: string) => {
    setConfirmedSelection(null);
    if (played) return;
    stopHold();
    if (!baseId) {
      if (canBeBase(id) && countOf(id) > 0) pickBase(id);
      return;
    }
    if (evoNeed && canAdd(id)) setMaterials([...kept, id]);
  };

  const removeMaterial = (slot: number) => {
    setConfirmedSelection(null);
    stopHold();
    setMaterials(materials.filter((_, i) => i !== slot));
  };

  const clearBase = () => {
    setConfirmedSelection(null);
    stopHold();
    setBaseId(null);
    setMaterials([]);
  };

  /** おすすめ: しんか できる子（いなければ ポイントが いちばん 入る子）と そざいを ならべる。 */
  const onAuto = () => {
    setConfirmedSelection(null);
    stopHold();
    const base = baseId ?? evolvableBases(collection, evoPoints, plus)[0] ?? PARTY_POOL.find((id) => canBeBase(id) && countOf(id) > 0 && bestMaterials(collection, evoPoints, id, plus).length > 0) ?? null;
    if (!base) return;
    setBaseId(base);
    setMaterials(bestMaterials(collection, evoPoints, base, plus));
  };

  const guide = !anyBase
    ? 'ぼうけんで なかまを あつめよう！'
    : !baseId
      ? 'パワーアップ させる ベースを えらんでね！'
      : !evoNeed
        ? 'MAX！ この子は さいこうまで そだったよ'
        : !anySpare
          ? 'おなじ子が 2ひき いると そざいに できるよ'
          : evoTarget && materials.length === 0
            ? 'MAX！ そざいを えらんで しんか させよう'
          : willEvolve
            ? 'ながおしで しんか！'
            : willPowerUp
              ? 'ながおしで パワーアップ！'
              : 'あわせる「あまり」の子を えらぼう（2ひきまで）';

  const slotSize = portrait ? 60 : 78;
  const pct = (v: number) => evoNeed ? Math.min(100, (v / evoNeed) * 100) + '%' : '100%';
  return (
    <div className="screen fusion-screen">
      <Backdrop variant="night" />
      <header className="home-head">
        <PartyFusionTabs active="fusion" />
        <div className="pf-head-right">
          <HeaderMedalButton />
          <button className="btn btn-small party-home" onClick={() => go('home')}>
            ホーム
          </button>
        </div>
      </header>

      <div className="fusion-body">
        <div className="shinwa-mode" role="group" aria-label="がったいの えらびかた">
          <button className="btn btn-small" aria-pressed={!showShinwa} disabled={!!played} onClick={() => setShowShinwa(false)}>ポイント がったい</button>
          <button className="btn btn-small" aria-pressed={showShinwa} disabled={!!played} onClick={() => { stopHold(); setConfirmedSelection(null); setShowShinwa(true); }}>★5 しんわ</button>
        </div>
        {showShinwa ? <ShinwaFusion initialBase={fusionBase} /> : <>
        <p className="fusion-guide">{guide}</p>

        {/* ベース ＋ そざい → しんか後 */}
        <section className="fusion-bench">
          <button
            className={`fusion-slot fusion-slot-base${baseId ? '' : ` fusion-slot-empty${anyBase ? ' fusion-slot-pick' : ''}`}`}
            onClick={clearBase}
            disabled={!baseId || !!played}
            aria-label={baseId ? `ベース ${MONS[baseId].name}（えらびなおす）` : 'ベース（みせんたく）'}
          >
            <span className="fusion-slot-label">ベース</span>
            {baseId ? (
              <>
                <span className="fusion-slot-clear" aria-hidden="true">
                  ×
                </span>
                <Mon id={baseId} size={slotSize} shiny={!!collection[baseId]?.shiny} bob />
                <span className="fusion-slot-name">{MONS[baseId].name}</span>
                <span className="fusion-slot-sub"><PlusBadge plus={level} /> へらないよ</span>
              </>
            ) : (
              <>
                <span className="fusion-slot-plus">？</span>
                {anyBase && <span className="fusion-slot-hint">したから えらぶ</span>}
              </>
            )}
          </button>
          <span className="fusion-sign">＋</span>
          {Array.from({ length: MAX_MATERIALS }, (_, slot) => {
            const id = materials[slot];
            return (
              <button
                key={slot}
                className={`fusion-slot fusion-slot-mat${id ? '' : ' fusion-slot-empty'}`}
                onClick={() => id && removeMaterial(slot)}
                disabled={!id || !!played}
                aria-label={id ? `そざい ${MONS[id].name}（はずす）` : `そざい ${slot + 1}`}
              >
                <span className="fusion-slot-label">そざい {slot + 1}</span>
                {id && baseId ? (
                  <>
                    <Mon id={id} size={slotSize} shiny={!!collection[id]?.shiny} />
                    <span className="fusion-slot-name">{MONS[id].name}</span>
                    <span className="fusion-slot-sub fusion-slot-pt">+{materialPoints(baseId, id)}pt</span>
                  </>
                ) : (
                  <span className="fusion-slot-plus">＋</span>
                )}
              </button>
            );
          })}
          <span className="fusion-sign fusion-sign-arrow">▶</span>
          <div className={`fusion-slot fusion-slot-target${willEvolve || willPowerUp ? ' fusion-slot-glow' : ''}${targetId ? '' : ' fusion-slot-empty'}${toLegend ? ' fusion-slot-legend' : ''}`}>
            <span className="fusion-slot-label">{evoTarget ? (toLegend ? 'でんせつ' : 'しんか') : 'パワーアップ'}</span>
            {targetId ? (
              <>
                <Mon
                  id={targetId}
                  size={slotSize}
                  silhouette={!isSeen(collection, targetId)}
                  shiny={!!collection[targetId]?.shiny || (!!baseId && !!collection[baseId]?.shiny)}
                  className={isSeen(collection, targetId) && countOf(targetId) === 0 ? 'mon-seen' : undefined}
                />
                <span className="fusion-slot-name">{isSeen(collection, targetId) ? MONS[targetId].name : '？？？'}</span>
                                {evoTarget ? <RarityStars rarity={rarityOf(targetId)} size={portrait ? 12 : 16} /> :
                  <PowerUpStats id={targetId} plus={willPowerUp ? resultLevel : level} unit={unit} />}
              </>
            ) : (
              <span className="fusion-slot-plus">？</span>
            )}
          </div>
        </section>

        {baseId && <div className={'fusion-gauge' + (willEvolve || willPowerUp ? ' fusion-gauge-full' : '')}>
          <span className="fusion-gauge-text">
            +{level} / +{max}{maxed && ' MAX'}
          </span>
          <span className="fusion-gauge-bar">
            <span className="fusion-gauge-gain" style={{ width: pct(shownTotal) }} />
            <span className="fusion-gauge-fill" style={{ width: pct(before) }} />
          </span>
          <span className="fusion-gauge-result">
            {evoNeed > 0 ? <>{nextLabel}・{before}{preview && preview.gain > 0 && ' +' + preview.gain}/{evoNeed}pt</> : 'きょうか かんりょう！'}
          </span>
        </div>}
        <MonsterFilterBar
          rarity={rarity}
          type={typeFilter}
          sort={sort}
          onRarityChange={setRarity}
          onTypeChange={setTypeFilter}
          onSortToggle={() => setSort((s) => nextSortMode(s, ['count', 'rarity']))}
          rarityOptions={['all', 5, 4, 3, 2, 1, 'boss']}
          count={filteredItems.length}
          total={ownedItems.length}
          className="fusion-filter"
        />

        {/* もっている子（×いま いる数）。そざいに できるのは「あまり」だけ */}
        <div className="roster-scroll fusion-roster-scroll" data-scroll ref={rosterScrollRef}>
          {filteredItems.length === 0 ? (
            <MonsterListEmpty
              filtered={isFilterActive({ rarity, type: typeFilter })}
              emptyText="ぼうけんで なかまを あつめよう！"
              onReset={() => {
                setRarity('all');
                setTypeFilter('all');
              }}
            />
          ) : (
            <section className="fusion-roster">
              {filteredItems.map(({ id }) => {
                const have = countOf(id);
                const asBase = !baseId;
                const left = spareLeft(id);
                const enabled = !played && (asBase ? canBeBase(id) : evoNeed > 0 && canAdd(id));
                const pts = baseId ? materialPoints(baseId, id) : 0;
                return (
                  <button
                    key={id}
                    className={`party-card fusion-card party-card-r${rarityOf(id)}${enabled ? '' : ' fusion-card-off'}${baseId === id ? ' fusion-card-base' : ''}`}
                    onClick={() => onCard(id)}
                    disabled={!enabled}
                    aria-label={`${MONS[id].name}（×${have}）`}
                  >
                    <Mon id={id} size={portrait ? 48 : 54} shiny={!!collection[id]?.shiny} />
                    {isBossId(id) ? <span className="party-card-nushi">ぬし</span> : <RarityStars rarity={rarityOf(id)} size={portrait ? 11 : 12} />}
                    <PlusBadge plus={plusOf(plus, id)} />
                    <span className="fusion-card-count">×{have}</span>
                    {asBase && !fusionNeed(id, plusOf(plus, id)) && <span className="fusion-card-tag fusion-card-max">MAX</span>}
                    {asBase && canBeBase(id) && evolvableSet.has(id) && <span className="fusion-card-tag fusion-card-evolve">▲しんか</span>}
                    {asBase && canBeBase(id) && !!fusionNeed(id, plusOf(plus, id)) && !evolvableSet.has(id) && pointsOf(evoPoints, id) > 0 && (
                      <span className="fusion-card-tag fusion-card-pt">{pointsOf(evoPoints, id)}pt</span>
                    )}
                    {!asBase && left > 0 && (
                      <span className={`fusion-card-tag${isSameType(baseId, id) ? ' fusion-card-same' : ''}`}>
                        {isSameType(baseId, id) ? '◎' : ''}+{pts}
                      </span>
                    )}
                    {!asBase && left <= 0 && (
                      <span className="fusion-card-tag fusion-card-keep">{used(id) > 0 ? 'えらんだ' : 'のこす'}</span>
                    )}
                  </button>
                );
              })}
            </section>
          )}
        </div>

        <p className="fusion-rule">
          どの子も <b>さいごの 1ぴき</b>は ぜったいに へらないよ　<span>◎ おなじ ぞくせいは +{baseId ? sameTypeBonus(baseId) : SAME_TYPE_BONUS}pt</span>
        </p>

        <footer className={`fusion-buttons${baseId ? ' fusion-buttons-picked' : ''}`}>
          {baseId && (
            <button className="btn btn-big fusion-reset" onClick={clearBase} disabled={!!played}>
              えらびなおす
            </button>
          )}
          <button className="btn btn-big fusion-auto" onClick={onAuto} disabled={!anyBase || !anySpare || (!!baseId && !evoNeed) || !!played}>
            おすすめ
          </button>
          {canConfirm ? (
            <HapticButton reduced={reduced} className="btn btn-primary btn-big fusion-go btn-ready" onClick={doFuse}>
              <span className="fusion-go-text">これで きまり！</span>
            </HapticButton>
          ) : <button
            className={`btn btn-primary btn-big fusion-go${ready ? ' btn-ready' : ' btn-locked'}${hold > 0 ? ' fusion-go-holding' : ''}`}
            disabled={!ready || !!played}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="ながおしで がったい"
          >
            <span className="fusion-go-fill" style={{ width: `${hold * 100}%` }} />
            <span className="fusion-go-text">
              {hold > 0 ? 'そのまま…！' : !baseId && anyBase ? 'ベースを えらんでね' : willEvolve ? (toLegend ? 'ながおしで でんせつへ！' : 'ながおしで しんか！') : 'ながおしで がったい！'}
            </span>
          </button>}
        </footer>
        </>}
      </div>

      {played && <FusionAnim played={played} reduced={reduced} portrait={portrait} unit={unit} onClose={() => setPlayed(null)} />}
    </div>
  );
}

/**
 * がったいの えんしゅつ（無音・約3秒・タップで スキップ）。
 * そざいが ベースに すいこまれる → ゲージが のびる → だんかいに あわせて パワーアップ または しんか。
 * 「演出ひかえめ」では ゆれ・光・紙ふぶきを 出さない。
 */
function FusionAnim({ played, reduced, portrait, unit, onClose }: { played: Played; reduced: boolean; portrait: boolean; unit: number; onClose: () => void }) {
  const { record, preview } = played;
  const evolved = record.evolutions > 0;
  const powered = preview.plusAfter > preview.plusBefore;
  // ★4 でんせつの たんじょう: おうごんの 光と 大きな きらめき
  const legend = evolved && rarityOf(record.targetId) === 4;
  const baseShiny = useGame((s) => !!s.save.collection[record.baseId]?.shiny);
  const targetShiny = useGame((s) => !!s.save.collection[record.targetId]?.shiny);
  const party = useGame((s) => s.save.party);
  const joinParty = useGame((s) => s.joinParty);
  const setPendingJoin = useGame((s) => s.setPendingJoin);
  const go = useGame((s) => s.go);
  const canJoinEvolved = evolved && !isInParty(party, record.targetId);
  const onPutInParty = () => {
    if (hasRoom(party) && !isInParty(party, record.baseId)) {
      joinParty(record.targetId);
      go('party');
    } else {
      setPendingJoin(record.targetId, record.baseId);
      go('party');
    }
  };
  const [done, setDone] = useState(false);
  const [shownPt, setShownPt] = useState(preview.before);
  const [revealed, setRevealed] = useState(false);
  const heard = useRef(false);
  useEffect(() => {
    if (!revealed || !evolved || heard.current) return;
    heard.current = true;
    sound.milestone(rarityOf(record.targetId));
  }, [revealed, evolved, record.targetId]);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const startedAt = useRef(performance.now());
  const baseRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const matRefs = useRef<(HTMLDivElement | null)[]>([]);
  const size = portrait ? 190 : 240;
  const matSize = portrait ? 90 : 110;

  useEffect(() => {
    const B = baseRef.current;
    const T = targetRef.current;
    const F = flashRef.current;
    const Tx = textRef.current;
    const center = () => stagePoint(B, 0.5, 0.5) ?? [512, 330];
    const proxy = { v: preview.before };
    const goal = Math.min(preview.need, preview.total);
    const tl = gsap.timeline({ onComplete: () => setDone(true) });
    tl.set(T, { opacity: 0, scale: 0.4 }, 0).set(Tx, { opacity: 0, y: 14 }, 0).set(F, { opacity: 0 }, 0);
    // そざいが 1ぴきずつ すいこまれる
    record.materials.forEach((_, i) => {
      const el = matRefs.current[i];
      const at = 0.25 + i * 0.3;
      tl.to(el, { x: i === 0 ? (portrait ? 110 : 190) : portrait ? -110 : -190, y: portrait ? -150 : 30, scale: 0.2, rotation: i === 0 ? 200 : -200, opacity: 0, duration: 0.42, ease: 'power2.in' }, at)
        .call(
          () => {
            const [x, y] = center();
            fx()?.ring(x, y, '#ffe066', 120);
            fx()?.stars(x, y, reduced ? 4 : 10, 0.8, ['#ffe066', '#ffffff', '#ff8fb4']);
          },
          [],
          at + 0.42,
        )
        .to(B, { scale: 1.12, duration: 0.09, ease: 'power2.out', yoyo: true, repeat: 1 }, at + 0.42);
    });
    // ゲージが のびる
    tl.to(proxy, { v: goal, duration: 0.6, ease: 'power1.out', onUpdate: () => setShownPt(Math.round(proxy.v)) }, 1.05);
    if (evolved) {
      // 光って しんか
      if (!reduced) tl.to(B, { x: 6, duration: 0.05, ease: 'none', yoyo: true, repeat: 7 }, 1.7);
      tl.to(F, { opacity: reduced ? 0.35 : 0.9, duration: 0.3, ease: 'power2.in' }, 1.8)
        .set(B, { opacity: 0 }, 2.1)
        .call(() => setRevealed(true), [], 2.1)
        .set(T, { opacity: 1 }, 2.1)
        .to(F, { opacity: 0, duration: 0.35, ease: 'power2.out' }, 2.12)
        .to(T, { scale: 1, duration: 0.4, ease: 'back.out(2.2)' }, 2.1)
        .call(
          () => {
            const [x, y] = center();
            fx()?.ring(x, y, '#ffe066', legend ? 320 : 240);
            if (legend && !reduced) fx()?.ring(x, y, '#ffffff', 200);
            fx()?.stars(x, y, reduced ? 8 : legend ? 40 : 26, legend ? 1.6 : 1.3, legend ? ['#ffe066', '#ffffff', '#ffb347', '#fff7ae'] : undefined);
            if (!reduced) fx()?.confetti(legend ? 140 : 80);
          },
          [],
          2.14,
        )
        .to(Tx, { opacity: 1, y: 0, duration: 0.25, ease: 'back.out(2)' }, 2.35);
    } else {
      tl.call(() => setRevealed(true), [], 1.7)
        .to(B, { y: powered ? -28 : -12, scale: powered ? 1.13 : 1, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 }, 1.7)
        .call(() => {
          if (powered && !reduced) {
            const [x, y] = center();
            fx()?.ring(x, y, '#ffe066', 190);
            fx()?.stars(x, y, 20, 1, ['#ffe066', '#ffffff', '#ffb347']);
          }
        }, [], 1.75)
        .to(Tx, { opacity: 1, y: 0, duration: 0.25, ease: 'back.out(2)' }, 1.75);
    }
    tl.to({}, { duration: 0.01 }, ANIM_SECONDS - 0.01);
    tlRef.current = tl;
    return () => {
      tl.kill();
      fx()?.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onTap = () => {
    if (done) return;
    // おした ゆびを はなした しゅんかんの タップで とばさない
    if (performance.now() - startedAt.current < 350) return;
    tlRef.current?.progress(1);
  };

  const finalPt = Math.min(preview.need, preview.total);
  return (
    <div className={`overlay fusion-anim${legend ? ' fusion-anim-legend' : ''}${legend && revealed ? ' fusion-anim-legend-on' : ''}`} onPointerDown={onTap}>
      <div className="fusion-anim-flash" ref={flashRef} aria-hidden="true" />
      <div className="fusion-anim-stage">
        {record.materials.map((id, i) => (
          <div
            key={`${id}-${i}`}
            className={`fusion-anim-mat fusion-anim-mat-${i}`}
            ref={(el) => {
              matRefs.current[i] = el;
            }}
          >
            <Mon id={id} size={matSize} />
          </div>
        ))}
        <div className="fusion-anim-base" ref={baseRef}>
          <Mon id={record.baseId} size={size} shiny={baseShiny} bob={!evolved} />
        </div>
        <div className="fusion-anim-target" ref={targetRef}>
          {legend && <span className="fusion-anim-rays" aria-hidden="true" />}
          {evolved && <Mon id={record.targetId} size={legend ? Math.round(size * 1.12) : size} shiny={targetShiny} aura bob />}
        </div>
      </div>
      <div className={`fusion-gauge fusion-anim-gauge${(evolved || powered) && revealed ? ' fusion-gauge-full' : ''}`}>
        <span className="fusion-gauge-text">
          <b>{revealed ? finalPt : shownPt}</b> / {preview.need} pt
        </span>
        <span className="fusion-gauge-bar">
          <span className="fusion-gauge-fill" style={{ width: `${Math.min(100, ((revealed ? finalPt : shownPt) / preview.need) * 100)}%` }} />
        </span>
      </div>
      <p className="fusion-anim-text" ref={textRef}>
        {evolved ? (
          <>
            {legend && <span className="fusion-anim-legend-kicker">★4 でんせつ</span>}
            <b>{MONS[record.targetId].name}</b>
            {legend ? 'が めざめた！' : 'に しんか！'}
            {record.evolutions > 1 && <span className="fusion-anim-tag">×{record.evolutions}</span>}
            {record.targetWasNew && <span className="fusion-anim-tag fusion-anim-new">NEW!</span>}
            <small>
              <TypeBadge type={MONS[record.targetId].type} /> {MONS[record.baseId].name}も いっしょだよ
            </small>
          </>
        ) : powered ? (
          <>
            パワーアップ！ +{preview.plusBefore} → +{preview.plusAfter}{preview.plusAfter === powerUpRule(record.baseId).max && ' MAX'}
            <small><PowerUpStats id={record.baseId} plus={preview.plusAfter} from={preview.plusBefore} unit={unit} /></small>
          </>
        ) : (
          <>
            ポイントが たまった！
            <small>
              あと {preview.need - preview.total} pt で {preview.plusBefore === powerUpRule(record.baseId).max ? 'しんか' : 'パワーアップ'}
            </small>
          </>
        )}
      </p>
      {done && (
        canJoinEvolved ? (
          <div className="fusion-anim-actions">
            <button className="btn btn-primary btn-ready btn-big fusion-anim-ok" onClick={onPutInParty}>
              なかまに いれる
            </button>
            <button className="btn btn-big fusion-anim-close" onClick={onClose}>
              つづける
            </button>
          </div>
        ) : (
          <button className="btn btn-primary btn-big fusion-anim-ok" onClick={onClose}>
            やったね！
          </button>
        )
      )}
    </div>
  );
}
