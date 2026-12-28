// Historical ordinary public JS only, never an application or private Worker.
// A shallow checkout may supply the same two verified JS files explicitly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {patchPoliceDeskAsset} from './world63-police-desk-exact-overlay.mjs';
import {composeR602SceneDiagnostics,r602SceneSHA} from './compose-world63-r602-scene-diagnostic.mjs';
import {registerR602ViewerTests} from './world63-r602-viewer-contract.mjs';

const historical='54774d2da323734f2145ef629aa57bd9c04a7967';
const city='/city2d.js',page='/open-world.html',overlay='/city2d-formal-local-scene-overlay.js';
const render='/city2d-formal-local-scene-render.js',density='/city2d-committed-scene-density.js';
const original=path=>process.env.R602_PUBLIC_ASSETS?
 readFileSync(join(process.env.R602_PUBLIC_ASSETS,path.slice(1)),'utf8'):
 execFileSync('git',['show',historical+':site'+path],{encoding:'utf8'});
const encode=t=>gzipSync(t).toString('base64');
const decode=b=>gunzipSync(Buffer.from(b,'base64')).toString('utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const delta=JSON.parse(readFileSync('development/society/urban-stock/r634-apartment-address-release/delta.json','utf8'));
const assets=Object.fromEntries(delta.flatMap(([, ,s])=>
 [...s.matchAll(/"(\/[^"]+)":"([A-Za-z0-9+/=]+)"/g)].map(([,k,b])=>[k,b])));
for(const k of [overlay,render])assets[k]=encode(original(k));
const before=decode(assets[city]);
assert.equal(sha(before),'87cd9f61e454921f0b628b728e390dd870db51a58bf553b6a66bea9fc55346b7');
assets[city]=encode(patchPoliceDeskAsset(before));
const client=readFileSync('development/society/world63-r602-scene-diagnostic-client.js','utf8');
const pin=files=>({citySHA:sha(decode(files[city])),pageSHA:sha(decode(files[page])),runtimeSHA:r602SceneSHA,client});
const {files,report,rollback}=await composeR602SceneDiagnostics(assets,pin(assets));
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
// Test the composed module against the exact old renderer at its original import.
const script=decode(files[overlay]);
const {createFormalLocalSceneOverlay,formatFormalLocalSceneStatus}=await import(data(script.replace(
 './city2d-formal-local-scene-render.js?v=formal-scene-v5',data(decode(files[render])))));

test('Keep the police desk and renderer, change three public slots and prove exact rollback',()=>{
 assert.deepEqual(report.changed,[overlay,city,page]);
 assert.equal(report.serverChanges,0);
 assert.equal(report.extraRequests,0);
 assert.equal(report.unchanged,Object.keys(assets).length-3);
 assert.equal(report.rollbackVerified,true);
 for(const k of Object.keys(assets))if(!report.changed.includes(k))assert.equal(files[k],assets[k]);
 assert.match(decode(files[city]),/警局岗位与招聘/);
 assert.ok(decode(files[city]).includes('r602-diagnostic-'+sha(script).slice(0,12)));
 assert.ok(decode(files[page]).includes('-r602diag-'+sha(decode(files[city])).slice(0,12)+'"'));
 assert.doesNotMatch(script,/layer=|localStorage|sessionStorage|console\.|innerHTML|\.post\(|density\.js/i);
 assert.deepEqual(rollback(files),assets);
 assert.throws(()=>rollback({...files,[city]:encode('other change')}),/newer asset/);
 const untouched='/unrelated.js';
 assert.equal(rollback({...files,[untouched]:'preserved'})[untouched],'preserved');
});

test('A reviewed parallel map keeps its own version prefix, budget digest and all unrelated edits',async()=>{
 const merged='// preserved later edits\n'+decode(assets[city]);
 const html=decode(assets[page]).replace(/(src="\/world63-assets\/city2d\.js\?v=[\w.-]+)"/,
  '$1-linked-preserved-life-'+sha(merged).slice(0,12)+'"');
 const parallel={...assets,[city]:encode(merged),[page]:encode(html)};
 const result=await composeR602SceneDiagnostics(parallel,pin(parallel));
 assert.ok(decode(result.files[city]).startsWith('// preserved later edits\n'));
 assert.ok(decode(result.files[page]).includes('-linked-preserved-life-'+result.report.after[city].slice(0,12)+'"'));
 assert.deepEqual(result.rollback(result.files),parallel);
});

test('Reject unknown runtime, unreviewed files, stale cache markers, ambiguous loaders and split-scene assets',async()=>{
 for(const patch of [{runtimeSHA:'1'.repeat(64)},{citySHA:'2'.repeat(64)},{pageSHA:null},{client:client+' '}])
  await assert.rejects(composeR602SceneDiagnostics(assets,{...pin(assets),...patch}));
 for(const patch of [
   {[density]:encode('other layer')},{[overlay]:encode(script)},{[render]:encode('new renderer')},
   {[city]:encode(decode(assets[city])+decode(assets[city]))},
   {[page]:encode(decode(assets[page])+decode(assets[page]))},
   {[page]:encode(decode(assets[page]).replace(/(city2d\.js\?v=[\w.-]+)"/,'$1-life-000000000000"'))}
 ]){
  const source={...assets,...patch};
  await assert.rejects(composeR602SceneDiagnostics(source,pin(source)));
 }
});
const day=86400000,worldMs=20000*day-28800000+11*3600000;
const scope={epochId:'fixture-epoch',epochAt:worldMs-day,worldVersion:5169,worldMs,sceneRevision:10,topologyRevision:2};
const context={active:true,actorScope:'a'.repeat(64),readScope:'a'.repeat(64),cid:'fixture-viewer',generation:1,worldVersion:5169,worldMs:worldMs+1000,x:0,y:0,topology:1};
function packet(version=5169){
 const view={...scope,worldVersion:version};
 const modelPlans=Array.from({length:8},(_,i)=>({
  source:'admitted-npc-model-scene-v1',ordinal:100+i,registeredCid:'fixture-cid-'+i,registeredGeneration:1,
  admissionRange:'append',originDistrict:'fixture-district',originCity:0,...view,calendarDay:20000,
  formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,
  departureLocalMs:11*3600000,returnLocalMs:11*3600000+360000,travelMs:10000,publicWaitMs:120000,
  routeUnits:280,pace:28,phase:'公共步行',pathPoints:[[i*15,i*10],[i*15+280,i*10]],
  originAnchor:{type:'街区公共步行点',confirmedHome:false},destination:{type:'public-visit',name:'公共入口'}
 }));
 return {ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,
  actualAttendanceAdded:0,addedPopulation:0,scope:view,viewerScope:context.actorScope,viewerCid:context.cid,
  viewerGeneration:1,viewport:{x:0,y:0},modelPlans};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 const tasks=[],alarms=new Set();
 let tick=0;
 const o=createFormalLocalSceneOverlay({
  now:()=>tick,fetcher:(url,opts)=>{
   const task=Promise.withResolvers();tasks.push({...task,url,opts});return task.promise;
  },
  schedule:(fn,ms)=>{assert.equal(ms,7000);alarms.add(fn);return fn},cancel:fn=>alarms.delete(fn)
 });
 const draw=(t,c=context)=>{tick=t;return o.update(c)};
 const answer=async(body,status=200)=>{tasks.at(-1).resolve(Response.json(body,{status}));await flush()};
 return {o,draw,tasks,alarms,answer,readout:()=>formatFormalLocalSceneStatus(o.status())};
}
test('Read the ordinary endpoint once. Same actor GET and POST keep only the original 12-second display',async()=>{
 const {draw,tasks,answer,o,readout}=fixture();
 assert.deepEqual(draw(0),[]);
 assert.equal(tasks.length,1);
 const {url,opts}=tasks[0];
 assert.equal(url,'/api/world/world63/society?feed=formal-local-scene');
 assert.equal(opts.method,'GET');assert.equal(opts.credentials,'same-origin');assert.equal(opts.cache,'no-store');
 assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
 assert.equal(opts.body,undefined);
 await answer(packet());
 assert.equal(draw(0).length,8);
 const newer={...context,worldVersion:5170},post={...newer,worldVersion:undefined,readScope:undefined};
 assert.equal(draw(500,newer).length,8);
 assert.ok(draw(1000,post).every(p=>p.formalPresence===false&&!p.solid&&!p.interactable));
 assert.equal(draw(8000,post).length,8);
 assert.match(readout(),/核验中（上次：核验通过）/);
 assert.equal(draw(11999,post).length,8);
 assert.equal(draw(12000,post).length,0);
 assert.equal(tasks.length,2);
 await answer(packet(5169));
 assert.equal(o.status().diagnostic,'scene-scope-mismatch');
 assert.equal(draw(12001,post).length,0);
 o.clear();
});

test('Bound both fetch and JSON decoding. An uncooperative old result cannot complete a new request',async()=>{
 for(const stage of ['fetch','body']){
  const {draw,tasks,alarms,answer,o,readout}=fixture();
  const body=Promise.withResolvers();draw(0);
  if(stage==='body'){tasks[0].resolve({ok:true,json:()=>body.promise});await flush()}
  const [timeout]=alarms;timeout();await flush();
  assert.ok(tasks[0].opts.signal.aborted);
  assert.equal(o.status().pending,false);assert.equal(alarms.size,0);
  assert.match(readout(),/核验请求超时/);
  draw(8000);assert.equal(tasks.length,2);
  tasks[0].resolve(Response.json(packet()));body.resolve(packet());await flush();
  assert.equal(o.status().pending,true);
  assert.equal(o.status().ready,false);
  await answer({ok:true,available:false,reason:'own-recent-viewport-unavailable'});
  draw(16000);assert.match(readout(),/核验中（上次：近期街景定位未确认）/);
  await answer(packet());assert.equal(draw(16001).length,8);
  o.clear();assert.equal(alarms.size,0);
 }
});

test('On scope, role, generation, visibility, topology or viewport change drop the old data immediately',async()=>{
 for(const change of [{actorScope:'new',readScope:'new'},{cid:'new'},{generation:2},{readScope:'wrong'},
   {active:false},{topology:9},{x:1001},{worldVersion:5168}]){
  const {draw,tasks,answer,o}=fixture();
  draw(0);await answer(packet());assert.equal(draw(8000).length,8);
  const old=tasks.at(-1);
  assert.equal(draw(8100,{...context,...change}).length,0);
  assert.ok(old.opts.signal.aborted);
  old.resolve(Response.json(packet()));await flush();
  assert.equal(o.status().ready,false);
  o.clear();
  assert.equal(draw(9000,{...context,worldVersion:undefined,readScope:undefined}).length,0);
  assert.equal(o.status().pending,false);
 }
});

test('No raw server error, privileged layer, over-limit row or partial application after explicit rejection',async()=>{
 const secret='actor SECRET 123456 uid https://private.invalid/';
 const sample=packet(),row=sample.modelPlans[0];
 for(const [body,status] of [
   [{ok:true,available:false,reason:secret},200],[{error:secret},401],[{error:secret},403],
   [{...sample,modelPlans:[null]},200],[{...sample,modelPlans:Array(13).fill(row)},200],
   [{...sample,sceneLayer:'committed'},200],[{...sample,modelPlans:[{...row,committedRoutine:{}}]},200],
   [{...sample,viewerScope:'new'},200],[{...sample,writes:1},200],[{...sample,viewport:{x:1001,y:0}},200]
 ]){
  const {draw,answer,o,readout}=fixture();
  draw(0);await answer(sample);assert.equal(draw(8000).length,8);
  await answer(body,status);
  assert.equal(draw(8100).length,0);assert.ok(o.status().unavailable);
  assert.doesNotMatch(JSON.stringify(o.status())+readout(),/123456|SECRET|private|fixture-|https:/);
  o.clear();
 }
});

test('Server busy retains only a still-valid view. Retrying does not move the expiry',async()=>{
 const {draw,answer,o,readout}=fixture();
 draw(0);await answer(packet());draw(8000);
 await answer({},503);
 assert.equal(draw(11999).length,8);assert.match(readout(),/服务器暂忙/);
 assert.equal(draw(12000).length,0);
 o.clear();
});

test('Repeated stale reads cannot lower a known user’s version or let a POST reestablish it',async()=>{
 const {draw,answer,tasks,o}=fixture();
 const high={...context,worldVersion:5170};
 draw(0,high);await answer(packet(5170));assert.equal(draw(1,high).length,8);
 for(const view of [context,context,{...context,readScope:undefined,worldVersion:undefined}]){
  assert.equal(draw(2,view).length,0);
  assert.equal(tasks.length,1);
 }
 draw(3,high);assert.equal(tasks.length,2);await answer(packet(5170));assert.equal(draw(4,high).length,8);
 o.clear();
});

registerR602ViewerTests(createFormalLocalSceneOverlay);

// Optional reviewed public map. No application bundle, runtime or credentials.
// The default two-file R602_PUBLIC_ASSETS contract is unchanged.
if(process.env.R602_PUBLIC_CITY_SHA||process.env.R602_PUBLIC_PAGE_SHA){
 test('preserve the separately pinned public map, loader and renderer through an exact rollback',async()=>{
  const citySHA=process.env.R602_PUBLIC_CITY_SHA,pageSHA=process.env.R602_PUBLIC_PAGE_SHA;
  assert.ok(process.env.R602_PUBLIC_ASSETS,'supply the reviewed public asset directory');
  assert.match(citySHA||'',/^[a-f0-9]{64}$/,'provide the independently reviewed public city script SHA-256');
  if(pageSHA)assert.match(pageSHA,/^[a-f0-9]{64}$/);
  const map=original(city);
  const html=pageSHA?original(page):
   '<html data-world63-owner-play><script type="module" src="/world63-assets/city2d.js?v=fixture-life-'+citySHA.slice(0,12)+'"></script></html>';
  const source={[city]:encode(map),[page]:encode(html),[overlay]:assets[overlay],[render]:assets[render]};
  const result=await composeR602SceneDiagnostics(source,{
   runtimeSHA:r602SceneSHA,citySHA,pageSHA:pageSHA||sha(html),client
  });
  assert.deepEqual(result.report.changed,[overlay,city,page]);
  assert.equal(result.report.serverChanges,0);
  assert.equal(result.report.extraRequests,0);
  assert.equal(result.files[render],source[render]);
  assert.equal(decode(result.files[overlay]),script);
  const newImport='r602-diagnostic-'+sha(script).slice(0,12);
  assert.equal(decode(result.files[city]).replace(newImport,'formal-scene-v7'),map);
  assert.ok(decode(result.files[page]).includes(result.report.after[city].slice(0,12)+'"'));
  assert.deepEqual(result.rollback(result.files),source);
  assert.throws(()=>result.rollback({...result.files,[city]:encode(map+' ')}),/newer asset/);
 });
}
