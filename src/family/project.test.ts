import { describe,expect,it } from 'vitest';
import { freshSave, SAVE_VERSION } from '../store/saveData';
import { getTrack } from '../engine/zpd';
import { committedSave, projectFamily, rankings } from './project';
import { isFormula, isSnapshot, type Finding } from './schema';

const date=new Date(2028,2,3,12);
describe('family projection only',()=>{
  it('exports 171 numeric cells, four actual track levels, bounded formula evidence, and gaps as null',()=>{
    const s=freshSave();
    s.masteryByDan[1][3]={seen:4,correct:3,wrong:1,level:1,levelSession:1};
    s.zpd.days['2028-02-29']={answered:5,independent:3,ops:{}};
    const t=getTrack(s.zpd,'add');
    t.byFact={'8:7':{answered:4,independent:3},'9:9':{answered:3,independent:0},'3:3':{answered:2,independent:2},'PRIVATE':{answered:5,independent:5}};
    Object.assign(s,{nickname:'SECRET_CUSTOMER',events:['PRIVATE_TOKEN']});
    const before=JSON.stringify(s),p=projectFamily(s,date),serialized=JSON.stringify(p);
    expect(isSnapshot(p)).toBe(true); expect(p.heatmap).toHaveLength(171);
    expect(p.ops[0]).toMatchObject({strengths:[{id:'8+7',independent:3,observed:4}],gaps:[{id:'9+9',independent:0,observed:3}]});
    expect(p.heatmap[2]).toEqual({dan:1,factor:3,level:1,firstTry:3,observed:4});
    expect(p.days[10]).toEqual({day:'2028-02-29',observed:5,independent:3,supported:2});
    expect(p.days.at(-1)?.observed).toBeNull();
    expect(serialized).not.toMatch(/SECRET|PRIVATE|nickname|events|window|byFact|sessionCount|levelSession|collection|answer"/);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('rank cutoffs do not invent a strength/weakness; ties favor larger n then stable formula',()=>{
    const samples:Finding[]=[['9+1',1,1],['2+2',2,4],['8+8',3,3],['1+1',6,6],['2+1',0,3],['1+2',0,4],['9+9',1,8]]
      .map(([id,independent,observed])=>({id:id as string,independent:Number(independent),observed:Number(observed)}));
    expect(rankings(samples,true).map(f=>f.id)).toEqual(['1+1','8+8']);
    expect(rankings(samples,false).map(f=>f.id)).toEqual(['1+2','2+1','9+9']);
  });
  it('rejects unknown shape, wrong operator, invalid bounds or dates and oversharing',()=>{
    const p=projectFamily(freshSave(),date);
    for(const bad of [{...p,name:'x'},{...p,days:p.days.slice(1)},{...p,asOf:'2028-02-30'},{...p,heatmap:[{...p.heatmap[0],raw:'x'},...p.heatmap.slice(1)]}])
      expect(isSnapshot(bad)).toBe(false);
    for (const [id,op] of [['8+7','sub'],['3/0','div'],['19*10','mul'],['2/3','div'],['199+99','add'],['text','add'],['5+1\n','add']] as const)
      expect(isFormula(id,op)).toBe(false);
  });
  it('rejects empty, damaged and future persisted saves rather than projecting false zeroes',()=>{
    expect(()=>committedSave('{}')).toThrow();
    expect(()=>committedSave(JSON.stringify({version:1,state:{save:{...freshSave(),saveVersion:SAVE_VERSION+1}}}))).toThrow();
    expect(committedSave(JSON.stringify({version:1,state:{save:freshSave()}})).sessionCount).toBe(0);
  });
});
