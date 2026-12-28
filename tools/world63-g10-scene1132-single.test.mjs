import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import test from 'node:test';
import {composeScene1132SingleLayer} from './world63-g10-scene1132-single-compose.mjs';

// Read the already reviewed #1046 single-layer source and its precise renderer;
// never import the repository's unrelated multi-layer candidate by accident.
const root=new URL('..',import.meta.url);
const git=(rev,path)=>execFileSync('git',['show',rev+':'+path],{cwd:root,encoding:'utf8'});
const oldSource=git('882e3b309aff84fb4da5f53b0d70f86761bcb1b1','development/society/world63-r602-scene-diagnostic-client.js')
 .replace("'../../site/city2d-formal-local-scene-render.js?v=formal-scene-v5'","'./city2d-formal-local-scene-render.js?v=formal-scene-v5'");
const candidateSource=readFileSync(new URL('../site/city2d-formal-local-scene-1132-single-layer.js',import.meta.url),'utf8');
const rendererSource=git('54774d2da323734f2145ef629aa57bd9c04a7967','site/city2d-formal-local-scene-render.js');
const sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(oldSource),'15e697980cdad215cdbd275067d7d53517bfea077f4d3a37d158eadfce47b513');
assert.equal(sha(candidateSource),'c91cfe28cf9f56d6ab4178d2c1c1a977eebad2aef1a95d0f9881abd379b2707a');
assert.equal(sha(rendererSource),'d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f');
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const load=s=>import(uri(s.replace("'./city2d-formal-local-scene-render.js?v=formal-scene-v5'",()=>JSON.stringify(uri(rendererSource)))));
const original=await load(oldSource),candidate=await load(candidateSource);
test('single-layer malformed-plan isolation and unchanged authoritative view, deadlines and raw cap',async()=>{
 // Synthetic browser-client execution of exact source and exact installed
 // renderer. No real world fetch, clock movement, account or database write.
 const scene={epochId:'synthetic',epochAt:0,worldVersion:5,sceneRevision:1,topologyRevision:1};
 const viewer={active:true,actorScope:'synthetic-view',readScope:'synthetic-view',cid:'synthetic-actor',generation:1,worldVersion:5,worldMs:86400000-28800000+600500,topology:1,x:0,y:0};
 const post={...viewer,worldVersion:undefined,readScope:undefined};
 const plan={...scene,source:'admitted-npc-model-scene-v1',ordinal:1,registeredCid:'synthetic-npc',registeredGeneration:1,admissionRange:'first-batch',calendarDay:1,departureLocalMs:600000,returnLocalMs:900000,travelMs:1000,publicWaitMs:120000,routeUnits:20,pace:20,pathPoints:[[0,0],[20,0]],originAnchor:{type:'街区公共步行点'},destination:{type:'public',name:'公共入口'},phase:'synthetic',formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false};
 const packet=(plans=[plan],patch={})=>({ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,actualAttendanceAdded:0,addedPopulation:0,viewerScope:viewer.actorScope,viewerCid:viewer.cid,viewerGeneration:1,viewport:{x:0,y:0},scope:{...scene,worldMs:viewer.worldMs},modelPlans:plans,...patch});
 const tick=async()=>{for(let i=0;i<24;i++)await Promise.resolve()};
 const make=(mod,reply)=>{let stamp=0,n=0;const alarms=new Map(),reads=[];const o=mod.createFormalLocalSceneOverlay({now:()=>stamp,schedule:cb=>{const id=++n;alarms.set(id,cb);return id},cancel:id=>alarms.delete(id),
 fetcher:async(url,options)=>{reads.push({url,method:options.method,signal:options.signal});const r=await reply(reads.length);return r?.__response?r.__response:{ok:true,json:async()=>r}}});
 return {o,reads,stamp:t=>stamp=t,fire:()=>{for(const cb of [...alarms.values()])cb()},read:async(c=viewer)=>{o.update(c);await tick();return o.update(c)},onlyGET:()=>reads.every(r=>r.url==='/api/world/world63/society?feed=formal-local-scene'&&r.method==='GET')};};
 const expect=(b,msg)=>{if(!b)throw Error(msg)};
 const tests=[];
 try{
  for(const mod of [original,candidate]){
   const h=make(mod,()=>packet([null,{...plan,destination:null},plan]));
   const out=await h.read();
   expect(out.length===(mod===original?0:1),'baseline/candidate mixed malformed mismatch');
   expect(mod===original?!h.o.status().ready:h.o.status().ready&&h.o.status().omittedPlans===2&&h.o.status().plans===1,'mixed diagnostic mismatch');
   if(mod===candidate)expect(mod.formatFormalLocalSceneStatus(h.o.status(),1).includes('2 条计划格式待核验'),'missing omission surfaced');
   expect(h.onlyGET()&&h.reads.length===1,'unexpected read');
   h.o.clear();
  }
  tests.push('mixed malformed row baseline 0 / candidate 1, omitted informatively');
  const h=make(candidate,n=>packet(n===1?[null,{...plan,destination:{type:'public'}}]:[]));
  expect((await h.read()).length===0&&!h.o.status().ready&&h.o.status().diagnostic==='plan-shape-mismatch','malformed packet treated as valid empty');
  h.stamp(8000);expect((await h.read()).length===0&&h.o.status().ready&&h.o.status().plans===0,'verified empty not ready');
  expect(h.onlyGET()&&h.reads.length===2,'extra fetch');h.o.clear();tests.push('all malformed differs from verified empty');
  for(const [plans,patch,diag] of [
   [[plan,...Array(12).fill(null)],{},'plan-shape-mismatch'],
   [[plan,{...plan,formalPresence:true,destination:null}],{},'plan-shape-mismatch'],
   [[plan,{...plan,committedRoutine:{source:'forbidden'}}],{},'plan-shape-mismatch'],
   [[plan,{...plan,epochId:'wrong'}],{},'plan-shape-mismatch'],
   [[plan],{sceneLayer:'base'},'invalid-read-reply'],
   [[plan],{sceneDensityMode:'forbidden'},'invalid-read-reply'],
   [[plan],{viewerCid:'other'},'viewer-scope-mismatch'],
   [[plan],{writes:1},'invalid-read-reply']
  ]){const g=make(candidate,()=>packet(plans,patch));expect((await g.read()).length===0&&!g.o.status().ready&&g.o.status().diagnostic===diag,diag);expect(g.onlyGET()&&g.reads.length===1,'authority read count');g.o.clear();}
  tests.push('raw cap, authority fields, identity, scope and single-layer guards unchanged (8 cases)');
  const u=make(candidate,()=>packet());expect((await u.read()).length===1,'healthy walk missing');
  for(const c of [{...viewer,worldVersion:4},{...viewer,worldVersion:4},post])expect(u.o.update(c).length===0&&!u.o.status().active&&!u.o.status().ready,'stale view resurrected');
  expect(u.reads.length===1,'stale read fired');
  expect((await u.read()).length===1&&u.reads.length===2,'current read failed to restore');u.o.clear();tests.push('repeated version rollback and bare POST cannot restore old scene');
  for(const stage of ['fetch','json']){
   let finish;const slow=new Promise(resolve=>finish=resolve);
   const t=make(candidate,n=>n>1?packet():stage==='fetch'?slow:{__response:{ok:true,json:()=>slow}});
   t.o.update(viewer);await tick();expect(t.o.status().pending,'pending before timeout');
   t.stamp(7000);t.fire();await tick();expect(!t.o.status().pending&&t.reads[0].signal.aborted,'timeout did not settle');
   t.stamp(8000);expect((await t.read()).length===1,'retry failed');
   finish(stage==='fetch'?packet([]):packet([]));await tick();expect(t.o.update(viewer).length===1&&t.reads.length===2,'late timeout replaced current scene');
   t.o.clear();
  }tests.push('fetch and JSON deadline both settle and reject late results');
 }catch(e){throw e;}


 assert.equal(tests.length,5);
});

