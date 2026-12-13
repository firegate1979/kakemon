import { sfx as sound } from '../audio/sfx';
import { HapticButton } from '../components/HapticButton';
import gsap from 'gsap';
import { useLayoutEffect, useRef, useState } from 'react';
import { RarityStars } from '../components/ui';
import { MONS } from '../data/monsters';
import { FIRST_ISLAND_ORDER } from '../data/stages';
import { KIWAMI_COST, KIWAMI_RECIPES, kiwamiStatus } from '../engine/kiwami';
import { masteredCount } from '../engine/mastery';
import { KUKU_REWARD, MYTH_COST, MYTH_HINT, MYTH_RECIPES, mythRequirementsMet } from '../engine/shinwa';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

const PRISM = ['#ff6c8d', '#ffae65', '#fff185', '#98f6a7', '#74efff', '#92a7ff', '#e397ff'];

export function ShinwaBirth({ id, close }: { id: string; close: () => void }) {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const joinParty = useGame((s) => s.joinParty);
  const setPendingJoin = useGame((s) => s.setPendingJoin);
  const { w, h } = useStage();
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const [revealed, setRevealed] = useState(save.reducedFx);
  const heard = useRef(false);
  useLayoutEffect(() => {
    if (!revealed || heard.current) return;
    heard.current = true;
    sound.milestone(5);
  }, [revealed]);
  useLayoutEffect(() => {
    if (save.reducedFx) return;
    const ctx = gsap.context(() => {
      tl.current = gsap.timeline({ onComplete: () => setRevealed(true) })
        .fromTo('.shinwa-birth-prism', { opacity: 0, scale: 0.28, rotation: -70 }, { opacity: 0.9, scale: 1, rotation: 0, duration: 0.85, ease: 'power3.out' })
        .fromTo('.shinwa-birth-mon', { opacity: 0, scale: 0.45, y: 40 }, { opacity: 1, scale: 1, y: 0, duration: 0.62, ease: 'back.out(1.4)' }, 0.35)
        .call(() => {
          fx()?.ring(w / 2, h / 2, '#d8c2ff', 360);
          fx()?.stars(w / 2, h / 2, 42, 1.4, PRISM);
        }, [], 0.5)
        .fromTo('.shinwa-birth-name', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.35 }, 0.74);
    }, root);
    return () => ctx.revert();
  }, [h, save.reducedFx, w]);

  return (
    <div className="shinwa-dialog-back" ref={root}>
      <section className="shinwa-dialog shinwa-birth" role="dialog" aria-modal="true" aria-label={`${MONS[id].name}が なかまに！`}>
        <span className="shinwa-birth-prism" aria-hidden="true" />
        <RarityStars rarity={5} label />
        <div className="shinwa-birth-mon"><Mon id={id} size={164} shiny={!!save.collection[id]?.shiny} aura /></div>
        <h2 className="shinwa-birth-name">{MONS[id].name}が なかまに！</h2>
        {revealed ? <div className="shinwa-buttons">
          <button type="button" className="btn btn-primary" autoFocus onClick={() => {
            if (!joinParty(id)) setPendingJoin(id);
            go('party');
          }}>パーティへ！</button>
          <button type="button" className="btn" onClick={close}>とじる</button>
        </div> : <button type="button" className="btn" autoFocus onClick={() => tl.current?.progress(1)}>スキップ</button>}
      </section>
    </div>
  );
}

