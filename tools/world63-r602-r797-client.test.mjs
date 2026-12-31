import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const sha=s=>createHash('sha256').update(s).digest('hex');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const archive=readFileSync('development/society/world63-r602-scene-r797-client.js','utf8');
const repoImport='../../site/city2d-formal-local-scene-render.js?v=formal-scene-v5';
const liveImport='./city2d-formal-local-scene-render.js?v=formal-scene-v5';
const actual=archive.replace(repoImport,liveImport);
const renderer=process.env.R602_PUBLIC_ASSETS?
 readFileSync(join(process.env.R602_PUBLIC_ASSETS,'city2d-formal-local-scene-render.js'),'utf8'):
 execFileSync('git',['show','54774d2da323734f2145ef629aa57bd9c04a7967:site/city2d-formal-local-scene-render.js'],{encoding:'utf8'});
assert.equal(sha(renderer),'d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f');
const {createFormalLocalSceneOverlay,formatFormalLocalSceneStatus}=await import(data(actual.replace(liveImport,data(renderer))));

const day=86400000,worldMs=20000*day-28800000+11*3600000,scope={epochId:'fixture',epochAt:worldMs-day,worldVersion:5169,worldMs,sceneRevision:10,topologyRevision:2};
const viewer={active:true,actorScope:'a'.repeat(64),readScope:'a'.repeat(64),cid:'fixture-viewer',generation:1,worldVersion:5169,worldMs:worldMs+1000,x:0,y:0,topology:1};
const post={...viewer,worldVersion:undefined,readScope:undefined};
function packet(c=viewer){
 const view={...scope,worldVersion:c.worldVersion??viewer.worldVersion};
 const modelPlans=Array.from({length:3},(_,i)=>({
  source:'admitted-npc-model-scene-v1',ordinal:100+i,registeredCid:'fixture-cid-'+i,registeredGeneration:1,
  admissionRange:'append',originDistrict:'fixture-district',originCity:0,...view,calendarDay:20000,
  formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,
  departureLocalMs:11*3600000,returnLocalMs:11*3600000+360000,travelMs:10000,publicWaitMs:120000,
  routeUnits:280,pace:28,phase:'公共步行',pathPoints:[[i*15,i*10],[i*15+280,i*10]],
  originAnchor:{type:'街区公共步行点',confirmedHome:false},destination:{type:'public-visit',name:'公共入口'}
 }));
 return {ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,
  actualAttendanceAdded:0,addedPopulation:0,scope:view,viewerScope:c.actorScope,viewerCid:c.cid,
  viewerGeneration:c.generation,viewport:{x:c.x,y:c.y},modelPlans};
}
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(t){
 let now=0;const requests=[],alarms=new Set();
 const o=createFormalLocalSceneOverlay({now:()=>now,fetcher:(url,options)=>{
  const task=Promise.withResolvers();requests.push({...task,url,options});return task.promise;
 },schedule:(fn,ms)=>{assert.equal(ms,7000);alarms.add(fn);return fn},cancel:fn=>alarms.delete(fn)});
 const draw=(at,c=viewer)=>{now=at;return o.update(c)};
 const send=async(p,status=200)=>{requests.at(-1).resolve(Response.json(p,{status}));await flush()};
 t.after(async()=>{o.clear();await flush();for(const r of requests){
  assert.equal(r.url,'/api/world/world63/society?feed=formal-local-scene');
  assert.equal(r.options.method,'GET');assert.equal(r.options.credentials,'same-origin');
  assert.equal(r.options.cache,'no-store');assert.equal(r.options.body,undefined);
 }});
 return {o,draw,send,requests,alarms,readout:()=>formatFormalLocalSceneStatus(o.status())};
}

