// Local synthetic integration, no worker credentials or deployed service. Run:
//   CHROMIUM_PATH=/usr/bin/chromium node src/family/browser-check.mjs
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createServer } from 'vite';
import { chromium } from '@playwright/test';

const origin='https://kake-family.invalid';
process.env.VITE_KAKE_FAMILY_SYNC_ORIGIN=origin;
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
await server.listen();
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage();
  const ctx=page.context();
  const deviceId='X'.repeat(24),id='12345678-1234-4234-a234-123456789abc',lease='54321678-1234-4234-b234-123456789abc';
  let active=false,key=null,revision=0,resetEpoch=0,command=false,acks=0,dropAck=true,offlineUpload=false;
  const calls=[],snapshots=[],nonces=new Set(),errors=[];
  await ctx.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if (url.hostname==='127.0.0.1') return route.continue();
    if (url.origin!==origin) {errors.push('unexpected destination');return route.abort();}
    const path=url.pathname,op=path.replace('/sync/v1/kake/',''),body=req.postData()??'';
    const reply=(json,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
    try {
      assert.equal(req.method(),'POST');const data=JSON.parse(body);assert.equal(data.slot,'kake');calls.push(op);
      if (op==='pair/start') {
        key=await webcrypto.subtle.importKey('jwk',data.publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
        return reply({deviceId,code:'BCDE2345',expiresAt:Date.now()+240000});
      }
      const h=req.headers(),ts=h['x-sync-timestamp'],nonce=h['x-sync-nonce'],sig=h['x-sync-signature'];
      assert.ok(key&&ts&&nonce&&sig);assert.equal(nonces.has(nonce),false);nonces.add(nonce);
      assert.equal(await webcrypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,Buffer.from(sig,'base64url'),
        new TextEncoder().encode(['POST',path,ts,nonce,body].join('\n'))),true);
      assert.equal(data.deviceId,deviceId);
      if(op==='pair/status') return reply({state:active?'active':'pending',pairEpoch:active?1:0,resetEpoch,revision});
      if(op==='snapshots') {
        if (offlineUpload) return reply({},503);
        revision=data.revision;resetEpoch=data.resetEpoch;snapshots.push(data);
        return reply({accepted:true,revision,receivedAt:Date.now()});
      }
      if(op==='resume/claim') return reply({command:command?{id,dan:5,lease,serverNow:Date.now(),leaseUntil:Date.now()+60000,expiresAt:Date.now()+120000}:null});
      if(op==='resume/ack') {acks++;assert.equal(data.id,id);assert.equal(data.lease,lease);if(dropAck){dropAck=false;return reply({},503);}
        command=false;return reply({ok:true});}
      if(op==='pair/revoke') return reply({ok:true});
      throw Error('unexpected route');
    } catch(e){errors.push(e.message);return reply({},400);}
  });
  await page.goto(server.resolvedUrls.local[0]);
  const code=async script=>page.evaluate(script);
  await code(async()=>{window.testSync=(await import('/src/family/sync.ts')).familySync;window.testGame=(await import('/src/store/gameStore.ts')).useGame;});
  for (const [width,height] of [[390,844],[1024,768]]) {
    await page.setViewportSize({width,height});
    for(let i=0;i<5;i++) await page.locator('.title-logo').dispatchEvent('pointerdown');
    await page.getByRole('button',{name:'家族レポート'}).click();
    assert.equal(await page.locator('.kd-heat tbody td').count(),171);
    await page.getByRole('button',{name:'直近14日'}).click();
    assert.equal(await page.locator('.kd-bar-group').count(),14);
    assert.equal(await page.locator('.kd-ops article').count(),4);
    const fit=await page.locator('.kd-dashboard').evaluate(e=>e.scrollWidth<=e.clientWidth+1);
    assert.equal(fit,true);
    await page.getByRole('button',{name:'とじる'}).click();
  }
  await code(async()=>{await window.testSync.sync('kake',true);});
  assert.equal(calls.length,0);
  await code(async()=>{const g=window.testGame,s=g.getState().save;
    g.setState({save:{...s,partner:'fire',introDans:[1,5],stages:{...s.stages,5:{...s.stages[5],unlocked:true}}},screen:'title'});
    await window.testSync.start('kake');});
  active=true;await code(async()=>{await window.testSync.confirm('kake');});
  assert.equal(snapshots.length,1);assert.equal(snapshots[0].snapshot.heatmap.length,171);
  assert.equal(JSON.stringify(snapshots).includes('fire'),false);
  assert.equal(await code(async()=>{const r=await (await import('/src/family/store.ts')).device('kake');
    return r.key.type==='private' && !r.key.extractable;}),true);
  command=true;
  await code(async()=>{window.testGame.setState({screen:'battle'});await window.testSync.sync('kake');});
  assert.ok(!calls.includes('resume/claim'));
  await code(async()=>{window.testGame.setState({screen:'home'});});
  await page.waitForFunction(()=>window.testGame.getState().save.islandCommandReceipts.length===1);
  assert.equal(await code(()=>window.testGame.getState().screen),'quest');
  await page.waitForFunction(async()=> (await window.testSync.status('kake')).issue==='service');
  await page.reload();await code(async()=>{window.testSync=(await import('/src/family/sync.ts')).familySync;window.testGame=(await import('/src/store/gameStore.ts')).useGame;});
  assert.equal(await code(async()=> (await window.testSync.status('kake')).state),'active');
  await code(()=>window.testGame.setState({screen:'map'}));
  for(let n=0;n<100&&acks<2;n++) await new Promise(r=>setTimeout(r,30));
  assert.equal(acks,2);assert.equal(await code(()=>window.testGame.getState().screen),'map');
  assert.deepEqual(await code(()=>window.testGame.getState().save.islandCommandReceipts),[id]);
  offlineUpload=true;
  await code(async()=>{window.testGame.getState().resetAll();await window.testSync.sync('kake',true);});
  assert.equal(await code(async()=> (await window.testSync.status('kake')).pending),true);
  offlineUpload=false;
  await code(async()=>window.testSync.sync('kake',true));
  assert.equal(resetEpoch,1);
  await code(async()=>window.testSync.unlink('kake'));
  const stop=calls.length;await code(async()=>window.testSync.sync('kake',true));
  assert.equal(calls.length,stop);assert.deepEqual(errors,[]);
  console.log('PASS: portrait and landscape report UI, unpaired silence, P-256 signatures + key durability, immediate projection, unsafe-screen deferral, atomic apply, reload/lost ACK and one-shot recovery, offline outbox, unlink.');
} finally {await browser?.close();await server.close();}