export function ShinwaFusion({ initialBase }: { initialBase: string | null }) {
  const save = useGame((s) => s.save);
  const { collection, mythShards } = save;
  const evolveKiwami = useGame((s) => s.evolveKiwamiMon);
  const fuse = useGame((s) => s.fuseMythMons);
  const { portrait } = useStage();
  const [target, setTarget] = useState(() => KIWAMI_RECIPES.find((r) => r.base === initialBase || r.target === initialBase)?.target
    ?? MYTH_RECIPES.find((r) => r.target === initialBase || r.bases.some((id) => id === initialBase))?.target
    ?? (initialBase === KUKU_REWARD ? KUKU_REWARD : MYTH_RECIPES[0].target));
  const [pickedBase, setPickedBase] = useState(initialBase);
  const [confirming, setConfirming] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const choose = (id: string) => { setTarget(id); setPickedBase(null); setConfirming(false); };
  const recipe = MYTH_RECIPES.find((r) => r.target === target);
  const preferred = recipe?.bases.find((id) => id === pickedBase);
  const base = preferred ?? recipe?.bases.find((id) => collection[id]?.count) ?? recipe?.bases[0];
  const kiwami = KIWAMI_RECIPES.find((r) => r.target === target);
  const progress = kiwami && kiwamiStatus(save, kiwami);
  const ready = progress?.ready ?? (!!base && mythShards >= MYTH_COST && mythRequirementsMet(collection, base, target));
  const cost = kiwami ? KIWAMI_COST : MYTH_COST;
  const bosses = FIRST_ISLAND_ORDER.filter((dan) => save.stages[dan]?.bossDefeated).length;
  const mastered = FIRST_ISLAND_ORDER.reduce((sum, dan) => sum + masteredCount(save.masteryByDan[dan] ?? {}), 0);
  const size = portrait ? 62 : 74;

  return (
    <>
      <section className="shinwa-panel roster-scroll" data-scroll aria-label="しんわの さいだん">
        <div className="shinwa-wallet">🌈 しんわの かけら <b>{mythShards}</b> / {MYTH_COST}こ</div>
        <div className="shinwa-card-list" role="group" aria-label="しんわ">
          {MYTH_RECIPES.map((r) => (
            <button key={r.target} type="button" className="shinwa-card" aria-pressed={target === r.target} onClick={() => choose(r.target)}>
              <Mon id={r.target} size={size} aura />
              <strong>{MONS[r.target].name}</strong>
              <span>{'partner' in r ? 'ひかり×やみ' : MONS[r.target].type}</span>
            </button>
          ))}
        </div>
        <h2>たいりくの きわみ</h2>
        <div className="shinwa-card-list" role="group" aria-label="たいりくの きわみ">
          {KIWAMI_RECIPES.map((r) => {
            const status = kiwamiStatus(save, r);
            const facts = masteredCount(save.masteryByDan[r.dan] ?? {});
            return (
              <button key={r.target} type="button" className="shinwa-card" aria-pressed={target === r.target} onClick={() => choose(r.target)}>
                <Mon id={r.target} size={size} aura />
                <strong>{MONS[r.target].name}</strong>
                <span>{r.dan}のだん · {status.joined ? 'なかま！' : status.ready ? 'しんか OK！' : `しるし ${Math.min(status.marks, KIWAMI_COST)}/${KIWAMI_COST}`}</span>
                <progress max={KIWAMI_COST} value={status.joined ? KIWAMI_COST : Math.min(status.marks, KIWAMI_COST)} aria-label="ぬしの しるし" />
                <span>おぼえた もんだい {facts}/9</span>
                <progress max={9} value={facts} aria-label="おぼえた もんだい" />
              </button>
            );
          })}
          <button type="button" className="shinwa-card" aria-pressed={target === KUKU_REWARD} onClick={() => choose(KUKU_REWARD)}>
            <Mon id={KUKU_REWARD} size={size} aura />
            <strong>ククノカミ</strong>
            <span>ぬし {bosses}/10</span>
            <progress max={10} value={bosses} aria-label="かった ぬし" />
            <span>おぼえた もんだい {mastered}/90</span>
            <progress max={90} value={mastered} aria-label="おぼえた もんだい" />
          </button>
        </div>
        <div className="shinwa-requirements">
          <h3>{MONS[target].name}</h3>
          <p>{MYTH_HINT[target]}</p>
          {(kiwami || recipe) && <>
            {recipe && !('partner' in recipe) ? <div className="shinwa-buttons" role="group" aria-label="★4 ベース">
              {recipe.bases.map((id) => <button key={id} className="btn btn-small" type="button" aria-pressed={base === id}
                disabled={!collection[id]?.count} onClick={() => { setPickedBase(id); setConfirming(false); }}>{MONS[id].name}</button>)}
            </div> : <p>
              {kiwami ? MONS[kiwami.base].name : base && MONS[base].name}
              {recipe && 'partner' in recipe && ` ＋ ${MONS[recipe.partner].name}`}
            </p>}
            <p>★4の なかまは へらないよ。</p>
            {kiwami && <p>ぬしに かつと しるしが もらえるよ。</p>}
            {confirming && ready && <p className="shinwa-confirm">{kiwami ? 'しるし' : 'かけら'}を {cost}こ つかうよ。いいかな？</p>}
            <div className="shinwa-buttons">
              {confirming && <button type="button" className="btn btn-small" onClick={() => setConfirming(false)}>もどる</button>}
              <HapticButton reduced={save.reducedFx} scrollable type="button" className="btn btn-primary" disabled={!ready} onClick={() => {
                if (!confirming) { setConfirming(true); return; }
                const success = kiwami ? evolveKiwami(target) : !!base && fuse(base, target);
                if (success) { setConfirming(false); setJoined(target); }
              }}>{progress?.joined ? 'なかまに なったよ' : confirming ? 'これで きまり！' : kiwami ? 'きわみに しんか' : 'しんわに しんか'}</HapticButton>
            </div>
          </>}
        </div>
        <details className="shinwa-sources">
          <summary>かけらの あつめかた</summary>
          <ul>
            <li>はじめて ぬし 3たいに かつ（2こ）</li>
            <li>ガチャを 10かい まわす（1こ）</li>
            <li>ダンジョン ちか6かい ／ ぬしに もういちど かつ（それぞれ 1にち 1こ）</li>
            <li>スタンプ 7こ ／ ずかん 100たい（それぞれ 2こ）</li>
          </ul>
        </details>
      </section>
      {joined && <ShinwaBirth id={joined} close={() => setJoined(null)} />}
    </>
  );
}
