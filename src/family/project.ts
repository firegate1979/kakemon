import { getOpLevel, getTrack } from '../engine/zpd';
import { freshSave, mergeSave, SAVE_VERSION, type SaveData } from '../store/saveData';
import { isSnapshot, isFormula, OPS, SNAPSHOT_MAX_BYTES, type Daily, type Finding, type Snapshot } from './schema';

export const localSaveKey='kakemon-phase0-save';
export const slot='kake' as const;
export type Slot=typeof slot;
const dans=Array.from({length:19},(_,i)=>i+1);
export const dayLabel=(dt:Date)=>[dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-');

/** Equal accuracy is not an ordering signal. Prefer more evidence, then stable ID. */
export function rankings(samples:Finding[],strong:boolean) {
  return samples.filter(s=>s.observed>=3 && (strong?2*s.independent>s.observed:2*s.independent<s.observed))
    .sort((a,b)=>(strong?-1:1)*(a.independent/a.observed-b.independent/b.observed) ||
      b.observed-a.observed || (a.id<b.id?-1:a.id>b.id?1:0)).slice(0,3);
}

export function projectFamily(save:SaveData, now=new Date()):Snapshot {
  const currentDan=save.currentDan;
  const days:Daily[]=Array.from({length:14},(_,i)=>{
    const day=dayLabel(new Date(now.getFullYear(),now.getMonth(),now.getDate()-13+i,12));
    const entry=save.zpd.days[day];
    return entry && entry.answered>0
      ? {day,independent:entry.independent,supported:entry.answered-entry.independent,observed:entry.answered}
      : {day,independent:null,supported:null,observed:null};
  });
  const snapshot:Snapshot={
    version:1,asOf:dayLabel(now),currentDan,
    islands:dans.map(dan=>({dan,unlocked:!!save.stages[dan]?.unlocked,cleared:!!save.stages[dan]?.bossDefeated})),
    heatmap:dans.flatMap(dan=>Array.from({length:9},(_,j)=>{
      const factor=j+1,f=save.masteryByDan[dan]?.[factor];
      // Legacy "correct" means first attempt, not independent: hints may have been seen.
      return {dan,factor,level:f?.level??0,firstTry:f?.correct??0,observed:f?.seen??0};
    })),
    ops:OPS.map(op=>{
      const symbol={add:'+',sub:'-',mul:'*',div:'/'}[op];
      const samples:Finding[]=[];
      for (const dan of op==='mul'?dans:[currentDan]) {
        const track=getTrack(save.zpd,op,dan);
        for (const [fact,n] of Object.entries(track.byFact)) {
          const id=fact.replace(':',symbol);
          if (isFormula(id,op)) samples.push({id,independent:n.independent,observed:n.answered});
        }
      }
      return {op,level:getOpLevel(save.zpd,op,currentDan),strengths:rankings(samples,true),gaps:rankings(samples,false)};
    }),days
  };
  if (!isSnapshot(snapshot) || new TextEncoder().encode(JSON.stringify(snapshot)).length>SNAPSHOT_MAX_BYTES)
    throw Error('Unsupported family projection');
  return snapshot;
}

/** Only inspect authoritative completed localStorage writes. Never upload defaults for a broken/future Save. */
export function committedSave(raw:string|null):SaveData {
  if (raw===null) return freshSave();
  const value=JSON.parse(raw);
  const s=value?.state?.save;
  if (value?.version!==1 || !s || typeof s!=='object' || Array.isArray(s) ||
       !Number.isSafeInteger(s.saveVersion) || s.saveVersion<1 || s.saveVersion>SAVE_VERSION ||
       !Array.isArray(s.log) || !Number.isSafeInteger(s.sessionCount) || !s.masteryByDan)
    throw Error('Unavailable saved game');
  return mergeSave(s);
}
