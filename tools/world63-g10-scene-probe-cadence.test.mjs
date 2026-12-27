import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {referenceOverlay} from './fixtures/g10-r762-scene-overlay-reference.mjs';
import {initialOverlaySHA,preserveSceneProbeCadence,composeSceneProbeCadenceAssets} from './world63-g10-scene-probe-cadence-compose.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const candidate=preserveSceneProbeCadence(referenceOverlay);
async function driver(source=candidate){
 // Only the unrelated renderer is stubbed; actual production overlay module
 // transport, timeout, authority and snapshot flow execute as written.
 const transformed=source.replace(/^import[^\n]+\n/m,'const sampleFormalVisualPlan=()=>null;\n');
 const {createFormalLocalSceneOverlay}=await import('data:text/javascript;base64,'+Buffer.from(transformed).toString('base64'));
 let time=0,requests=[],timers=[];
 const overlay=createFormalLocalSceneOverlay({fetcher:(path,options)=>new Promise(resolve=>requests.push({path,options,resolve,start:time})),now:()=>time,
  schedule(fn,delay){const t={fn,when:time+delay,cancelled:false};timers.push(t);return t},cancel(t){t.cancelled=true}});
 const tick=async n=>{assert.ok(n>=time);time=n;for(const t of timers)if(!t.cancelled&&t.when<=time){t.cancelled=true;t.fn()}await flush()};
 return {overlay,requests,tick};
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
const ctx={active:true,actorScope:'fixture-one',readScope:'fixture-one',cid:'fixture-cid',generation:1,worldVersion:1,worldMs:900,x:10,y:10,topology:1};
const packet=c=>({ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,actualAttendanceAdded:0,addedPopulation:0,
 viewerScope:c.actorScope,viewerCid:c.cid,viewerGeneration:c.generation,scope:{epochId:'fixture-epoch',epochAt:100,worldVersion:c.worldVersion,worldMs:c.worldMs,sceneRevision:1,topologyRevision:c.topology},viewport:{x:c.x,y:c.y},modelPlans:[]});
function resolve(r,p){r.resolve({ok:true,json:async()=>p})}
test('exact pre-change R762 reproduces overlapping uncancellable fetch at 101ms',async()=>{
 assert.equal(sha(referenceOverlay),initialOverlaySHA);
 const {overlay,requests,tick}=await driver(referenceOverlay);
 overlay.update(ctx);await tick(100);overlay.update({...ctx,active:false});await tick(101);overlay.update(ctx);
 assert.equal(requests.length,2);assert.equal(requests[0].options.signal.aborted,true);
 assert.deepEqual(requests.map(r=>r.start),[0,101]);assert.equal(overlay.status().pending,true);
});
test('fixed actual overlay: repeated background, indoor and topology invalidations cannot launch another probe inside original 8s cadence',async()=>{
 const {overlay,requests,tick}=await driver();
 overlay.update(ctx);
 for(const [t,c] of [[100,{...ctx,active:false}],[101,ctx],[200,{...ctx,active:false}],[201,ctx],[300,{...ctx,topology:2}],[301,ctx],[7999,ctx]]){await tick(t);overlay.update(c)}
 assert.equal(requests.length,1);assert.equal(requests[0].options.signal.aborted,true);assert.equal(overlay.status().ready,false);
 assert.equal(overlay.status().pending,false);resolve(requests[0],packet(ctx));await flush();assert.equal(overlay.status().ready,false);
 await tick(8000);overlay.update(ctx);assert.deepEqual(requests.map(r=>r.start),[0,8000]);
 assert.deepEqual({path:requests[1].path,method:requests[1].options.method,mode:requests[1].options.headers['X-Xile-Map-Mode']},{path:'/api/world/world63/society?feed=formal-local-scene',method:'GET',mode:'national-63'});
 resolve(requests[1],packet(ctx));await flush();assert.equal(overlay.status().ready,true);
});
test('identity switch clears old scene immediately; only matching fresh GET establishes new floor',async()=>{
 const {overlay,requests,tick}=await driver();overlay.update(ctx);resolve(requests[0],packet(ctx));await flush();assert.equal(overlay.status().ready,true);
 const next={...ctx,actorScope:'fixture-two',readScope:'fixture-two',cid:'fixture-cid-two',generation:2};
 await tick(200);overlay.update({...next,readScope:undefined,worldVersion:undefined});assert.equal(overlay.status().ready,false);
 await tick(201);overlay.update(next);assert.equal(overlay.status().ready,false);assert.equal(requests.length,1);
 await tick(8000);overlay.update(next);assert.equal(requests.length,2);
 resolve(requests[1],packet(ctx));await flush();assert.equal(overlay.status().ready,false);assert.equal(overlay.status().diagnostic,'viewer-scope-mismatch');
 await tick(16000);overlay.update(next);assert.equal(requests.length,3);resolve(requests[2],packet(next));await flush();assert.equal(overlay.status().ready,true);
});
test('request deadline remains 7s, next launch remains 8s; a late old response cannot disturb new probe',async()=>{
 const {overlay,requests,tick}=await driver();overlay.update(ctx);await tick(6999);overlay.update(ctx);assert.equal(overlay.status().pending,true);
 await tick(7000);assert.equal(overlay.status().diagnostic,'request-timeout');assert.equal(requests[0].options.signal.aborted,true);assert.equal(overlay.status().pending,false);
 await tick(7999);overlay.update(ctx);assert.equal(requests.length,1);await tick(8000);overlay.update(ctx);assert.equal(requests.length,2);
 resolve(requests[0],packet(ctx));await flush();assert.equal(overlay.status().pending,true);assert.equal(overlay.status().ready,false);
 resolve(requests[1],packet(ctx));await flush();assert.equal(overlay.status().ready,true);
});
test('long inactive period does not prolong historical deadline; cold clear has no needless delay',async()=>{
 const {overlay,requests,tick}=await driver();overlay.clear();overlay.update(ctx);assert.equal(requests.length,1);
 await tick(10);overlay.clear();await tick(30000);overlay.update(ctx);assert.equal(requests.length,2);assert.deepEqual(requests.map(r=>r.start),[0,30000]);
});
test('exact three-slot chain preserves all prior loader tags and rolls back byte-identically',async()=>{
 const city='import "./city2d-formal-local-scene-overlay.js?v=r602-diagnostic-old-g10scene1132-'+initialOverlaySHA.slice(0,12)+'";\n',shell='<script type="module" src="/world63-assets/city2d.js?v=old-'+sha(city).slice(0,12)+'-g10rent-live"></script>';
 const assets={overlay:referenceOverlay,city,shell},pins={overlay:sha(referenceOverlay),city:sha(city),shell:sha(shell)};
 const x=await composeSceneProbeCadenceAssets(assets,pins);assert.equal(x.assets.overlay,candidate);assert.deepEqual(x.rollback(x.assets),assets);
 assert.ok(x.assets.city.includes(city.trim().slice(0,-2)+'-g10probe-'));assert.ok(x.assets.shell.includes('-g10rent-live-g10probe-'));assert.equal(x.report.changedSlots,3);assert.equal(x.report.serverWrites,0);
 await assert.rejects(composeSceneProbeCadenceAssets({...assets,overlay:referenceOverlay+'\n'},pins));
 await assert.rejects(composeSceneProbeCadenceAssets({...assets,city:city+city},{...pins,city:sha(city+city)}));
 assert.throws(()=>x.rollback({...x.assets,city:x.assets.city+'\n'}));
});