test('R797 public single-layer snapshot is exactly reproducible except repository-relative renderer import',()=>{
 assert.equal(archive.split(repoImport).length,2);
 assert.equal(sha(actual),'2623a848425c4383ef1f1b62930d0616a41c8d44c27f35dff46be5d4a10b1972');
 assert.equal(actual.replace(liveImport,repoImport),archive);
 assert.doesNotMatch(actual,/layer=|localStorage|sessionStorage|innerHTML|\.post\(/i);
});

test('Only incomplete model rows can be omitted; healthy plans retain non-authoritative rendering',async t=>{
 const h=fixture(t),p=packet();
 h.draw(0);await h.send({...p,modelPlans:[p.modelPlans[0],null,{...p.modelPlans[2],destination:null}]});
 const actors=h.draw(0);
 assert.equal(actors.length,1);assert.ok(actors.every(q=>q.positionAuthority==='model-visual-only'&&!q.formalPresence&&!q.solid&&!q.interactable));
 assert.equal(h.o.status().omittedPlans,2);assert.match(h.readout(),/2 条计划格式待核验/);
});

test('Non-model authority, over-limit packets, all-incomplete and protected extra layers reject as a whole',async t=>{
 const p=packet(),row=p.modelPlans[0];
 const bad=[{...p,modelPlans:[row,{...row,formalAssignment:true}]},
  {...p,modelPlans:[row,{...row,committedRoutine:{}}]}, {...p,modelPlans:[null,{...row,destination:null}]},
  {...p,modelPlans:Array(13).fill(null)}, {...p,sceneLayer:'committed'},
  {...p,sceneDensityMode:'dense'}, {...p,committedLayerAvailable:true},
  {...p,viewerCid:'different'}, {...p,writes:1}];
 for(const reply of bad){
  const h=fixture(t);h.draw(0);await h.send(p);assert.equal(h.draw(8000).length,3);
  await h.send(reply);assert.equal(h.draw(8001).length,0);assert.equal(h.o.status().ready,false);
 }
});

test('Immediate scope clearing retains original launch throttle; only reauthenticated new role can start after it',async t=>{
 const h=fixture(t);h.draw(0);
 const other={...viewer,actorScope:'new',readScope:'new',cid:'new-cid',generation:2};
 assert.deepEqual(h.draw(1,{...other,worldVersion:undefined,readScope:undefined}),[]);
 assert.equal(h.requests[0].options.signal.aborted,true);
 const old=h.requests[0];old.resolve(Response.json(packet()));await flush();
 assert.deepEqual(h.draw(2,other),[]);assert.equal(h.requests.length,1);
 assert.deepEqual(h.draw(7999,other),[]);assert.equal(h.requests.length,1);
 h.draw(8000,other);assert.equal(h.requests.length,2);
 await h.send(packet(other));assert.equal(h.draw(8001,other).length,3);
 assert.ok(h.o.status().ready);
});

test('Read-only model stays only for original 12 seconds across monotonic authenticated reads and POST omission',async t=>{
 const h=fixture(t);h.draw(0);await h.send(packet());assert.equal(h.draw(0).length,3);
 const newer={...viewer,worldVersion:5170};
 assert.equal(h.draw(500,newer).length,3);assert.equal(h.draw(8000,post).length,3);
 assert.equal(h.draw(11999,post).length,3);assert.equal(h.draw(12000,post).length,0);
 await h.send(packet());assert.equal(h.o.status().diagnostic,'scene-scope-mismatch');
 assert.equal(h.draw(12001,post).length,0);
});

test('Uncooperative fetch or JSON body reaches deadline and never replaces a newer public read',async t=>{
 for(const stage of ['fetch','body']){
  const h=fixture(t);h.draw(0);const old=h.requests[0],body=Promise.withResolvers();
  if(stage==='body'){old.resolve({ok:true,json:()=>body.promise});await flush()}
  h.draw(7000);[...h.alarms][0]();await flush();assert.equal(h.o.status().pending,false);
  assert.equal(old.options.signal.aborted,true);assert.match(h.readout(),/核验请求超时/);
  h.draw(8000);assert.equal(h.requests.length,2);old.resolve(Response.json(packet()));body.resolve(packet());await flush();
  assert.equal(h.o.status().pending,true);assert.equal(h.o.status().ready,false);await h.send(packet());
  assert.equal(h.draw(8001).length,3);
 }
});

test('Untrusted reason and stale version are never shown or allowed to restore old scene',async t=>{
 const h=fixture(t),high={...viewer,worldVersion:5170};h.draw(0,high);await h.send(packet(high));assert.equal(h.draw(1,high).length,3);
 for(const c of [viewer,viewer,post]){assert.equal(h.draw(2,c).length,0);assert.equal(h.requests.length,1)}
 h.draw(8000,high);assert.equal(h.requests.length,2);
 await h.send({ok:true,available:false,reason:'private fixture secret https://example.invalid/'});
 assert.equal(h.o.status().diagnostic,'server-scene-unavailable');
 assert.doesNotMatch(JSON.stringify(h.o.status())+h.readout(),/fixture|secret|https:/);
});
