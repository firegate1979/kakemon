import { getOpLevel, getTrack, levelsFor } from '../engine/zpd';
import { advancedKey, DIVISION_READY, divisionPracticed, OMIYAGE_NUMBERS, omiyageExpanded, REMAINDER_DIVISORS, remainderExpanded, remainderUnlocked, templeUnlocked, type AdvancedMode } from '../engine/advanced';
import { useState } from 'react';
import { PLAYABLE_DANS } from '../data/stages';
import { frontierDan, isGraduated } from '../engine/challenge';
import type { MathMix } from '../engine/curriculum';
import { divisionDans } from '../engine/division';
import { masteredCount } from '../engine/mastery';
import { dueDans } from '../engine/reviewCare';
import { MULTIPLIERS, type QuestionLevel } from '../engine/types';
import { useGame } from '../store/gameStore';
import type { SaveData } from '../store/saveData';

const cellStates = [
  ['unseen', '未出題', '・'],
  ['practice', '練習中 Lv1', '1'],
  ['mastered', 'マスター Lv2', '2'],
  ['prey', 'にがて獲物', '🎯'],
  ['due', 'ごぶさた', '⚡'],
] as const;

const steps = ['10のなかま', 'さくらんぼ暗算', '10のたば', '2桁 くり上がり・下がりなし', '2桁 くり上がり・下がりあり', '3桁への入口'];

const rate = (scores: boolean[]) => scores.length ? Math.round(scores.filter(Boolean).length / scores.length * 100) : null;

