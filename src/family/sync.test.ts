import { IDBFactory } from 'fake-indexeddb';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
import { device } from './store';
import { configuredOrigin } from './transport';
import { freshSave } from '../store/saveData';
import { localSaveKey,slot } from './project';

const rows=new Map<string,string>();
const disk={getItem:(k:string)=>rows.get(k)??null,setItem:(k:string,v:string)=>{rows.set(k,v);},removeItem:(k:string)=>{rows.delete(k);}};
const origin='https://family.invalid', deviceId='Y'.repeat(24);
const id='12345678-1234-4234-a234-123456789abc',lease='54321678-1234-4234-b234-123456789abc';
let sync:import('./sync').FamilySync,game:typeof import('../store/gameStore')['useGame'];
let cleanup:(()=>void)|undefined;
let calls:string[], revision:number, resetEpoch:number, active:boolean, command:boolean, expiresAt:number, offline:boolean, failFirstAck:boolean;
let nonces:Set<string>,pub:CryptoKey|undefined;

beforeEach(async()=>{
  vi.resetModules();rows.clear();cleanup=undefined;calls=[];nonces=new Set();revision=0;resetEpoch=0;active=false;command=false;offline=false;failFirstAck=true;expiresAt=Date.now()+35000;
  vi.stubGlobal('indexedDB',new IDBFactory());vi.stubGlobal('localStorage',disk);
  vi.stubGlobal('window',new EventTarget());vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}));
  vi.stubGlobal('navigator',{onLine:true,locks:{request:async(_name:string,_opts:unknown,fn:(l:object)=>Promise<void>)=>fn({})}});
  vi.stubGlobal('fetch',vi.fn(async(url:string,init:RequestInit)=>{
    const path=new URL(url).pathname,route=path.slice('/sync/v1/kake/'.length),body=String(init.body),d=JSON.parse(body);
    calls.push(route);
    expect(d.slot).toBe(slot);expect(init.redirect).toBe('error');expect(init.credentials).toBe('omit');
    if(route==='pair/start'){
      expect(Object.keys(d).sort()).toEqual(['publicKey','slot']);
      pub=await crypto.subtle.importKey('jwk',d.publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
      return Response.json({deviceId,code:'ABCD2345',expiresAt:Date.now()+200000});
    }
    const h=new Headers(init.headers),ts=h.get('X-Sync-Timestamp'),nonce=h.get('X-Sync-Nonce')!,sig=h.get('X-Sync-Signature')!;
    expect(nonces.has(nonce)).toBe(false);nonces.add(nonce);
    expect(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub!,Uint8Array.from(Buffer.from(sig,'base64url')),
      new TextEncoder().encode(['POST',path,ts,nonce,body].join('\n')))).toBe(true);
    if(route==='pair/status') return Response.json({state:active?'active':'pending',pairEpoch:active?1:0,resetEpoch,revision});
    if(route==='snapshots'){
      if(offline)return new Response(null,{status:503});
      expect(body).not.toMatch(/collection|receipts|nickname|levelSession|PRIVATE|deviceName/);
      revision=d.revision;resetEpoch=d.resetEpoch;
      return Response.json({accepted:true,revision,receivedAt:Date.now()});
    }
    if(route==='resume/claim')return Response.json({command:command?{id,lease,expiresAt,serverNow:Date.now(),leaseUntil:Math.min(expiresAt,Date.now()+50000),dan:5}:null});
    if(route==='resume/ack'){
      expect(d.id).toBe(id);expect(d.lease).toBe(lease);
      if(failFirstAck){failFirstAck=false;return new Response(null,{status:503});}
      command=false;return Response.json({ok:true});
    }
    if(route==='pair/revoke')return Response.json({ok:true});
    return new Response(null,{status:404});
  }));
  const {FamilySync}=await import('./sync');sync=new FamilySync(origin);game=(await import('../store/gameStore')).useGame;
  const s=freshSave();game.setState({screen:'title',save:{...s,partner:'fire',introDans:[1,5],stages:{...s.stages,5:{...s.stages[5],unlocked:true}}}});
});
afterEach(()=>{cleanup?.();vi.unstubAllGlobals();vi.restoreAllMocks();});
async function pair(){await sync.start(slot);active=true;await sync.confirm(slot);}

