import { describe,expect,it } from 'vitest';
import { makeDivisionQuestions } from './division';
import { freshZpd, cleanZpd, getTrack, getOpLevel, recordZpd, setZpdFixed, tagZpd, inverseMul, shownChoice } from './zpd';
import { makeQuestion } from './questions';
import { seededRng } from './rng';
import { buildAdventure } from './session';
import { freshSave, mergeSave } from '../store/saveData';
import { sansuQuestion } from './sansu';
import type { Question, QuestionResult } from './types';
const day='2026-12-01',rng=seededRng(987);
const good=(q:Question):QuestionResult=>({op:q.op,b:q.b,firstTryCorrect:true,usedHint:false,elapsedMs:25000});
const trial=(z:ReturnType<typeof freshZpd>, facts:number[], misses=0, hint=false, op:'add'|'sub'='add')=>{
  const qs=facts.map(f=>tagZpd(sansuQuestion(op,getOpLevel(z,op),op==='add'?1:9,f,rng),z));
  return recordZpd(z,qs,qs.map((q,i)=>({...good(q),firstTryCorrect:hint||i>=misses,usedHint:hint&&i<misses})),day);
};
describe('four-operation evidence and difficulty',()=>{
  it('requires 7/8 unassisted, three distinct successes and two occasions; speed cannot block promotion',()=>{
    const start=trial(freshZpd(),[1,2,3,4]);
    expect(getOpLevel(trial(start,[1,2,3,4],2),'add')).toBe(0);
    expect(getOpLevel(trial(start,[1,2,3,4],1),'add')).toBe(1);
    expect(getOpLevel(trial(freshZpd(),[1,2,3,4,5,6,7,8]),'add')).toBe(0);
    expect(getOpLevel(trial(trial(freshZpd(),[1,2,1,2]),[2,1,2,1]),'add')).toBe(0);
  });
  it('hints do not count as independent; 3/4 down one band with a three-item cooldown; skills do not leak',()=>{
    const up=trial(trial(freshZpd(),[1,2,3,4]),[1,2,3,4]);
    expect(getTrack(up,'add')).toMatchObject({auto:1,cooldown:3,answered:8,independent:8});
    const cooled=trial(up,[1,1,1],3,true);
    expect(getTrack(cooled,'add')).toMatchObject({auto:1,cooldown:0,independent:8});
    const down=trial(cooled,[1]);
    expect(getTrack(down,'add')).toMatchObject({auto:0,cooldown:3});
    expect(getTrack(down,'sub').answered).toBe(0);
  });
  it('fixed changes delivery but freezes auto evidence; includes attempts by level, fact and day',()=>{
    let z=setZpdFixed(freshZpd(),'sub',4);
    z=trial(z,[1,2,3,4],2,true,'sub');
    expect(getTrack(z,'sub')).toMatchObject({auto:0,fixed:4,window:[],answered:4,independent:2,byLevel:{4:{answered:4,independent:2}},byFact:{'9:1':{answered:1,independent:0}}});
    expect(z.days[day].ops.sub).toEqual({answered:4,independent:2});
    expect(getOpLevel(setZpdFixed(z,'sub',null),'sub')).toBe(0);
    expect(cleanZpd(JSON.parse(JSON.stringify(z)),0,null)).toEqual(z);
  });
  it('tracks multiplication per dan; reversible inverse presentation preserves products, damage inputs and valid displayed choices',()=>{
    const z=setZpdFixed(freshZpd(),'mul',3,13);
    const q=tagZpd(makeQuestion(4,3,rng,13),z);
    expect(inverseMul(q)).toBe(true);
    expect([q.a,q.b,q.answer,shownChoice(q,q.answer)]).toEqual([13,4,52,4]);
    expect(new Set(q.choices.map(v=>shownChoice(q,v))).size).toBe(q.choices.length);
    const bad=tagZpd({...makeQuestion(4,3,rng,13),choices:[52,53,54]},z);
    expect(inverseMul(bad)).toBe(false);expect(bad.zpdLevel).toBeUndefined();
    const after=recordZpd(z,[q],[good(q)],day);
    expect(getTrack(after,'mul',13).answered).toBe(1);
    expect(getTrack(after,'mul',12).answered).toBe(0);
    expect(getTrack(after,'div').answered).toBe(0);
  });
  it('old combined history seeds levels, not evidence; main adventure uses independent levels',()=>{
    const saved=freshSave();
    const {zpd, ...old}=saved;
    const s=mergeSave({...old,saveVersion:12,sansu:{level:3,recent:[true],atLevel:[]},fixedSansuLevel:2});
    expect(getTrack(s.zpd,'add')).toMatchObject({auto:3,fixed:2,answered:0});
    const levels=setZpdFixed(setZpdFixed(zpd,'sub',4),'add',1);
    const plan=buildAdventure(saved.masteryByDan[1],rng,{dan:1,firstAdventure:false,sansu:{mode:'normal',progress:saved.sansu,mix:'generous'},zpd:levels});
    expect(plan.questions.filter(q=>q.op==='sub').map(q=>q.level)).toEqual([4,4]);
    expect(plan.questions.filter(q=>q.op==='add').map(q=>q.level)).toEqual([1,1]);
  });
  it('division plans stay within the earned pool, increase complexity by band, and never create a zero divisor or duplicate answer',()=>{
    const source={dans:[2,5,8],mastery:{}};
    const early=makeDivisionQuestions(source,100,rng,0);
    const later=makeDivisionQuestions(source,100,rng,2);
    expect(early.every(q=>[2,5].includes(q.b)&&q.answer<=5)).toBe(true);
    expect(later.some(q=>q.b===8 && q.answer===9)).toBe(true);
    for(const q of [...early,...later]) {
      expect(q.a/q.b).toBe(q.answer); expect(q.choices.filter(c=>c===q.answer)).toHaveLength(1);
      expect(new Set(q.choices).size).toBe(q.choices.length);
    }
  });
  it('removes invalid or more than 128 per-track recent formula keys and retains only valid observations',()=>{
    const t=freshZpd();
    t.tracks.add.byFact=Object.fromEntries(Array.from({length:132},(_,i)=>[(i+1)+':1',{answered:4,independent:8}]));
    t.tracks.add.byFact.bad={answered:99,independent:99};
    const out=cleanZpd(t,0,null);
    expect(Object.keys(out.tracks.add.byFact)).toHaveLength(128);
    expect(out.tracks.add.byFact.bad).toBeUndefined();
    expect(out.tracks.add.byFact['132:1']).toEqual({answered:4,independent:4});
  });
});
