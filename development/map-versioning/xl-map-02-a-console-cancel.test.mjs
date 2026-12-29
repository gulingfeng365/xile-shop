import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import {manifest,base} from './xl-map-02-a-object-delta-fixture.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const root='YD-YJ-03-D02',next='YD-XL-XLC-YX',dest='YD-QL-01-D01';
const queryFor=s=>({world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest,shardId:s.shardId,digest:s.digest});
async function until(fn,timeout=8000){const end=Date.now()+timeout;while(!fn()){if(Date.now()>end)throw Error('Timed out waiting for actual source activity');await sleep(10)}}
async function setup(run){
 const registry=createPublicMapRegistry({manifest}),maps=createShadowMapHttpHandler(manifest,{authorize:()=>true}),reg=createPublicRegistryHttpHandler(registry,{authorize:()=>true});
 let hold=false,ignoreSignal=false,allowed=true,active=0,peak=0,aborted=0,heldEntered=0,finished=0;
 const releases=new Set();
 const release=()=>{hold=false;for(const r of [...releases])r()};
 const controller=createCandidateConsole({currentVersion:'original',versions:[{key:'original',pin:registry.pin(),baseSnapshotDigest:base.snapshotDigest}],
   call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),
   authorizeOwner:action=>action!=='map-shard-client'||allowed,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,
   readMapHttp:async(_,request)=>{
     active++;peak=Math.max(peak,active);
     try{
       if(hold&&new URL(request.url).pathname==='/shadow-map/shard'){
         heldEntered++;
         await new Promise((resolve,reject)=>{
           const clean=()=>{releases.delete(done);request.signal.removeEventListener('abort',abort)};
           const done=()=>{clean();resolve()};
           const abort=()=>{aborted++;if(!ignoreSignal){clean();reject(Error('Owner read cancelled by signal'))}};
           releases.add(done);request.signal.addEventListener('abort',abort,{once:true});if(request.signal.aborted)abort();
         });
       }
       // Even an uncooperative waiting function cannot return stale bytes:
       // controller and original handler both receive the aborted signal.
       return await maps(request);
     }finally{active--;finished++}
   }});
 const web=await startCandidateConsoleWeb({controller,authorize:()=>true,maxConcurrentSourceReads:8});
 const headers={authorization:'Bearer '+web.token};
 const cmd=async command=>{const r=await fetch(web.origin+'/api/command',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({command,confirmed:false})});assert.equal(r.status,200);return (await r.json()).value};
 const request=(id=root,opts={})=>fetch(web.origin+'/shadow-map/shard?'+new URLSearchParams(queryFor(manifest.shards.find(s=>s.shardId===id))),{headers,...opts});
 const stats=()=>({active,peak,aborted,heldEntered,finished});
 const api={web,headers,cmd,request,stats,hold:(ignore=false)=>{hold=true;ignoreSignal=ignore},release,allow:v=>{allowed=v}};
 try{await run(api)}finally{release();await web.close()}
}
test('actual HTTP source budget 8, no queue, scope abort and client disconnect release slots, uncooperative read never publishes',async()=>await setup(async a=>{
 await a.cmd({action:'selectDistrict',districtId:root});
 const scope=await a.cmd({action:'shardClientScope',destinationDistrictId:null});
 a.hold();const replies=[],errors=[];const requests=Array.from({length:12},()=>a.request().then(async r=>{replies.push({status:r.status,body:(await r.arrayBuffer()).byteLength})}).catch(e=>errors.push(e)));
 await until(()=>a.stats().active===8&&replies.filter(x=>x.status===429).length===4);
 assert.equal(a.stats().peak,8);assert.equal(a.stats().heldEntered,8);assert.ok(replies.every(r=>r.status===429));
 a.release();await Promise.all(requests);assert.equal(errors.length,0);assert.equal(replies.filter(x=>x.status===200).length,8);assert.equal(a.stats().active,0);
 // A browser disconnect propagates into the actual owner Request.signal.
 a.hold();let entered=a.stats().heldEntered;const ac=new AbortController(),disconnected=a.request(root,{signal:ac.signal});
 const observed=assert.rejects(disconnected);await until(()=>a.stats().heldEntered===entered+1);ac.abort();await observed;await until(()=>a.stats().active===0);
 assert.equal(a.stats().aborted,1);
 // An explicit new scope cancels all old waits and changes epoch, even
 // when the selected original map version does not change.
 entered=a.stats().heldEntered;const old=a.request();await until(()=>a.stats().heldEntered===entered+1);
 await a.cmd({action:'selectDistrict',districtId:next});const current=await a.cmd({action:'shardClientScope',destinationDistrictId:dest});
 assert.notEqual(scope.accessEpoch,current.accessEpoch);
 const stale=await old;assert.notEqual(stale.status,200);assert.equal(stale.headers.get('etag'),null);await until(()=>a.stats().active===0);
 assert.equal(a.stats().aborted,2);
 const staleClear=await a.cmd({action:'shardClientClearIfCurrent',expectedAccessEpoch:scope.accessEpoch});
 assert.equal(staleClear.cleared,false);
 assert.equal((await fetch(a.web.origin+'/api/shard-source-pin',{headers:a.headers})).status,200);
 // Check owner revocation while a provider ignores signal. The old request
 // still holds a slot until the provider actually returns, never claimed as
 // stopped business execution.
 a.release();a.hold(true);entered=a.stats().heldEntered;const ignoring=a.request(next);
 await until(()=>a.stats().heldEntered===entered+1);a.allow(false);
 assert.equal((await fetch(a.web.origin+'/api/shard-source-pin',{headers:a.headers})).status,422);
 assert.equal(a.stats().active,1);assert.equal(a.stats().aborted,3);a.release();
 const denied=await ignoring;assert.notEqual(denied.status,200);assert.equal(denied.headers.get('etag'),null);await until(()=>a.stats().active===0);
 a.allow(true);const reopened=await a.cmd({action:'shardClientScope',destinationDistrictId:dest});
 assert.notEqual(reopened.accessEpoch,current.accessEpoch);assert.equal((await a.request(next)).status,200);
 console.log(JSON.stringify({admitted:8,overBudgetRejected:4,peakOriginalReads:a.stats().peak,signals:a.stats().aborted,activeFinal:a.stats().active}));
}));
test('two real Chromium tabs share one local scope: old displayed and held reads clear, stale tab cannot clear new epoch',async t=>await setup(async a=>{
 const require=createRequire(import.meta.url),{chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??chromium.executablePath();
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true});
  const old=await ctx.newPage(),fresh=await ctx.newPage();
  const init=async p=>{await p.goto(a.web.origin);await p.locator('#token').fill(a.web.token);await done(p,'connect')};
  const done=async(p,id)=>{await p.locator('#'+id).tap();await p.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
  const select=async(p,id)=>{await p.locator('#districtFilter').fill(id);await p.locator('#district').selectOption(id);await done(p,'districtSelect')};
  await init(old);await init(fresh);await select(old,root);await done(old,'shardLoad');
  assert.ok(await old.locator('#shardRows li').count()>0);
  // A selection in another tab clears the already rendered old scope by
  // same-origin invalidation notification (only the clear signal is sent).
  await select(fresh,next);await old.waitForFunction(()=>document.querySelector('#shardRows').children.length===0);
  await done(fresh,'shardLoad');assert.ok(await fresh.locator('#shardRows li').count()>0);
  await select(old,root);await fresh.waitForFunction(()=>document.querySelector('#shardRows').children.length===0);
  a.hold();const entered=a.stats().heldEntered;await old.locator('#shardLoad').tap();await until(()=>a.stats().heldEntered===entered+1);
  await select(fresh,next);await until(()=>a.stats().aborted>=1&&a.stats().active===0);a.release();
  await done(fresh,'shardLoad');assert.ok(await fresh.locator('#shardRows li').count()>0);
  assert.equal(await old.locator('#shardRows li').count(),0);
  // A now-stale tab's local Clear cannot withdraw the new tab's scope.
  await old.locator('#shardClear').tap();await sleep(100);
  assert.ok(await fresh.locator('#shardRows li').count()>0);
  assert.equal((await fetch(a.web.origin+'/api/shard-source-pin',{headers:a.headers})).status,200);
  await fresh.locator('#shardClear').tap();await old.waitForFunction(()=>document.querySelector('#shardRows').children.length===0);
  await ctx.close();
 }finally{await browser.close()}
}));