export function ParentMastery({ save }: { save: SaveData }) {
  const [grid, setGrid] = useState<'kuku' | 'division' | 'omiyage'>('kuku');
  const division = grid === 'division';
  const omiyage = grid === 'omiyage';
  const numbers = omiyage ? OMIYAGE_NUMBERS : MULTIPLIERS;
  const setAdvanced = useGame((s) => s.setAdvancedMode);
  const remainderReady = remainderUnlocked(save);
  const templeReady = templeUnlocked(save);
  const m3 = save.advanced.m3Full || omiyageExpanded(save.advanced.m3);
  const d3Facts = Object.values(save.advanced.d3);
  const m3Facts = Object.values(save.advanced.m3);
  const setMix = useGame((s) => s.setMathMix);
  const setLevel = useGame((s) => s.setOpLevel);
  const [editDan,setEditDan]=useState(save.currentDan);
  const setInvites = useGame((s) => s.setUpwardInvites);

  const frontier = frontierDan(save);
  const due = new Set(dueDans(save));
  const divDans = divisionDans(save.stages);
  const masteredDivision = MULTIPLIERS.reduce((sum, dan) => sum + masteredCount(save.divMasteryByDan[dan] ?? {}), 0);
  const divisionStep = divDans.length === 0 ? '未解禁' : divDans.some((dan) => ![1, 2, 5, 10].includes(dan)) ? 'D2'
    : divDans.some((dan) => MULTIPLIERS.some((b) => save.divMasteryByDan[dan]?.[b]?.seen)) ? 'D1' : 'D0';
  const recent = rate(save.sansu.recent);
  const add = rate(save.sansu.byOp?.add ?? []);
  const sub = rate(save.sansu.byOp?.sub ?? []);
  const region = (label: string, dans: number[]) => (
    <p>{label} <b>クリア {dans.filter((dan) => save.stages[dan]?.bossDefeated).length}/{dans.length}</b>
      {' ・ '}卒業 {dans.filter((dan) => isGraduated(save, dan)).length}/{dans.length}</p>
  );

  return (
    <section className="parent-mastery" data-scroll aria-label="四則習熟マップ">
      <div className="mastery-overview">
        <article>
          <h3>✖ かけ算</h3>
          {region('はじまりのしまじま', PLAYABLE_DANS.filter((dan) => dan <= 10))}
          {region('でんせつのたいりく', PLAYABLE_DANS.filter((dan) => dan > 10))}
          <p>M3 <b>{!templeReady ? '未解禁' : m3 ? '19×19マスター' : 'おみやげ入門'}</b> ・ 定着 {m3Facts.filter((f) => f.level === 2).length}/81</p>
          <p>さいぜんせん <b>{frontier === null ? '全島卒業' : frontier + 'のしま'}</b></p>
        </article>
        <article>
          <h3>➕➖ たしひき</h3>
          <p>たし算 S{getOpLevel(save.zpd,'add')} ／ ひき算 S{getOpLevel(save.zpd,'sub')}</p>
          <p>最近の一発正答率 <b>{recent === null ? '記録なし' : recent + '%'}</b></p>
          <p>たし算 {add === null ? '―' : add + '%'} ／ ひき算 {sub === null ? '―' : sub + '%'}</p>
        </article>
        <article>
          <h3>➗ わり算</h3>
          <p>解禁状況 <b>{divisionStep}</b></p>
          <p>定着 <b>{masteredDivision} / 81 マス</b></p>
          <p>D3 <b>{remainderReady ? 'あまりわり算' : '未解禁'}</b></p>
          <p>定着 {d3Facts.filter((f) => f.level === 2).length} / 324</p>
        </article>
      </div>

      <div className="mastery-detail">
        <div className="mastery-panel">
          <div className="mastery-grid-tabs" role="group" aria-label="定着マップの切り替え">
            {([['kuku', '九九'], ['division', 'わり算'], ['omiyage', 'M3 おみやげ算']] as const).map(([id, label]) => (
              <button key={id} className={'btn btn-small' + (grid === id ? ' btn-on' : '')} onClick={() => setGrid(id)} aria-pressed={grid === id}>{label}</button>
            ))}
          </div>
          <table className="mastery-grid" aria-label={omiyage ? 'M3 おみやげ算の定着度' : division ? 'わり算の定着度' : '九九の定着度'}>
            <thead><tr><th scope="col" aria-label={division ? '商' : 'かける数'}>{division ? '商' : '×'}</th>
              {numbers.map((b) => <th key={b} scope="col">{b}</th>)}
            </tr></thead>
            <tbody>{numbers.map((dan) => (
              <tr key={dan}><th scope="row">{division ? '÷' : ''}{dan}</th>
                {numbers.map((b) => {
                  const fact = omiyage ? save.advanced.m3[advancedKey(dan, b)] : (division ? save.divMasteryByDan : save.masteryByDan)[dan]?.[b];
                  const prey = save.missedFacts.some((q) => division
                    ? q.op === 'div' && q.a === dan * b && q.b === dan
                    : (q.op === undefined || q.op === 'mul') && q.a === dan && q.b === b);
                  const stale = !omiyage && due.has(dan) && (division ? !!fact?.seen : fact?.level === 2 || save.reviewCare.setbacks[dan]?.includes(b));
                  const [style, label, icon] = cellStates[prey ? 3 : stale ? 4 : fact?.level ?? 0];
                  const expression = division ? dan * b + ' ÷ ' + dan : dan + ' × ' + b;
                  return <td key={b} className={'mastery-cell mastery-' + style} title={expression + ' ' + label} aria-label={expression + ' ' + label}>{icon}</td>;
                })}
              </tr>
            ))}</tbody>
          </table>
          <ul className="mastery-legend">{cellStates.map(([style, label, icon]) => (
            <li key={style}><span className={'mastery-cell mastery-' + style} aria-hidden="true">{icon}</span> {label}</li>
          ))}</ul>
        </div>
        <div className="mastery-panel mastery-settings">
          <h3>手動調整</h3>
          <p>固定は出題だけを変更します。自動に戻すと、それまでの自動Lvから再開します。</p>
          <label>設定するかけ算の段<select value={editDan} onChange={e=>setEditDan(Number(e.target.value))}>
            {PLAYABLE_DANS.filter(d=>save.stages[d]?.unlocked).map(d=><option key={d} value={d}>{d}の段</option>)}
          </select></label>
          {(['add','sub','mul','div'] as const).map(op=>{
            const track=getTrack(save.zpd,op,editDan);
            const name={add:'たし算',sub:'ひき算',mul:editDan+'の段',div:'わり算'}[op];
            const labels=op==='mul'?['まとまり','とびかぞえ・分解','式を思い出す','かける数の穴埋め']
              : op==='div'?['等分','いくつ分','式を思い出す','逆算で穴埋め']:steps;
            return <label key={op}>{name}（自動Lv{track.auto}）
              <select value={track.fixed ?? 'auto'} onChange={e=>setLevel(op,e.target.value==='auto'?null:Number(e.target.value) as QuestionLevel,editDan)}>
                <option value="auto">おまかせ（自動昇降格）</option>
                {levelsFor(op).map(n=><option key={n} value={n}>Lv{n} {labels[n]}</option>)}
              </select></label>;
          })}
          <label>四則ミックス量
            <select value={save.sansuMode === 'off' ? 'off' : save.mathMix} onChange={(e) => setMix(e.target.value as MathMix)}>
              {save.sansuMode === 'off' && <option value="off" disabled>OFF（以前の設定）</option>}
              <option value="standard">おまかせ（標準）</option>
              <option value="focus">かけ算しゅうちゅう（少なめ）</option>
              <option value="generous">四則たっぷり（多め）</option>
            </select>
          </label>
          <label>上位ステージおさそい
            <select value={save.upwardInvites ? 'on' : 'off'} onChange={(e) => setInvites(e.target.value === 'on')}>
              <option value="on">ON（標準）</option>
              <option value="off">OFF（いまの島に集中）</option>
            </select>
          </label>
          {([['d3', 'D3 あまりわり算', save.advanced.d3Mode], ['m3', 'M3 おみやげ算・てっぺん神殿', save.advanced.m3Mode]] as const).map(([id, label, mode]) => (
            <label key={id}>{label}
              <select value={mode} onChange={(e) => setAdvanced(id, e.target.value as AdvancedMode)}>
                <option value="auto">自動解禁</option>
                <option value="on">ON（先行体験）</option>
                <option value="off">OFF</option>
              </select>
            </label>
          ))}
          <h3>{division ? 'わり算 10の段' : '10の段・大陸の定着'}</h3>
          <ul className="mastery-chips">{(division ? [10] : PLAYABLE_DANS.filter((dan) => dan >= 10)).map((dan) => (
            <li key={dan} className={due.has(dan) && (!division || divDans.includes(dan)) ? 'mastery-due' : ''}>
              {division ? '÷' : ''}{dan}{division ? '' : 'の段'} <b>{masteredCount((division ? save.divMasteryByDan : save.masteryByDan)[dan] ?? {})}/9</b>
              {due.has(dan) && (!division || divDans.includes(dan)) && ' ⚡'}
            </li>
          ))}</ul>
        </div>
      </div>
      <section className="mastery-panel mastery-remainders" aria-label="D3 あまりわり算の習熟度">
        <h3>D3 あまりわり算</h3>
        <p>{!remainderReady ? `解禁条件：全10島クリア、S3以上、あまりなし ${divisionPracticed(save.divMasteryByDan)}/${DIVISION_READY} マス` : remainderExpanded(save.advanced.d3) ? '÷2〜÷9' : '÷2〜÷5から練習中'}</p>
        <ul className="mastery-chips">{REMAINDER_DIVISORS.map((divisor) => {
          const facts = Object.entries(save.advanced.d3).filter(([key]) => Number(key) % 100 === divisor).map(([, fact]) => fact);
          return <li key={divisor}>÷{divisor} 練習 {facts.filter((f) => f.level >= 1).length}/{(divisor - 1) * 9} ・ 定着 {facts.filter((f) => f.level === 2).length}</li>;
        })}</ul>
      </section>
    </section>
  );
}
