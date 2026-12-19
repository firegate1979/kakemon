import { useEffect, useMemo, useState } from 'react';
import { PLAYABLE_DANS, stageOf } from '../data/stages';
import { useGame } from '../store/gameStore';
import { useToday } from '../store/useToday';
import type { SaveData } from '../store/saveData';
import { projectFamily, slot } from './project';
import { familySync, type FamilyStatus } from './sync';
import type { Daily, Finding, Op, Snapshot } from './schema';
import './parent-family.css';
import { CloudPanel } from '../cloud/ui';
import { kakeCloud } from '../cloud/kakeCloud';

const operation:Record<Op,string>={add:'たし算',sub:'ひき算',mul:'かけ算',div:'わり算'};
const describeFormula=(s:string)=>s.replace('*',' × ').replace('/',' ÷ ').replace('+',' ＋ ').replace('-',' − ');
const statusLabels:Record<FamilyStatus['state'],string>={
  disabled:'この版ではクラウド連携未設定（端末内のみ）',unlinked:'未接続',pending:'保護者の承認待ち',
  active:'連携中',revoking:'解除の確認待ち（送信停止）',unsupported:'この環境では利用できません',
};

function LinkControls() {
  const [status,setStatus]=useState<FamilyStatus>({state:'disabled'});
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let alive=true,sequence=0;
    const refresh=()=>{const id=++sequence;void familySync.status(slot).then(s=>{if (alive && sequence===id) setStatus(s);});};
    refresh();
    const unsub=familySync.subscribe(refresh);return ()=>{alive=false;unsub();};
  },[]);
  const action=async(f:()=>Promise<void>)=>{
    if (busy) return;setBusy(true);
    try {await f();} finally {setBusy(false);}
  };
  return <section className="kd-card">
    <h3>家族だけの WOFF 連携</h3>
    <p>セーブはこの端末が原本です。連携すると定着の集計・島の進行・上位の式だけを家族用サーバーに送ります。個別の回答・時刻・名前・生のセーブは送信しません。</p>
    <p>保護者が予約した解放済みの島は、24時間以内にアプリがオンラインでホームか地図にいるときに一度だけ開きます。対戦中は移動しません。</p>
    {typeof navigator!=='undefined' && !navigator.locks?.request && <p>このブラウザでは島の遠隔予約は反映できません。端末内の「遊ぶ島を選ぶ」を使用してください。</p>}
    <p role="status"><b>{statusLabels[status.state]}</b>{status.receivedAt?' ／ 最終受信 '+new Date(status.receivedAt).toLocaleString('ja-JP'):''}{status.pending?' ／ 未送信の集計あり':''}{status.issue?' ／ 要確認：'+({offline:'オフライン',storage:'端末の保存機能',auth:'認証',revoked:'連携解除済み',schema:'データ形式',local:'セーブの状態',service:'通信',conflict:'更新の競合'}[status.issue]):''}</p>
    {status.state==='unlinked' && <button className="btn btn-small" disabled={busy} onClick={()=>void action(()=>familySync.start(slot))}>家族連携のコードを作成</button>}
    {status.state==='pending' && <><p>保護者のWOFFでこのコードを承認してください： <strong className="kd-code">{status.code}</strong>
      {status.expiresAt && '（'+new Date(status.expiresAt).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})+' まで）'}</p>
      <button className="btn btn-small" disabled={busy} onClick={()=>void action(()=>familySync.confirm(slot))}>承認を確認</button></>}
    {status.state==='active' && <button className="btn btn-small" disabled={busy} onClick={()=>void action(()=>familySync.sync(slot,true))}>今すぐ同期</button>}
    {(['pending','active','revoking'] as const).some(s=>s===status.state) &&
      (confirm || status.state==='revoking'? <span className="parent-confirm">
        <button className="btn btn-small" disabled={busy} onClick={()=>void action(async()=>{await familySync.unlink(slot,status.binding);setConfirm(false);})}>連携を解除する</button>
        {status.state!=='revoking' && <button className="btn btn-small" onClick={()=>setConfirm(false)}>やめる</button>}
      </span>:<button className="btn btn-small" onClick={()=>setConfirm(true)}>解除…</button>)}
  </section>;
}