const runtimeSHA='8991bc275cdbcfaacc96211f7eacf35d0b4dee41b63fbdfe0cc83ab90f34896c';
const paths=['/city2d-formal-local-scene-overlay.js','/city2d.js','/open-world.html','/city2d-formal-local-scene-render.js'];
const gzip=s=>gzipSync(s).toString('base64');
const gun=s=>gunzipSync(Buffer.from(s,'base64')).toString('utf8');
const old={
 [paths[0]]:oldSource,
 [paths[1]]:"import {createFormalLocalSceneOverlay} from './city2d-formal-local-scene-overlay.js?v=r602-diagnostic-15e697980cda';\ncanvas.dataset.formalSceneDiagnostic='ready';\nimport {expand} from './city2d-roam.js?v=existing-g10entrance1135-123456789abc';",
 [paths[2]]:'<script type="module" src="/world63-assets/city2d.js?v=existing-g10entrance1135-123456789def"></script><body data-world63-owner-play></body>',
 [paths[3]]:rendererSource,
 '/unrelated.js':'export const state=1;'
};
const fixture=(values={})=>Object.fromEntries(Object.entries({...old,...values}).map(([p,s])=>[p,gzip(s)]));
const compose=(files=fixture(),p={})=>composeScene1132SingleLayer(files,{runtimeSHA,citySHA:sha(gun(files[paths[1]])),pageSHA:sha(gun(files[paths[2]])),client:candidateSource,...p});
test('exact three-slot composition preserves other asset bytes and an earlier #1135 loader, strict inverse',async()=>{
 const files=fixture(),r=await compose(files);
 const nextMap=gun(r.files[paths[1]]),nextPage=gun(r.files[paths[2]]);
 assert.equal(gun(r.files[paths[0]]),candidateSource);
 assert.equal(nextMap,old[paths[1]].replace('r602-diagnostic-15e697980cda','r602-diagnostic-15e697980cda-g10scene1132-c91cfe28cf9f'));
 assert.equal(nextPage,old[paths[2]].replace('g10entrance1135-123456789def','g10entrance1135-123456789def-g10scene1132-'+sha(nextMap).slice(0,12)));
 assert.equal(r.files[paths[3]],files[paths[3]]);
 assert.equal(r.files['/unrelated.js'],files['/unrelated.js']);
 assert.deepEqual(r.rollback(r.files),files);
 assert.throws(()=>r.rollback({...r.files,[paths[2]]:gzip('changed')}),/newer asset/);
 await assert.rejects(()=>compose(files,{runtimeSHA:'wrong'}),/runtime/);
 await assert.rejects(()=>compose(files,{client:candidateSource+'\n'}),/unreviewed narrow client/);
 await assert.rejects(()=>compose(files,{citySHA:'wrong'}),/unreviewed source/);
 await assert.rejects(()=>compose(fixture({[paths[3]]:rendererSource+'\n'})),/unreviewed source/);
 await assert.rejects(()=>compose(fixture({'/city2d-committed-scene-density.js':'forbidden'})),/density registry/);
 await assert.rejects(()=>compose(fixture({[paths[1]]:old[paths[1]]+'\n'+old[paths[1]]})),/unexpected single-layer host/);
});
