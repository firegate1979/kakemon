import { useState } from 'react';
import { PLAYABLE_DANS } from '../data/stages';
import { frontierDan, isGraduated } from '../engine/challenge';
import type { MathMix } from '../engine/curriculum';
import { divisionDans } from '../engine/division';
import { masteredCount } from '../engine/mastery';
import { dueDans } from '../engine/reviewCare';
import { sansuLevel } from '../engine/sansu';
import { MULTIPLIERS, QUESTION_LEVELS, type QuestionLevel } from '../engine/types';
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
  const [division, showDivision] = useState(false);
  const setMix = useGame((s) => s.setMathMix);
  const setLevel = useGame((s) => s.setFixedSansuLevel);
  const setInvites = useGame((s) => s.setUpwardInvites);
  const step = sansuLevel(save.sansuMode, save.sansu, save.fixedSansuLevel);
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
          <p>さいぜんせん <b>{frontier === null ? '全島卒業' : frontier + 'のしま'}</b></p>
        </article>
        <article>
          <h3>➕➖ たしひき</h3>
          <p><b>S{step}</b> {steps[step]}</p>
          <p>最近の一発正答率 <b>{recent === null ? '記録なし' : recent + '%'}</b></p>
          <p>たし算 {add === null ? '―' : add + '%'} ／ ひき算 {sub === null ? '―' : sub + '%'}</p>
        </article>
        <article>
          <h3>➗ わり算</h3>
          <p>解禁状況 <b>{divisionStep}</b></p>
          <p>定着 <b>{masteredDivision} / 81 マス</b></p>
        </article>
      </div>

      <div className="mastery-detail">
        <div className="mastery-panel">
          <div className="mastery-grid-tabs" role="group" aria-label="定着マップの切り替え">
            <button className={'btn btn-small' + (!division ? ' btn-on' : '')} onClick={() => showDivision(false)} aria-pressed={!division}>九九 81マス</button>
            <button className={'btn btn-small' + (division ? ' btn-on' : '')} onClick={() => showDivision(true)} aria-pressed={division}>わり算 81マス</button>
          </div>
          <table className="mastery-grid" aria-label={division ? 'わり算の定着度' : '九九の定着度'}>
            <thead><tr><th scope="col" aria-label={division ? '商' : 'かける数'}>{division ? '商' : '×'}</th>
              {MULTIPLIERS.map((b) => <th key={b} scope="col">{b}</th>)}
            </tr></thead>
            <tbody>{MULTIPLIERS.map((dan) => (
              <tr key={dan}><th scope="row">{division ? '÷' : ''}{dan}</th>
                {MULTIPLIERS.map((b) => {
                  const fact = (division ? save.divMasteryByDan : save.masteryByDan)[dan]?.[b];
                  const prey = save.missedFacts.some((q) => division
                    ? q.op === 'div' && q.a === dan * b && q.b === dan
                    : (q.op === undefined || q.op === 'mul') && q.a === dan && q.b === b);
                  const stale = due.has(dan) && (division ? !!fact?.seen : fact?.level === 2 || save.reviewCare.setbacks[dan]?.includes(b));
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
          <label>たしひきステップ
            <select value={save.fixedSansuLevel ?? 'auto'} onChange={(e) => setLevel(e.target.value === 'auto' ? null : Number(e.target.value) as QuestionLevel)}>
              <option value="auto">おまかせ（自動昇降格）</option>
              {QUESTION_LEVELS.map((level) => <option key={level} value={level}>S{level} {steps[level]}</option>)}
            </select>
          </label>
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
          <h3>{division ? 'わり算 10の段' : '10の段・大陸の定着'}</h3>
          <ul className="mastery-chips">{(division ? [10] : PLAYABLE_DANS.filter((dan) => dan >= 10)).map((dan) => (
            <li key={dan} className={due.has(dan) && (!division || divDans.includes(dan)) ? 'mastery-due' : ''}>
              {division ? '÷' : ''}{dan}{division ? '' : 'の段'} <b>{masteredCount((division ? save.divMasteryByDan : save.masteryByDan)[dan] ?? {})}/9</b>
              {due.has(dan) && (!division || divDans.includes(dan)) && ' ⚡'}
            </li>
          ))}</ul>
        </div>
      </div>
    </section>
  );
}
