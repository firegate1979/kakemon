import { useState } from 'react';
import { RarityStars } from '../components/ui';
import { KIWAMI_COST, KIWAMI_RECIPES, kiwamiRecipe, kiwamiStatus } from '../engine/kiwami';
import { MONS } from '../data/monsters';
import { MYTH_COST, MYTH_HINT, MYTH_RECIPES, mythFusionsFor } from '../engine/shinwa';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

export function ShinwaFusion({ initialBase }: { initialBase: string | null }) {
  const save = useGame((s) => s.save);
  const { collection, mythShards } = save;
  const evolveKiwami = useGame((s) => s.evolveKiwamiMon);
  const fuse = useGame((s) => s.fuseMythMons);
  const { portrait } = useStage();
  const [target, setTarget] = useState<string>(() => KIWAMI_RECIPES.find((r) => r.base === initialBase)?.target ?? MYTH_RECIPES.find((r) => r.bases.some((id) => id === initialBase))?.target ?? MYTH_RECIPES[0].target);
  const [pickedBase, setBase] = useState(initialBase ?? '');
  const [pickedMaterial, setMaterial] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const kiwami = kiwamiRecipe(target);
  const kiwamiProgress = kiwami ? kiwamiStatus(save, kiwami) : null;
  const recipe = MYTH_RECIPES.find((r) => r.target === target) ?? MYTH_RECIPES[0];
  const special = 'partner' in recipe;
  const bases: readonly string[] = recipe.bases;
  const base = bases.includes(pickedBase) ? pickedBase : bases.find((id) => (collection[id]?.count ?? 0) > 0) ?? bases[0];
  const options = mythFusionsFor(collection, base, target);
  const material = options.includes(pickedMaterial) ? pickedMaterial : options[0] ?? '';
  const companion = special ? recipe.partner : material;
  const haveBase = (collection[base]?.count ?? 0) > 0;
  const ready = options.length > 0 && mythShards >= MYTH_COST;
  const size = portrait ? 78 : 105;
  const chooseTarget = (id: string) => {
    setTarget(id);
    setBase('');
    setMaterial('');
    setConfirming(false);
  };

  return (
    <section className="shinwa-panel roster-scroll" data-scroll aria-label="しんわの がったい">
      <div className="shinwa-recipe-nav" role="group" aria-label="しんわの しんかさき">
        {MYTH_RECIPES.map((r) => (
          <button key={r.target} type="button" className="btn btn-small" aria-pressed={target === r.target} onClick={() => chooseTarget(r.target)}>
            {'partner' in r ? 'ひかり×やみ' : MONS[r.target].type}
          </button>
        ))}
        {KIWAMI_RECIPES.map((r) => (
          <button key={r.target} type="button" className="btn btn-small" aria-pressed={target === r.target} onClick={() => chooseTarget(r.target)}>{r.dan}の きわみ</button>
        ))}
      </div>
      {kiwami && kiwamiProgress ? (
          <>
            <div className="shinwa-wallet">{kiwami.dan}のしまの ぬしの しるし <b>{kiwamiProgress.marks}</b> / {KIWAMI_COST}こ</div>
            <p>ぬしに かつと しるしが 1こ もらえるよ。</p>
            <p>{kiwami.dan}のだん 9もんの おぼえ度2 {kiwamiProgress.mastered ? '✓' : '（まだ）'}</p>
            <div className="shinwa-bench">
              <div className="shinwa-mon-slot">
                <RarityStars rarity={4} />
                <Mon id={kiwami.base} size={size} silhouette={!kiwamiProgress.haveBase} shiny={!!collection[kiwami.base]?.shiny} aura />
                <strong>{MONS[kiwami.base].name}</strong>
                <small>{kiwamiProgress.haveBase ? 'へらないよ' : 'まだ いないよ'}</small>
              </div>
              <span aria-hidden="true">→</span>
              <div className="shinwa-mon-slot shinwa-target">
                <RarityStars rarity={5} />
                <Mon id={target} size={size} aura />
                <strong>{MONS[target].name}</strong>
                <small>きわみ</small>
              </div>
            </div>
            {confirming && kiwamiProgress.ready && <p className="shinwa-confirm">しるしを {KIWAMI_COST}こ つかうよ。いいかな？</p>}
            <div className="shinwa-buttons">
              {confirming && <button type="button" className="btn btn-small" onClick={() => setConfirming(false)}>もどる</button>}
              <button type="button" className="btn btn-primary" disabled={!kiwamiProgress.ready} onClick={() => {
                if (!confirming) setConfirming(true);
                else if (evolveKiwami(target)) {
                  setConfirming(false);
                  setJoined(target);
                }
              }}>{kiwamiProgress.joined ? 'なかまに なったよ' : confirming ? 'これで きまり！' : 'きわみに しんか'}</button>
            </div>
          </>
      ) : <>
      <div className="shinwa-wallet">しんわの かけら <b>{mythShards}</b> / {MYTH_COST}こ</div>
      <p>{MYTH_HINT[target]}</p>
      <div className="shinwa-bench">
        <div className="shinwa-mon-slot">
          <span>★4 ベース</span>
          <Mon id={base} size={size} silhouette={!haveBase} shiny={!!collection[base]?.shiny} aura />
          {special ? <strong>{MONS[base].name}</strong> : (
            <select aria-label="★4 ベース" value={base} onChange={(e) => { setBase(e.target.value); setConfirming(false); }}>
              {bases.map((id) => <option key={id} value={id}>{MONS[id].name}{(collection[id]?.count ?? 0) === 0 ? '（まだ）' : ''}</option>)}
            </select>
          )}
          <small>{haveBase ? 'へらないよ' : 'まだ いないよ'}</small>
        </div>
        <span aria-hidden="true">＋</span>
        <div className="shinwa-mon-slot">
          <span>{special ? '★4 なかま' : '★3 の あまり'}</span>
          {companion ? <Mon id={companion} size={size} silhouette={!material} shiny={!!collection[companion]?.shiny} aura={special} /> : <div className="shinwa-empty" style={{ height: size }}>？</div>}
          {special ? <strong>{MONS[companion].name}</strong> : (
            <select aria-label="★3 の あまり" value={material} disabled={options.length === 0} onChange={(e) => { setMaterial(e.target.value); setConfirming(false); }}>
              {options.length === 0 && <option value="">まだ いないよ</option>}
              {options.map((id) => <option key={id} value={id}>{MONS[id].name}</option>)}
            </select>
          )}
          <small>{special ? (material ? 'へらないよ' : 'まだ いないよ') : '1ぴき つかう'}</small>
        </div>
        <span aria-hidden="true">→</span>
        <div className="shinwa-mon-slot shinwa-target">
          <RarityStars rarity={5} size={portrait ? 13 : 17} />
          <Mon id={target} size={size} aura />
          <strong>{MONS[target].name}</strong>
          <small>しんわ</small>
        </div>
      </div>
      {confirming && ready && <p className="shinwa-confirm">かけらを {MYTH_COST}こ つかうよ。いいかな？</p>}
      <div className="shinwa-buttons">
        {confirming && <button type="button" className="btn btn-small" onClick={() => setConfirming(false)}>もどる</button>}
        <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => {
          if (!confirming) {
            setConfirming(true);
          } else if (fuse(base, material, target)) {
            setConfirming(false);
            setJoined(target);
          }
        }}>{confirming ? 'これで きまり！' : special ? 'とくべつがったい' : 'しんわに しんか'}</button>
      </div>
      <details className="shinwa-sources">
        <summary>かけらの あつめかた</summary>
        <ul>
          <li>ダンジョン ちか6かいに とうちゃく（1にち 1こ）</li>
          <li>ぬしに もういちど かつ（1にち 1こ）</li>
          <li>スタンプ 7こ、ずかん 100たい（それぞれ 2こ）</li>
        </ul>
      </details>
      </>}
      {joined && (
        <div className="shinwa-dialog-back">
          <section className="shinwa-dialog" role="dialog" aria-modal="true" aria-label={kiwamiRecipe(joined) ? 'きわみが なかまに' : 'しんわが なかまに'}>
            <RarityStars rarity={5} label />
            <Mon id={joined} size={150} shiny={!!collection[joined]?.shiny} aura />
            <h2>{MONS[joined].name}が なかまに！</h2>
            <button type="button" className="btn btn-primary" autoFocus onClick={() => setJoined(null)}>やったね！</button>
          </section>
        </div>
      )}
    </section>
  );
}
