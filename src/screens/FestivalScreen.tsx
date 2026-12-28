import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {sfx} from '../audio/sfx';
import {MedalIcon} from '../components/ui';
import {forms,probeItem,type Form,type ProbeItem} from '../festival/anchors';
import {dateOfFestival,festivalDay,festivalOffer,festivalReward} from '../festival/schedule';
import {skipFestival,skippedFestival} from '../festival/reportQueue';
import {festivalStations,festivalTask,memoryTask,reverseCorrect,type Motif,type Task} from '../festival/tasks';
import {useGame} from '../store/gameStore';
import './FestivalScreen.css';

const pulseMs=420;
const validMs=(n:number)=>n>=0&&n<=120000?Math.max(1,Math.round(n)):undefined;
const newSession=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

export function FestivalInvite() {
  const save=useGame(s=>s.save), start=useGame(s=>s.startFestival);
  const [,tick]=useState(0);
  const [later,setLater]=useState<number>();
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    const check=()=>{
      clearTimeout(timer);
      const now=Date.now();
      tick(now);
      timer=setTimeout(check,60000-now%60000);
    };
    check();
    document.addEventListener('visibilitychange',check);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',check)};
  },[]);
  const day=festivalDay();
  if(later===day||!festivalOffer(save,skippedFestival(save.familyResetEpoch)))return null;
  const defer=()=>{
    skipFestival(save.familyResetEpoch,day);
    setLater(day);
  };
  return <div className="overlay festival-invite-overlay" onKeyDown={e=>{if(e.key==='Escape')defer()}}>
    <section className="festival-invite" role="dialog" aria-modal="true" aria-labelledby="festival-invite-title">
      <div className="festival-emblem" aria-hidden="true">⛩️</div>
      <p>しんわの ほこら</p>
      <h2 id="festival-invite-title">ひみつのおまつり<br/>しれん！</h2>
      <small>やく 2〜3ふん</small>
      <div className="festival-actions">
        <button type="button" className="festival-primary" onClick={start} autoFocus>ちょうせん する！</button>
        <button type="button" className="festival-secondary" onClick={defer}>あとで</button>
      </div>
    </section>
  </div>;
}

function useForeground() {
  const interrupted=useRef(document.hidden);
  useEffect(()=>{
    const skip=()=>{if(document.hidden)interrupted.current=true};
    document.addEventListener('visibilitychange',skip);
    return ()=>document.removeEventListener('visibilitychange',skip);
  },[]);
  return interrupted;
}
function Lanterns({done}:{done:(median:number|null)=>void}) {
  const [order]=useState(()=>{
    const positions=[0,1,2,3,4];
    for(let i=positions.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [positions[i],positions[j]]=[positions[j],positions[i]];
    }
    return positions;
  });
  const [count,setCount]=useState(0),[shown,setShown]=useState(false);
  const ready=useRef<number|undefined>(undefined), hits=useRef<(number|undefined)[]>([]);
  const interrupted=useForeground();
  const lastTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useEffect(()=>{
    if(count===5)return;
    const t=setTimeout(()=>setShown(true),count===0?420:250);
    return ()=>clearTimeout(t);
  },[count]);
  useEffect(()=>()=>clearTimeout(lastTimer.current),[]);
  useLayoutEffect(()=>{if(shown)ready.current=performance.now()},[shown]);
  function tap(keyboard=false){
    if(ready.current===undefined)return;
    hits.current.push(keyboard?undefined:validMs(performance.now()-ready.current));
    ready.current=undefined;setShown(false);setCount(hits.current.length);sfx.pop();
    if(hits.current.length!==5)return;
    const samples=hits.current.filter((v):v is number=>v!==undefined).sort((a,b)=>a-b);
    const middle=samples[2];
    lastTimer.current=setTimeout(()=>done(!interrupted.current&&samples.length===5&&middle>=150&&middle<=5000?middle:null),pulseMs);
  }
  const angle=(order[Math.min(count,4)]*Math.PI*2)/5-Math.PI/2;
  const position={left:(50+32*Math.cos(angle))+'%',top:(50+32*Math.sin(angle))+'%'};
  return <article className="festival-task" data-festival-task="lantern">
    <h2>ひかる ちょうちんを タッチ！</h2>
    <div className="festival-lantern-board">
      {shown&&<button type="button" style={position} className="festival-lantern" aria-label="ひかる ちょうちん"
        onPointerDown={e=>{if(e.isPrimary&&e.button===0)tap()}} onClick={e=>{if(e.detail===0)tap(true)}}>🏮</button>}
    </div>
    <div className="festival-lights" aria-hidden="true">
      {order.map((n,i)=><i key={n} data-lit={i<count||undefined}/>)}
    </div>
  </article>;
}

