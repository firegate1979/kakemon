// @vitest-environment jsdom
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
import { useGame } from './gameStore';
import { freshSave } from './saveData';
const store=()=>useGame.getState(), key='kakemon-phase0-save';
const setup=()=>{
  const s=freshSave();
  s.partner='fire';s.introDans=[1,5];s.medals=81;s.dice=2;s.stages[5]={unlocked:true,bossDefeated:true,bossUnlocked:true,sugorokuNode:'n14',wall3:true,wall6:true,bossMarks:2,sugorokuClaimed:['n1']};
  useGame.setState({save:s,screen:'home',replay:null});
};
beforeEach(setup);
afterEach(()=>vi.restoreAllMocks());
describe('restore safe boundary and optional replay',()=>{
  it('one durable write contains destination and receipt; reload retry does not move or duplicate',async()=>{
    const save=store().save,setItem=vi.spyOn(Storage.prototype,'setItem');
    expect(store().applyIslandCommand(5,'id-1')).toBe('applied');
    expect(setItem).toHaveBeenCalledTimes(1);
    const persisted=JSON.parse(localStorage.getItem(key)!);
    expect(persisted.state.save).toEqual({...save,currentDan:5,islandCommandReceipts:['id-1']});
    expect(store().screen).toBe('quest'); expect(store().replay).toBe(null);
    await useGame.persist.rehydrate();
    expect(store().applyIslandCommand(5,'id-1')).toBe('duplicate');
    expect(setItem).toHaveBeenCalledTimes(1);
  });
  it('no write in battle, on locked island, malformed target, or failed durable commit',()=>{
    const s=store().save;
    useGame.setState({screen:'battle'});
    expect(store().applyIslandCommand(5,'b')).toBe('deferred');
    useGame.setState({screen:'home'});
    expect(store().applyIslandCommand(9,'c')).toBe('locked');
    expect(store().applyIslandCommand(5,'')).toBe('invalid');
    vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('QuotaExceededError');});
    expect(store().applyIslandCommand(5,'d')).toBe('storage-error');
    expect(store().save).toBe(s); expect(store().screen).toBe('home');
  });
  it('local replay starts at n0 on a cleared island and never touches a single main-save field',()=>{
    const before=store().save;
    expect(store().startIslandReplay(1)).toBe(false);
    expect(store().startIslandReplay(5)).toBe(true);
    expect(store().replay?.node).toBe('n0');
    expect(store().save.currentDan).toBe(1);
    const visited:string[]=[],types=new Set<string>();
    const rng=vi.spyOn(Math,'random');
    let n=0;
    while(!store().replay!.done && n++<100) {
      const p=store().replay!;
      visited.push(p.node);types.add(p.question.op??'mul');
      const invalid=p.question.choices.find(n=>n!==p.question.answer)!;
      store().answerReplay(p.turn,invalid,'bold');
      expect(store().replay).toMatchObject({node:p.node,missed:true});
      rng.mockReturnValueOnce(.95);
      store().answerReplay(p.turn,p.question.answer,'bold');
      const changed=store().replay;
      store().answerReplay(p.turn,p.question.answer,'bold'); // double-tap a stale card
      expect(store().replay).toBe(changed);
      expect(store().save).toBe(before);
    }
    expect(store().replay?.done).toBe(true);
    expect(visited).toEqual(expect.arrayContaining(['n0','n5','n10','n14']));
    expect(types).toEqual(new Set(['mul','add','sub'])); // unearned division excluded
    store().go('map');expect(store().replay).toBe(null);expect(store().save).toBe(before);
  });
  it('restoring or clearing a save invalidates the old family generation, never inherits a backup receipt',()=>{
    const original={...store().save,familyResetEpoch:500,islandCommandReceipts:['old']};
    store().importSave(original);
    expect(store().save).toMatchObject({islandCommandReceipts:[],familyResetEpoch:1});
    store().resetAll();expect(store().save.familyResetEpoch).toBe(2);
    store().startNewGame();expect(store().save.familyResetEpoch).toBe(3);
  });
});
