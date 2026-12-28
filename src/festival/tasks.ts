import {isGraduated} from '../engine/challenge';
import {getOpLevel,getTrack} from '../engine/zpd';
import type {SaveData} from '../store/saveData';
import {forms,type Form,type ProbeKey} from './anchors';

export type Motif = {shape:number; color:number; count:number; turn:number};
export type Task =
  | {kind:'math'; key:ProbeKey; equation:string; options:number[]; answer:number}
  | {kind:'matrix'; key:'matrix1'|'matrix2'; width:number; tiles:(Motif|null)[]; options:Motif[]; answer:number}
  | {kind:'fold'; key:'fold1'|'fold2'; folds:1|2; holes:number[]; options:number[][]; answer:number}
  | {kind:'memory'; key:'reverse3'|'reverse4'|'reverse5'; sequence:number[]};

export const festivalStations=['逆算の門','おつりの屋台','おぼえた式','ほこらの紋章','おりがみ花火','光の石'] as const;

function choices<T>(form:Form,correct:T,wrongs:T[],step:number) {
  const answer=(forms.indexOf(form)+step)%(wrongs.length+1);
  const options=[...wrongs];
  options.splice(answer,0,correct);
  return {options,answer};
}
const addLevel=(save:SaveData)=>Math.max(getOpLevel(save.zpd,'add'),getOpLevel(save.zpd,'sub'));
const proficient=(tracks:SaveData['zpd']['tracks'],key:string,level:number)=>{
  const c=tracks[key]?.byLevel[level as 0|1|2|3|4|5];
  return !!c&&c.answered>=5&&c.independent/c.answered>=0.7;
};

function math(form:Form,step:number,key:ProbeKey,equation:string,value:number,wrongs:number[]):Task {
  return {kind:'math',key,equation,...choices(form,value,wrongs,step)};
}

export function mathTask(save:SaveData,form:Form,step:number):Task {
  const i=forms.indexOf(form);
  const level=addLevel(save);
  const division=proficient(save.zpd.tracks,'div',2)||getOpLevel(save.zpd,'div')>=2;
  const familiar=(dan:number)=>isGraduated(save,dan)||proficient(save.zpd.tracks,'mul:'+dan,2)||
    Object.values(save.masteryByDan[dan]??{}).filter(f=>f.level===2).length>=3;
  const early=[2,3,4,5].filter(familiar), late=[6,7,8,9].filter(familiar);
  if(step===0){
    if(division){
      const [b,c]=[[7,6],[6,8],[9,7]][i], value=b*c;
      return math(form,0,'inverseDiv','□ ÷ '+b+' = '+c,value,[value-b,value+b]);
    }
    if(early.length||late.length){
      const known=[...late,...early];
      const dan=known[i%known.length], factor=[7,4,8][i];
      return math(form,0,'inverseMul','□ × '+dan+' = '+dan*factor,factor,[factor-1,factor+1]);
    }
    const [b,c]=[[4,11],[5,13],[6,14]][i];
    return math(form,0,'inverseAdd','□ + '+b+' = '+c,c-b,[c-b-1,c-b+1]);
  }
  if(step===1){
    if(Object.values(save.advanced.m3).filter(f=>f.level>=1).length>=6){
      const [a,b]=[[14,13],[16,14],[17,15]][i], value=(a%10)*(b%10);
      return math(form,1,'mentalGift',a+' × '+b+' = '+((a+b%10)*10)+' + □',value,[value+10,value-(b%10)]);
    }
    if(level>=5||Object.values(save.advanced.d3).filter(f=>f.level>=1).length>=6){
      const [a,b]=[[36,17],[47,18],[28,35]][i], value=100-a-b;
      return math(form,1,'mentalChange','100 − ('+a+' + '+b+')',value,[value-10,value+10]);
    }
    if(level>=3){
      const [a,b,c]=[[56,27,4],[37,48,6],[68,25,2]][i], value=a+b-c;
      return math(form,1,'mentalCarry',a+' + '+b+' − '+c,value,[value-10,value+c]);
    }
    const [a,b,c]=[[8,7,2],[9,6,3],[7,8,4]][i], value=a+b-c;
    return math(form,1,'mentalStep',a+' + '+b+' − '+c,value,[value-1,value+c]);
  }
  if(division){
    const [a,b]=[[8,4],[7,6],[9,5]][i], value=a;
    return math(form,2,'recallDiv',a*b+' ÷ '+b+' = □',value,[value-1,value+1]);
  }
  if(early.length||late.length){
    const pool=late.length?late:early, dan=pool[i%pool.length];
    const facts=Object.entries(save.masteryByDan[dan]??{}).filter(([,f])=>f.level===2).map(([b])=>Number(b));
    const factor=facts.length?facts[i%facts.length]:[7,6,8][i], value=dan*factor;
    return math(form,2,late.length?'recallLarge':'recallSmall',factor+' × '+dan+' = □',value,[value-dan,value+dan]);
  }
  const [a,b]=[[7,3],[8,2],[6,4]][i];
  return math(form,2,'recallAdd',a+' + □ = 10',b,[b-1,b+1]);
}