function FindingList({items,label}:{items:Finding[];label:string}) {
  return <div><b>{label}</b>{items.length?<ol>{items.map(f=><li key={f.id}><span>{describeFormula(f.id)}</span> <small>独力 {f.independent}/{f.observed}</small></li>)}</ol>:<p>該当なし・記録不足</p>}</div>;
}
function Trend({days}:{days:Daily[]}) {
  const [period,setPeriod]=useState<7|14>(7);
  const selected=days.slice(-period);
  const n=selected.reduce((v,d)=>v+(d.observed??0),0);
  const i=selected.reduce((v,d)=>v+(d.independent??0),0);
  return <section className="kd-card"><h3>学習の推移</h3>
    <div className="kd-period" role="group" aria-label="期間">{([7,14] as const).map(p=><button key={p} className={'btn btn-small'+(p===period?' btn-on':'')} aria-pressed={p===period} onClick={()=>setPeriod(p)}>直近{p}日</button>)}</div>
    <p>{n?'観測 '+n+'問中、独力で初答正解 '+i+'問（'+Math.round(100*i/n)+'%）':'この期間はまだ適応練習の記録がありません。'}</p>
    <div className="kd-bars" style={{gridTemplateColumns:'repeat('+period+',minmax(0,1fr))'}}>
      {selected.map(d=><div className="kd-bar-group" key={d.day} aria-label={d.day+' '+(d.observed?'独力 '+d.independent+' / '+d.observed:'記録なし')}>
        <span>{d.observed?Math.round(100*(d.independent??0)/d.observed)+'%':'―'}</span><div className={'kd-bar'+(!d.observed?' kd-unknown':'')}><i style={{height:!d.observed?'0%':100*(d.independent??0)/d.observed+'%'}}/></div>
        <small>{d.day.slice(8)}</small></div>)}
    </div><p className="kd-note">緑：独力初答正解 ／ 橙：援助あり・誤答。横軸は日付。― は未観測で、0点ではありません。</p>
  </section>;
}
function Heatmap({snapshot}:{snapshot:Snapshot}) {
  return <section className="kd-card"><h3>段別ヒートマップ</h3>
    <table className="kd-heat" aria-label="1〜19の段、それぞれ1〜9をかけた式の定着"><thead><tr><th scope="col">段 ×</th>{Array.from({length:9},(_,i)=><th key={i} scope="col">{i+1}</th>)}</tr></thead>
      <tbody>{snapshot.islands.map((s,i)=><tr key={s.dan}><th scope="row">{s.dan}</th>{snapshot.heatmap.slice(i*9,i*9+9).map(f=>{
        const mark=f.observed?'Lv'+f.level:'―';
        const detail=f.dan+' × '+f.factor+'：'+mark+'、初答正解 '+f.firstTry+' / '+f.observed;
        return <td key={f.factor} data-grade={f.observed?f.level:'none'} title={detail} aria-label={detail}>{mark}</td>;
      })}</tr>)}</tbody></table><p className="kd-note">― 未観測 ／ Lv0 練習開始 ／ Lv1 練習中 ／ Lv2 別の回でも定着。従来の初答正解はヒント使用を含みます。</p>
  </section>;
}

export function FamilyDashboard({save,onClose}:{save:SaveData;onClose:()=>void}) {
  const today=useToday();
  const snapshot=useMemo(()=>{try {return projectFamily(save,new Date(today+'T12:00:00'));} catch {return undefined;}},[save,today]);
  const [dan,setDan]=useState(save.currentDan);
  const [confirmReplay,setReplay]=useState(false);
  const canSelect=!!save.partner && !!save.stages[dan]?.unlocked;
  return <section data-scroll aria-label="家族ダッシュボード" className="parent-mastery kd-dashboard">
    <header><div className="kd-overline">FAMILY REPORT ・ この端末</div><h2>学びの記録</h2><p>いまは {save.currentDan} の島。定着の記録と、次に練習したい式を見られます。</p></header>
    <section className="kd-card"><h3>遊ぶ島を選ぶ</h3><label>島 <select value={dan} onChange={e=>{setDan(Number(e.target.value));setReplay(false);}}>{PLAYABLE_DANS.map(d=><option key={d} value={d} disabled={!save.stages[d]?.unlocked}>{d}の島 ・ {stageOf(d).place}{!save.stages[d]?.unlocked?'（未解放）':save.stages[d]?.bossDefeated?'（クリア済み）':''}</option>)}</select></label>
      <p>「続きから」は保存済みの位置へ。「練習でもう一周」はクリア済みの島の入口から始め、元の進行や初回報酬を変えません。</p>
      <button className="btn btn-small" disabled={!canSelect} onClick={()=>{useGame.getState().selectIsland(dan);onClose();}}>続きから開く</button>{' '}
      {canSelect && save.stages[dan]?.bossDefeated && <button className="btn btn-small" onClick={()=>{if (!confirmReplay) setReplay(true); else if (useGame.getState().startIslandReplay(dan)) onClose();}}>{confirmReplay?'この島の入口から始める':'練習でもう一周…'}</button>}
    </section>
    {snapshot?<><Trend days={snapshot.days}/><section className="kd-card"><h3>四則のレベルと式の TOP3</h3>
      <p>Lv は現在の出題設定（かけ算は現在の段）で、学力判定ではありません。最近記録した式のうち、同じ式を3回以上解いたものが対象です。得意は独力正解が半数超、復習候補は半数未満。比率順、同率なら観測数順です。</p>
      <div className="kd-ops">{snapshot.ops.map(o=><article key={o.op}><h4>{operation[o.op]} <span>Lv{o.level}</span></h4>
        <FindingList items={o.strengths} label="得意な式"/><FindingList items={o.gaps} label="復習候補"/></article>)}</div>
    </section><Heatmap snapshot={snapshot}/></>:<p role="status">現在の記録は集計できません。元のセーブは変更していません。</p>}
    <CloudPanel cloud={kakeCloud} names={{kake:'お姉ちゃん（かけモン）'}}/>
    <LinkControls/>
  </section>;
}
