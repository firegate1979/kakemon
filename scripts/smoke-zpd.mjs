// Standalone local UI smoke: start Vite, then set BASE_URL and optionally CHROMIUM_BIN.
// Only synthetic fixtures on loopback; no external services, user profiles or deploy.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base=new URL(process.env.BASE_URL || 'http://127.0.0.1:5173/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const browser=await chromium.launch({
  ...(process.env.CHROMIUM_BIN ? {executablePath:process.env.CHROMIUM_BIN} : {}),args:['--no-sandbox']
});
try {
 for(const [width,height] of [[390,844],[1024,768]]) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  await page.route('**/*',route=>new URL(route.request().url()).origin===base.origin ? route.continue() : route.abort());
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base.href);await page.waitForFunction(()=>!!window.useGame);
  await page.evaluate(()=>{
    const api=window.useGame,s=api.getState().save;
    api.setState({save:{...s,partner:'fire',introDans:[1,5],currentDan:5,bgmAsked:true,reducedFx:true,
      stages:{...s.stages,5:{unlocked:true,bossDefeated:true,bossUnlocked:true}}},screen:'quest'});
    api.getState().setOpLevel('mul',3,5);
  });
  await page.getByRole('button',{name:'入口から れんしゅう'}).click({timeout:7000});
  await page.waitForSelector('[aria-label="しまのれんしゅう"]');
  const before=await page.evaluate(()=>JSON.stringify(window.useGame.getState().save));
  for(let step=0;step<100;step++){
    const replay=await page.evaluate(()=>window.useGame.getState().replay);
    if(replay.done)break;
    const q=replay.question, value=(!q.op||q.op==='mul')&&q.zpdLevel===3 ? q.b : q.answer;
    await page.waitForTimeout(170); // match the game's 140 ms accidental double-click guard
    await page.getByRole('button',{name:String(value),exact:true}).click();
    await page.waitForFunction(t=>window.useGame.getState().replay.turn>t,replay.turn);
  }
  const result=await page.evaluate(s=>({
    done:window.useGame.getState().replay.done,unchanged:s===JSON.stringify(window.useGame.getState().save),
    pageWidth:document.documentElement.scrollWidth,width:innerWidth
  }),before);
  assert.ok(result.done && result.unchanged);assert.ok(result.pageWidth<=result.width+1);
  await page.waitForTimeout(170);
  await page.getByRole('button',{name:'しまえらびに もどる'}).click();
  await page.waitForFunction(()=>window.useGame.getState().screen==='map' && !window.useGame.getState().replay);
  assert.deepEqual(errors,[]);
  console.log(width+'×'+height+' n0 → branch → walls → n14 → map; main save unchanged');
  await page.close();
 }
} finally {await browser.close();}
