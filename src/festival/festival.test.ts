// @vitest-environment jsdom
import {beforeEach,describe,expect,it} from 'vitest';
import type {CloudSave} from '../cloud/client';
import {omiyageQuestion,correctChoice} from '../engine/advanced';
import type {Question} from '../engine/types';
import {freshSave,mergeSave} from '../store/saveData';
import {forms,probeItem,type CogReport} from './anchors';
import {errorFor,firstObservation,rtGroup} from './observations';
import {flushFestivalReports,observeBattleAnswer,queueFestival,skipFestival,skippedFestival} from './reportQueue';
import {festivalDay,festivalOffer} from './schedule';
import {festivalTask,foldTask,mathTask,matrixTask,memoryTask,reverseCorrect} from './tasks';

const date=(day:number,at:string)=>Date.parse('2028-06-'+String(day).padStart(2,'0')+'T'+at+'+09:00');
const seed=()=>({...freshSave(),partner:'fire' as const,log:[{at:date(1,'12:00'),mode:'adventure' as const,total:10,firstTry:4,medals:1,maxCombo:1,seconds:42}]});
beforeEach(()=>localStorage.clear());

describe('festival invitation and prompts',()=>{
  it('uses the JST day, ten regular answers and a 14-day interval',()=>{
    const save=seed();
    expect(festivalOffer(save,undefined,date(15,'05:59'))).toBeUndefined();
    expect(festivalOffer(save,undefined,date(15,'06:00'))).toBe('A');
    expect(festivalOffer(save,undefined,date(15,'19:29'))).toBe('A');
    expect(festivalOffer(save,undefined,date(15,'19:30'))).toBeUndefined();
    expect(festivalOffer({...save,log:[{...save.log[0],total:9}]},undefined,date(15,'11:00'))).toBeUndefined();
    expect(festivalOffer({...save,log:[{...save.log[0],temple:true}]},undefined,date(15,'11:00'))).toBeUndefined();
    const recorded=mergeSave({...save,festivalReceipt:{day:festivalDay(date(1,'11:00')),cycle:1}});
    expect(festivalOffer(recorded,undefined,date(14,'11:00'))).toBeUndefined();
    expect(festivalOffer(recorded,undefined,date(15,'11:00'))).toBe('B');
    skipFestival(0,festivalDay(date(15,'11:00')));
    expect(festivalOffer(recorded,skippedFestival(0),date(15,'12:00'))).toBeUndefined();
    expect(festivalOffer(recorded,skippedFestival(0),date(16,'12:00'))).toBe('B');
    expect(skippedFestival(1)).toBeUndefined();
  });
  it('chooses adaptive arithmetic, visual puzzle difficulty and correct reverse order',()=>{
    const early=seed();
    const advanced={...early,zpd:{...early.zpd,tracks:{...early.zpd.tracks,
      add:{...early.zpd.tracks.add,auto:5 as const},
      div:{...early.zpd.tracks.add,auto:2 as const}}}};
    expect([0,1,2].map(step=>mathTask(early,'A',step).key)).toEqual(['inverseAdd','mentalStep','recallAdd']);
    expect([0,1,2].map(step=>mathTask(advanced,'A',step).key)).toEqual(['inverseDiv','mentalChange','recallDiv']);
    expect(festivalTask(advanced,'A',3,false).key).toBe('matrix2');
    expect(festivalTask(early,'A',4,false).key).toBe('fold1');
    expect(festivalTask(early,'A',4,true).key).toBe('fold2');
    for(const form of forms){
      for(const task of [matrixTask(form,false),matrixTask(form,true),foldTask(form,false),foldTask(form,true)]){
        if(task.kind==='memory')throw Error();
        expect(task.options).toHaveLength(4);
        expect(new Set(task.options.map(o=>JSON.stringify(o))).size).toBe(4);
        expect(probeItem(form,task.key,true).guess).toBe(.25);
        if(task.kind==='fold')expect(new Set(task.options.map(o=>o.length)).size).toBe(1);
      }
      for(const span of [3,4,5] as const){
        const task=memoryTask(form,span);
        if(task.kind!=='memory')throw Error();
        expect(reverseCorrect(task.sequence,[...task.sequence].reverse())).toBe(true);
        expect(reverseCorrect(task.sequence,task.sequence)).toBe(false);
        expect(probeItem(form,task.key,true).guess).toBe(.08);
      }
    }
  });
});

describe('first-answer telemetry',()=>{
  it('classifies the offered arithmetic errors and respects timing bounds',()=>{
    const add:Question={op:'add',a:28,b:17,answer:45,level:4,choices:[45,35,44]};
    expect(errorFor(add,35)).toBe('regroupCarry10');
    expect(errorFor(add,44)).toBe('offByOne');
    expect(errorFor({op:'mul',a:7,b:3,answer:21,choices:[21,28,24]},28)).toBe('tableNeighbor');
    expect(errorFor(omiyageQuestion(14,13,()=>.5),170)).toBe('partialStepDrop');
    expect(errorFor({op:'div',a:17,b:5,answer:3,remainder:2,choices:[32,23,33]},23)).toBe('opOrRemainderErr');
    expect(errorFor({op:'sub',a:16,b:8,answer:8,choices:[8,24,9]},24)).toBe('opOrRemainderErr');
    expect(firstObservation(add,35,700)).toMatchObject({error:'regroupCarry10',logTime:undefined});
    expect(firstObservation(add,45,249).logTime).toBeUndefined();
    expect(firstObservation(add,45,30001).logTime).toBeUndefined();
    expect(firstObservation(add,45,700).logTime).toBeCloseTo(Math.log(700));
    expect(rtGroup(add)).toBe('s4');
    expect([1,2,5,6,9,10,11,19].map(a=>rtGroup({a,b:3,answer:a*3,choices:[]})))
      .toEqual(['kukuBase','kukuSmall','kukuSmall','kukuLarge','kukuLarge','kukuBase','continent','continent']);
  });
  it('retries the same probe and cumulative statistics independently of the save',async()=>{
    const probe={sessionId:'a'.repeat(32),day:'2028-06-15',form:'A' as const,motorMs:420,
      items:[probeItem('A','matrix1',false,350,500)]};
    const q:Question={op:'add',a:28,b:17,answer:45,level:4,choices:[45,35,44]};
    observeBattleAnswer(0,q,35,600);
    observeBattleAnswer(0,q,correctChoice(q),900);
    queueFestival(0,probe);
    queueFestival(0,probe);
    const sent:CogReport[]=[];
    let online=false;
    const cloud={sendCogReport(make:(device:string)=>CogReport|undefined){
      const data=make('fixture');
      if(data)sent.push(data);
      return Promise.resolve(data&&online?'accepted':undefined);
    }} as CloudSave;
    await flushFestivalReports(cloud);
    online=true;
    await flushFestivalReports(cloud);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toEqual(sent[1]);
    expect(sent[1].probe).toEqual(probe);
    expect(sent[1].telemetry?.errors.regroupCarry10).toEqual({n:1,opp:2});
    const rt=sent[1].telemetry?.rt.s4;
    expect(rt).toEqual({n:1,logSum:Math.log(900),logSqSum:Math.log(900)**2});
    await flushFestivalReports(cloud);
    expect(sent).toHaveLength(2);
    expect(localStorage.getItem('kakemon-phase0-save')).toBeNull();
  });
});