const colors=['#ad2874','#1265a7','#187457'];
function Emblem({tile}:{tile:Motif|null}){
  const body=tile?([
    <path key="leaf" d="M -9 6 Q -10 -8 10 -10 Q 12 3 0 10 Z"/>,
    <path key="kite" d="M -10 -8 H 10 V 0 L 0 10 L -10 0 Z"/>,
    <path key="blade" d="M -10 -9 H 0 L 10 1 V 9 H -10 Z"/>,
  ][tile.shape]):null;
  return <svg viewBox="0 0 84 72" className="festival-emblem-tile" aria-hidden="true">
    <rect x="2" y="2" width="80" height="68" rx="11" fill="#fff8df" stroke="#c9ae6c" strokeWidth="2"/>
    {tile?Array.from({length:tile.count},(_,i)=><g key={i}
      transform={`translate(${42+(i-(tile.count-1)/2)*23} 36) rotate(${tile.turn*90})`}
      fill={colors[tile.color]} stroke="#44384e" strokeWidth="1.2">{body}</g>)
      :<text x="42" y="49" textAnchor="middle" fontSize="38" fill="#664180">?</text>}
  </svg>;
}

function Paper({holes,folded=0}:{holes:readonly number[];folded?:0|1|2}){
  const cell=(n:number)=>[10+(n%4)*20,10+Math.floor(n/4)*20] as const;
  return <svg viewBox="0 0 80 80" className="festival-paper" aria-hidden="true">
    <rect x="2" y="2" width="76" height="76" rx="4" fill="#eedbf8" stroke="#744ca4" strokeWidth="2"/>
    {folded!==0&&<>
      <path d={folded===1?'M40 2 H78 V78 H40 Z':'M40 2 H78 V78 H2 V40 H40 Z'} fill="#d0bddb" opacity=".7"/>
      <path d={folded===1?'M40 0V80':'M40 0V80M0 40H80'} stroke="#744ca4" strokeWidth="2" strokeDasharray="4 3"/>
    </>}
    {holes.map(n=>{
      const [x,y]=cell(n);
      return <circle key={n} cx={x} cy={y} r="5" fill="#38225e"/>;
    })}
  </svg>;
}

function FoldModel({task}:{task:Extract<Task,{kind:'fold'}>}){
  return <div className="festival-fold-steps" aria-label={task.folds===1?'右半分を一回折る':'右半分を折り、下半分を折る'}>
    <div><Paper holes={[]}/><span aria-hidden="true">⬅ {task.folds===2?'⬆':''}</span></div>
    <b aria-hidden="true">›</b>
    <div><Paper holes={task.holes} folded={task.folds}/><span aria-hidden="true">✦</span></div>
    <b aria-hidden="true">›</b>
    <div className="festival-fold-blank" aria-hidden="true">?</div>
  </div>;
}

function Round({task,station,done}:{task:Task;station:number;done:(right:boolean,first?:number,solve?:number)=>void}){
  const memory=task.kind==='memory';
  const [phase,setPhase]=useState<'show'|'tap'|'firework'>(memory?'show':'tap');
  const [lit,setLit]=useState<number>();
  const [used,setUsed]=useState(0);
  const readyAt=useRef(0),firstAt=useRef<number|undefined>(undefined),taps=useRef<number[]>([]);
  const latched=useRef(false),pulse=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const interrupted=useForeground();
  useLayoutEffect(()=>{if(phase==='tap')readyAt.current=performance.now()},[phase]);
  useEffect(()=>{
    if(task.kind!=='memory')return;
    const timers:ReturnType<typeof setTimeout>[]=[];
    task.sequence.forEach((stone,i)=>{
      timers.push(setTimeout(()=>setLit(stone),400+i*630));
      timers.push(setTimeout(()=>setLit(undefined),850+i*630));
    });
    timers.push(setTimeout(()=>setPhase('tap'),400+task.sequence.length*630));
    return ()=>timers.forEach(clearTimeout);
  },[task]);
  useEffect(()=>()=>clearTimeout(pulse.current),[]);
  function mark(){
    if(phase==='tap'&&!latched.current)firstAt.current??=performance.now();
  }
  function choose(index:number){
    if(phase!=='tap'||latched.current)return;
    mark();
    let right:boolean;
    if(task.kind==='memory'){
      taps.current.push(index);
      setUsed(taps.current.length);
      if(taps.current.length<task.sequence.length){sfx.pop();return}
      right=reverseCorrect(task.sequence,taps.current);
    }else right=index===task.answer;
    const first=interrupted.current?undefined:validMs((firstAt.current??performance.now())-readyAt.current);
    const solve=interrupted.current?undefined:validMs(performance.now()-readyAt.current);
    latched.current=true;setPhase('firework');sfx.pop();
    pulse.current=setTimeout(()=>done(right,first,solve),pulseMs);
  }
  function buttons(options:readonly ReactNode[],labels?:string[]){
    return <div className="festival-options" style={{'--option-count':options.length} as CSSProperties}>
      {options.map((art,i)=><button key={i} type="button" data-festival-option={i} aria-label={labels?.[i]??(i+1)+'ばん'}
        disabled={phase!=='tap'} onPointerDown={mark} onClick={()=>choose(i)}>{art}</button>)}
    </div>;
  }
  return <article className="festival-task" data-festival-task={task.key}>
    <h2>{festivalStations[station]}</h2>
    {task.kind==='math'&&<>
      <div className="festival-equation">{task.equation}</div>
      {buttons(task.options,task.options.map(String))}
    </>}
    {task.kind==='matrix'&&<>
      <div className="festival-matrix" style={{gridTemplateColumns:'repeat('+task.width+', 1fr)'}} aria-label="つぎの もようは？">
        {task.tiles.map((tile,i)=><Emblem tile={tile} key={i}/>)}
      </div>
      {buttons(task.options.map((tile,i)=><Emblem tile={tile} key={i}/>))}
    </>}
    {task.kind==='fold'&&<>
      <FoldModel task={task}/>
      <p>ひらくと、どの もよう？</p>
      {buttons(task.options.map((holes,i)=><Paper holes={holes} key={i}/>))}
    </>}
    {task.kind==='memory'&&<>
      <p className="festival-memory-cue">{phase==='show'?'ひかる じゅんばんを みよう':'さかさまの じゅんばんで タッチ！'}</p>
      <div className="festival-memory" role="group" aria-label="ひかりの いし">
        {Array.from({length:6},(_,i)=><button key={i} type="button" aria-label={(i+1)+'ばんの いし'}
          data-festival-stone={i} data-rapid-tap data-lit={lit===i||undefined} disabled={phase!=='tap'} onPointerDown={mark} onClick={()=>choose(i)}>◆</button>)}
      </div>
      <div className="festival-lights" aria-hidden="true">{task.sequence.map((stone,i)=><i key={stone} data-lit={i<used||undefined}/>)}</div>
    </>}
    {phase==='firework'&&<div className="festival-burst" aria-label="はなび">✦</div>}
  </article>;
}