describe('signed device dispatch',()=>{
  it('no network before or after consent; nonextractable key; first projection on grant persists across service instances',async()=>{
    expect(configuredOrigin('http://example.test')).toBeUndefined();
    await sync.sync(slot,true);await sync.confirm(slot);expect(calls).toEqual([]);
    await pair();expect(calls).toEqual(['pair/start','pair/status','snapshots']);
    const row=await device(slot);expect(row?.key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('jwk',row!.key)).rejects.toThrow();
    const {FamilySync}=await import('./sync');
    const reload=new FamilySync(origin);expect(await reload.status(slot)).toMatchObject({state:'active',pending:false});
    await reload.unlink(slot);const n=calls.length;await reload.sync(slot,true);expect(calls).toHaveLength(n);
  });
  it('persists one replaceable outbox on failure and signs a new retry; future version does not replace it',async()=>{
    offline=true;await pair();const prior=await device(slot);expect(prior?.outbox).toBeDefined();
    const raw=disk.getItem(localSaveKey)!;const bad=JSON.parse(raw);bad.state.save.saveVersion=10000;disk.setItem(localSaveKey,JSON.stringify(bad));
    await sync.sync(slot,true);expect((await device(slot))?.outbox).toEqual(prior?.outbox);
    disk.setItem(localSaveKey,raw);offline=false;
    await sync.sync(slot,true);expect((await device(slot))?.outbox).toBeUndefined();expect(revision).toBe(prior?.revision);
  });
  it('defers during battle, applies once on home, retries lost ACK after re-entry without changing island twice',async()=>{
    await pair();command=true;game.setState({screen:'battle'});cleanup=sync.listen();
    await sync.sync(slot);expect(calls).not.toContain('resume/claim');
    game.setState({screen:'home'});
    await vi.waitFor(()=>expect(calls.filter(x=>x==='resume/ack')).toHaveLength(1));
    expect(game.getState().screen).toBe('quest');
    expect(JSON.parse(disk.getItem(localSaveKey)!).state.save.islandCommandReceipts).toEqual([id]);
    game.setState({screen:'map'});
    await vi.waitFor(()=>expect(calls.filter(x=>x==='resume/ack')).toHaveLength(2));
    expect(game.getState().screen).toBe('map');expect(game.getState().save.islandCommandReceipts).toEqual([id]);
  });
  it('does not claim in a home overlay, or apply if one opens while the claim is in flight',async()=>{
    await pair();command=true;game.setState({screen:'home'});
    const doc=document as unknown as {querySelector:()=>unknown};
    doc.querySelector=()=>({});
    cleanup=sync.listen();await sync.sync(slot);
    expect(calls).not.toContain('resume/claim');
    const original=fetch;
    vi.stubGlobal('fetch',async (url:string,init:RequestInit)=>{
      const response=await original(url,init);
      if (url.endsWith('/resume/claim')) doc.querySelector=()=>({});
      return response;
    });
    doc.querySelector=()=>null;
    await sync.sync(slot);
    expect(calls).toContain('resume/claim');expect(calls).not.toContain('resume/ack');
    expect(game.getState().screen).toBe('home');expect(game.getState().save.islandCommandReceipts).toEqual([]);
  });
  it('never changes a locked island or acknowledges its command',async()=>{
    await pair();command=true;
    const before=game.getState().save;
    game.setState({screen:'home',save:{...before,stages:{...before.stages,5:{...before.stages[5],unlocked:false}}}});
    cleanup=sync.listen();await vi.waitFor(()=>expect(calls).toContain('resume/claim'));
    await sync.sync(slot);
    expect(game.getState().screen).toBe('home');expect(game.getState().save.currentDan).toBe(before.currentDan);
    expect(calls).not.toContain('resume/ack');
  });
  it('expired command is ignored locally (never ACKed)',async()=>{
    await pair();command=true;expiresAt=Date.now()-10;
    game.setState({screen:'home'});cleanup=sync.listen();
    await vi.waitFor(()=>expect(calls).toContain('resume/claim'));
    await sync.sync(slot);expect(calls).not.toContain('resume/ack');expect(game.getState().screen).toBe('home');
  });
});
