import type {CloudSave} from '../cloud/client';
import type {Question} from '../engine/types';
import type {CogReport,Probe,Telemetry} from './anchors';
import {firstObservation} from './observations';

const storageKey='kake-cog-report-v1';
type Queue = {epoch:number; skipped?:number; probes:Probe[]; device?:string; ack?:number; telemetry?:Telemetry};
const empty=(epoch:number):Queue=>({epoch,probes:[]});
function read():Queue|undefined {
  try {
    const data=JSON.parse(localStorage.getItem(storageKey)??'null') as Queue|null;
    if(data&&Number.isSafeInteger(data.epoch)&&Array.isArray(data.probes)) return data;
  } catch { /* Local play is always available. */ }
}
function write(data:Queue) {
  try { localStorage.setItem(storageKey,JSON.stringify(data));return true; }
  catch { return false; }
}
function current(epoch:number) {
  const data=read();
  return data?.epoch===epoch?data:empty(epoch);
}
export const skippedFestival=(epoch:number)=>current(epoch).skipped;
export const skipFestival=(epoch:number,day:number)=>write({...current(epoch),skipped:day});
export function queueFestival(epoch:number,probe:Probe) {
  const state=current(epoch);
  if(state.probes.some(p=>p.sessionId===probe.sessionId))return;
  write({...state,probes:[...state.probes.slice(-23),probe]});
}

export function observeBattleAnswer(epoch:number,q:Question,chosen:number,elapsedMs:number|undefined) {
  if (q.bridge) return;
  const {opportunities,error,group,logTime}=firstObservation(q,chosen,elapsedMs);
  if(!opportunities.size&&logTime===undefined)return;
  const state=current(epoch);
  const t:Telemetry={seq:state.telemetry?.seq??0,errors:{...state.telemetry?.errors},rt:{...state.telemetry?.rt}};
  for(const key of opportunities){
    const row=t.errors[key]??{n:0,opp:0};
    if(row.opp<1_000_000)t.errors[key]={n:row.n+Number(error===key),opp:row.opp+1};
  }
  if(group&&logTime!==undefined){
    const row=t.rt[group]??{n:0,logSum:0,logSqSum:0};
    if(row.n<1_000_000)t.rt[group]={n:row.n+1,logSum:row.logSum+logTime,logSqSum:row.logSqSum+logTime**2};
  }
  t.seq=Math.max(t.seq+1,Date.now());
  if(new TextEncoder().encode(JSON.stringify(t)).length<=4096)write({...state,telemetry:t});
}

let flushing=false;
export async function flushFestivalReports(cloud:CloudSave) {
  if(flushing)return;
  flushing=true;
  try {
    for(let i=0;i<24;i++){
      let sent:CogReport|undefined;
      const outcome=await cloud.sendCogReport(device=>{
        const state=read();
        if(!state)return;
        if(state.device&&state.device!==device){
          // The previous credential's cumulative snapshot is already counted independently.
          state.telemetry=undefined;state.ack=undefined;
          if(!write({...state,device}))return;
        }
        const probe=state.probes[0];
        const telemetry=state.telemetry?.seq!==state.ack?state.telemetry:undefined;
        if(!probe&&!telemetry)return;
        if(!write({...state,device}))return;
        sent={slot:'kake',resetEpoch:state.epoch,probe,telemetry};
        return sent;
      });
      if(!outcome||!sent)break;
      const state=read();
      if(!state||state.epoch!==sent.resetEpoch)break;
      if(outcome==='superseded'){
        write(empty(state.epoch));break;
      }
      const sessionId=sent.probe?.sessionId;
      if(!write({...state,probes:state.probes.filter(p=>p.sessionId!==sessionId),ack:sent.telemetry?.seq??state.ack}))break;
    }
  } finally {flushing=false}
}