export function FestivalScreen(){
  const go=useGame(s=>s.go),form=useGame(s=>s.festivalForm)??forms[0];
  const finish=useGame(s=>s.finishFestival);
  const [save]=useState(()=>useGame.getState().save);
  const [task,setTask]=useState<Task>();
  const [phase,setPhase]=useState<'lantern'|'puzzle'|'finale'>('lantern');
  const [station,setStation]=useState(0),[reward,setReward]=useState(false);
  const [saveFailed,setSaveFailed]=useState(false);
  const items=useRef<ProbeItem[]>([]),motor=useRef<number|null>(null),session=useRef('');
  const epoch=save.familyResetEpoch;
  function startRound(index:number,matrixHit=false){
    setStation(index);setTask(festivalTask(save,form as Form,index,matrixHit));setPhase('puzzle');
  }
  function complete(){
    if(reward)return;
    session.current ||= newSession();
    const played={sessionId:session.current,day:dateOfFestival(festivalDay()),form,motorMs:motor.current,items:items.current};
    if(!finish(epoch,played)){setSaveFailed(true);return}
    setReward(true);setSaveFailed(false);sfx.fanfare(2);
  }
  function next(right:boolean,first?:number,solve?:number){
    if(!task)return;
    items.current.push(probeItem(form,task.key,right,first,solve));
    if(task.kind==='memory'){
      if(right&&task.sequence.length===3){setTask(memoryTask(form,4));return}
      if(right&&task.sequence.length===4){setTask(memoryTask(form,5));return}
      setPhase('finale');complete();return;
    }
    startRound(station+1,task.kind==='matrix'&&right);
  }
  function leave(){
    if(!reward)skipFestival(epoch,festivalDay());
    go('home');
  }
  return <section className="screen festival-screen" data-festival-phase={phase}>
    <header className="festival-head">
      <h1>⛩️ ひみつのおまつり</h1>
      {phase!=='finale'&&<button type="button" className="festival-secondary" onClick={leave}>もどる</button>}
    </header>
    <div className="festival-body">
      {phase==='lantern'&&<Lanterns done={value=>{motor.current=value;startRound(0)}}/>}
      {phase==='puzzle'&&task&&<Round key={task.key} {...{task,station,done:next}}/>}
      {phase==='finale'&&<article className="festival-task festival-finale">
        <div className="festival-prize" aria-hidden="true"><span>✦</span><MedalIcon size={90}/><span>✦</span></div>
        <h2>おまつり だいせいこう！</h2>
        {reward?<p>おまつりボーナス <strong>＋{festivalReward} メダル</strong></p>:
          saveFailed?<p role="status">もういちど ほぞん しよう。</p>:null}
        <div className="festival-actions">
          <button type="button" className="festival-primary" onClick={reward?leave:complete}>{reward?'ホームへ':'ほぞん'}</button>
          {!reward&&<button type="button" className="festival-secondary" onClick={leave}>もどる</button>}
        </div>
      </article>}
    </div>
  </section>;
}
