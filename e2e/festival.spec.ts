import {expect,test,type Locator,type Page} from '@playwright/test';
import {freshSave,type SaveData} from '../src/store/saveData';
import {festivalTask,memoryTask} from '../src/festival/tasks';
import {computeStage} from '../src/layout/stage';

const key='kakemon-phase0-save';
const date=(time:string)=>new Date('2028-06-15T'+time+'+09:00');
const seed=(total=10):SaveData=>({...freshSave(),partner:'fire',introDone:true,introDans:[1],bgmAsked:true,bgmOn:false,
  sfxOn:false,reducedFx:true,log:[{at:+date('06:00'),mode:'adventure',total,firstTry:3,medals:4,maxCombo:1,seconds:22}]});
async function click(node:Locator){
  await node.page().clock.runFor(180);
  await node.click();
}
async function home(page:Page,at:string,initial:SaveData){
  await page.addInitScript(({key,save})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({state:{save},version:1}));
  },{key,save:initial});
  const time=date(at);
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(+time+100));
  await page.goto('/');
  const entry=page.getByRole('button',{name:'つづきから',exact:true});
  await expect(entry).toBeVisible();
  await click(entry);
  await expect(page.locator('.home-screen')).toBeVisible();
}
const current=(page:Page)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!).state.save,key);
async function assertFits(locator:Locator){
  await expect.poll(()=>locator.evaluate(el=>{
    const css=getComputedStyle(el), r=el.getBoundingClientRect();
    return {fits:r.top>=-1&&r.bottom<=window.innerHeight+1&&r.left>=-1&&r.right<=window.innerWidth+1,
      clips:el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1, transform:css.transform};
  })).toEqual({fits:true,clips:false,transform:'none'});
}

test('19:29 invitation can be skipped for the rest of the JST day',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await home(page,'19:29:00',seed());
  const invite=page.getByRole('dialog',{name:/ひみつのおまつり/});
  await expect(invite).toBeVisible();
  const before=await current(page);
  await click(invite.getByRole('button',{name:'あとで'}));
  await expect(invite).toHaveCount(0);
  await expect(page.getByRole('button',{name:/ぼうけん/}).first()).toBeVisible();
  expect(await current(page)).toEqual(before);
  await page.reload();
  await click(page.getByRole('button',{name:'つづきから',exact:true}));
  await expect(invite).toHaveCount(0);
});

test('19:30 boundary and a new pilot do not show the invitation',async({page})=>{
  await home(page,'19:30:00',seed());
  await expect(page.locator('.festival-invite')).toHaveCount(0);
  await page.evaluate(({key,next})=>localStorage.setItem(key,JSON.stringify({state:{save:next},version:1})),{key,next:seed(0)});
  await page.clock.setSystemTime(date('10:00'));
  await page.reload();
  await click(page.getByRole('button',{name:'つづきから',exact:true}));
  await expect(page.locator('.festival-invite')).toHaveCount(0);
});

test('completes all stations, reverse spans 3–5 and earns 40 medals without altering battle learning',async({page})=>{
  const initial=seed();
  await home(page,'12:00',initial);
  const before=await current(page);
  await click(page.getByRole('button',{name:'ちょうせん する！'}));
  const festival=page.locator('.festival-screen');
  await expect(festival).toHaveAttribute('data-festival-phase','lantern');
  await assertFits(festival.locator('.festival-task'));
  for(let i=0;i<5;i++){
    await page.clock.runFor(i===0?650:490);
    const lantern=festival.getByRole('button',{name:'ひかる ちょうちん'});
    await expect(lantern).toBeVisible();
    await page.clock.runFor(220);
    await lantern.tap();
  }
  await page.clock.runFor(500);
  for(let step=0;step<5;step++){
    const task=festivalTask(initial,'A',step,true);
    if(task.kind==='memory')throw Error();
    await expect(festival.locator('.festival-task')).toHaveAttribute('data-festival-task',task.key);
    for(const [width,height] of [[390,844],[844,390],[1024,768]]){
      await page.setViewportSize({width,height});
      await page.clock.runFor(100);
      const fit=computeStage(width,height,undefined,48);
      await expect.poll(()=>page.locator('.stage').evaluate(el=>el.getBoundingClientRect().width)).toBeCloseTo(fit.w*fit.scale,1);
      await assertFits(festival.locator('.festival-task'));
      const item=festival.locator('[data-festival-option]').first();
      const first=await item.boundingBox();
      await page.clock.runFor(490);
      expect(await item.boundingBox()).toEqual(first);
    }
    const picked=step===0?(task.answer+1)%task.options.length:task.answer;
    await click(festival.locator('[data-festival-option="'+picked+'"]'));
    await expect(festival.getByLabel('はなび')).toBeVisible();
    await page.clock.runFor(520);
  }
  for(const length of [3,4,5] as const){
    const task=memoryTask('A',length);
    if(task.kind!=='memory')throw Error();
    await expect(festival.locator('.festival-task')).toHaveAttribute('data-festival-task','reverse'+length);
    await page.clock.runFor(480+630*length);
    for(const stone of [...task.sequence].reverse())await click(festival.locator('[data-festival-stone="'+stone+'"]'));
    await page.clock.runFor(520);
  }
  await expect(festival.getByText('＋40 メダル')).toBeVisible();
  await expect(festival.getByText(/年齢相当|学年相当|正答率|スコア|テスト|検査|ダメージ/)).toHaveCount(0);
  await assertFits(festival.locator('.festival-task'));
  const after=await current(page);
  for(const prop of ['zpd','masteryByDan','divMasteryByDan','personalTimes','log','sessionCount','advanced'])
    expect(after[prop]).toEqual(before[prop]);
  expect(after.medals).toBe(before.medals+40);
  const queue=await page.evaluate(()=>JSON.parse(localStorage.getItem('kake-cog-report-v1')!));
  expect(queue.probes).toHaveLength(1);
  expect(queue.probes[0].motorMs).toBeGreaterThanOrEqual(150);
  expect(queue.probes[0].items.map((i:{id:string})=>i.id)).toEqual([
    'A.inverseAdd','A.mentalStep','A.recallAdd','A.matrix1','A.fold2','A.reverse3','A.reverse4','A.reverse5',
  ]);
  expect(queue.probes[0].items[0].ind).toBe(0);
  await click(festival.getByRole('button',{name:'ホームへ'}));
  await expect(page.locator('.home-screen')).toBeVisible();
  await expect(page.locator('.festival-invite')).toHaveCount(0);
});