export function matrixTask(form:Form,hard:boolean):Task {
  const f=forms.indexOf(form), width=hard?3:2;
  const tile=(r:number,c:number):Motif=>({shape:(r+f)%3,color:(f+c)%3,count:hard?r+1:c+1,turn:hard?(c+f)%4:0});
  const tiles:Array<Motif|null>=Array.from({length:width**2},(_,i)=>tile(Math.floor(i/width),i%width));
  const correct=tiles[tiles.length-1]!;
  tiles[tiles.length-1]=null;
  return {kind:'matrix',key:hard?'matrix2':'matrix1',width,tiles,...choices(form,correct,[
    {...correct,shape:(correct.shape+1)%3},{...correct,color:(correct.color+1)%3},
    hard?{...correct,turn:(correct.turn+1)%4}:{...correct,count:1},
  ],3)};
}

export function foldTask(form:Form,hard:boolean):Task {
  const f=forms.indexOf(form);
  const holes=hard?[[0,5],[1,4],[0,4]][f]:[[4,9],[0,13],[1,8]][f];
  const horizontal=(cells:number[])=>cells.map(n=>Math.floor(n/4)*4+3-n%4);
  const vertical=(cells:number[])=>cells.map(n=>(3-Math.floor(n/4))*4+n%4);
  const union=(...cells:number[][])=>[...new Set(cells.flat())].sort((a,b)=>a-b);
  const open=union(holes,horizontal(holes));
  const correct=hard?union(open,vertical(open)):open;
  // Keep the same number of holes in the pictures; counting alone cannot solve it.
  const wrongs=hard?[union(holes,vertical(holes),horizontal(holes),vertical(horizontal([holes[0]])),
      vertical(horizontal([holes[1]===4?5:4]))),
    correct.map(n=>(n+4)%16).sort((a,b)=>a-b),
    union([1,5],horizontal([1,5]),vertical([1,5]),vertical(horizontal([1,5])))]:[
    union(holes,holes.map(n=>((Math.floor(n/4)+1)%4)*4+(3-n%4))),
    union(holes,holes.map(n=>((Math.floor(n/4)+2)%4)*4+(3-n%4))),
    union(holes,holes.map(n=>((Math.floor(n/4)+3)%4)*4+(3-n%4))),
  ];
  // Deduplicate patterns for symmetries in the two-fold examples.
  const seen=new Set([correct.join(',')]), distinct:number[][]=[];
  for(const candidate of wrongs){
    const key=candidate.join(',');
    if(candidate.length===correct.length&&!seen.has(key)){seen.add(key);distinct.push(candidate)}
  }
  for(let index=0;distinct.length<3&&index<correct.length;index++){
    const vacant=Array.from({length:16},(_,j)=>j).find(j=>!correct.includes(j))!;
    const changed=correct.map((n,j)=>j===index?vacant:n).sort((a,b)=>a-b);
    if(!seen.has(changed.join(','))){seen.add(changed.join(','));distinct.push(changed)}
  }
  return {kind:'fold',key:hard?'fold2':'fold1',folds:hard?2:1,holes,...choices(form,correct,distinct,4)};
}

const flashes=[[0,4,2,5,1],[3,1,5,0,4],[2,5,0,4,3]];
export function memoryTask(form:Form,length:3|4|5):Task {
  return {kind:'memory',key:`reverse${length}`,sequence:flashes[forms.indexOf(form)].slice(0,length)};
}
export const reverseCorrect=(sequence:readonly number[],taps:readonly number[])=>sequence.length===taps.length&&
  sequence.every((n,i)=>n===taps[taps.length-1-i]);
export function festivalTask(save:SaveData,form:Form,index:number,matrixHit:boolean):Task {
  if(index<=2)return mathTask(save,form,index);
  if(index===3)return matrixTask(form,addLevel(save)>=4||getTrack(save.zpd,'div').answered>=30);
  if(index===4)return foldTask(form,matrixHit);
  return memoryTask(form,3);
}
