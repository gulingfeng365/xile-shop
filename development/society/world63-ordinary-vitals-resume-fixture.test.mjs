import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

// Offline proposed lifecycle/read-slot contract, not a product import. The
// meter renderer is real; all identities, requests, lifecycle events and
// replies below are local fixtures. Neither suite invokes fetch or a clock.
const read=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const archived=JSON.parse(read('../release/r132-walking-reload.json'));
const readHandler=read('./world63-auth-entry.mjs');
const client=read('../../site/city2d-society.js');
const builder=read('../../tools/build-city2d-worker.py');
assert.equal(archived.release,'R132');
assert.ok(readHandler.includes('worldVersion:version')&&readHandler.includes('readOnly:true'));
assert.ok(archived.patches.some(p=>p.path==='/city2d-society.js'&&p.b.includes('pedestrianReadIdentity?.cid===data?.me?.cid')));
assert.ok(client.includes("if(busy){if(command&&command.type!=='pulse')")&&client.includes('ownerEquipmentRead.pump()'));
assert.ok(builder.includes("const endpoint='/api/world/world63/society'"));

const fixtureCid='fictional-ci-only-role',otherCid='another-fictional-role';
const scope='b'.repeat(64),otherScope='c'.repeat(64);
const same=(a,b)=>valid(a)&&valid(b)&&a.cid===b.cid&&a.scope===b.scope&&a.generation===b.generation;
const valid=key=>!!key&&typeof key.cid==='string'&&key.cid.length>0&&key.cid.length<=128&&key.cid===key.cid.trim()&&
 /^[a-f0-9]{64}$/.test(key.scope)&&Number.isSafeInteger(key.generation)&&key.generation>0;
const condition=(h,sh)=>({health:{value:h,max:100},shield:{value:sh,max:30}});
const packet=(version,h,sh,cid=fixtureCid,scopeValue=scope,generation=1)=>({
 readOnly:true,visualReturnScope:scopeValue,worldVersion:version,me:{cid,generation,sceneCondition:condition(h,sh)}
});
const idOf=p=>p?.readOnly===true?{scope:p.visualReturnScope,cid:p.me?.cid,generation:p.me?.generation}:null;
const role=(cid=fixtureCid,version=40)=>({scope,cid,generation:1,version});
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};

function hud(){
 const rows=['health','shield'].map(key=>{
  const count={textContent:''},label={hidden:true,querySelector:()=>count};
  return {dataset:{vital:key},parentElement:label,count,value:0,max:key==='health'?100:30};
 });
 const panel={hidden:true,querySelectorAll:()=>rows,querySelector:()=>null};
 const paint=bindSceneCondition(panel);paint(condition(91,22));
 return {paint,read:()=>rows.map(r=>r.count.textContent),snapshot:()=>({hidden:panel.hidden,values:rows.map(r=>r.count.textContent)})};
}

function gate({hidden,current,read,paint,stale}){
 let episode=0,away=false;
 const leave=()=>{if(!away){away=true;episode++}};
 const enter=async()=>{
  if(hidden()||!away)return;
  away=false;
  const id=episode,expect=current();
  if(!valid(expect))return stale();
  let res;
  try{res=await read({method:'GET',cache:'no-store',credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'}})}
  catch{if(id===episode&&!hidden())stale();return}
  if(id!==episode||hidden())return;
  const latest=current(),data=res?.data;
  if(res?.status!==200||!same(expect,latest)||!same(expect,idOf(data))||
     !Number.isSafeInteger(data?.worldVersion)||data.worldVersion<latest.version||!data.me?.sceneCondition)return stale();
  paint(data.me.sceneCondition,data.worldVersion);
 };
 return {visibility:()=>hidden()?leave():enter(),pageshow:e=>e.persisted?enter():undefined,pagehide:leave};
}

function eventHarness(invalidIdentity=false){
 const H=hud(),asks=[],commits=[],stales=[];
 let key=invalidIdentity?null:role(),hidden=false;
 const events=gate({
  hidden:()=>hidden,current:()=>key,read:o=>new Promise(resolve=>asks.push({o,resolve})),
  paint:(scene,version)=>{commits.push({scene,version});H.paint(scene);key={...key,version}},
  stale:()=>stales.push(true),
 });
 return {events,asks,commits,stales,setKey:v=>{key=v},setHidden:v=>{hidden=v},display:H.read,
  leave(){hidden=true;events.visibility();events.pagehide();hidden=false}};
}

test('event: cold startup pageshow does not request an extra read',async()=>{
 const f=eventHarness();await f.events.pageshow({persisted:false});assert.equal(f.asks.length,0);
});
test('event: visibility before pageshow requests one bodyless read',async()=>{
 const f=eventHarness();f.leave();const first=f.events.visibility();await f.events.pageshow({persisted:true});
 assert.equal(f.asks.length,1);assert.equal(f.asks[0].o.method,'GET');assert.equal(Object.hasOwn(f.asks[0].o,'body'),false);
 f.asks[0].resolve({status:200,data:packet(41,83,14)});await first;
 assert.deepEqual([f.commits.length,f.display()],[1,['83/100','14/30']]);
});
test('event: late visibility after completed pageshow read still deduplicates',async()=>{
 const f=eventHarness();f.leave();const first=f.events.pageshow({persisted:true});
 f.asks[0].resolve({status:200,data:packet(41,83,14)});await first;
 await f.events.visibility();assert.equal(f.asks.length,1);
 f.leave();const second=f.events.visibility();f.asks[1].resolve({status:200,data:packet(42,97,25)});await second;
 assert.deepEqual([f.asks.length,f.display()],[2,['97/100','25/30']]);
});
test('event: persisted pageshow while hidden waits for the single visible read',async()=>{
 const f=eventHarness();f.setHidden(true);f.events.pagehide();await f.events.pageshow({persisted:true});assert.equal(f.asks.length,0);
 f.setHidden(false);const e=f.events.visibility();f.asks[0].resolve({status:200,data:packet(41,86,18)});await e;assert.equal(f.commits.length,1);
});
test('event: same scope and generation but another native role is rejected',async()=>{
 const f=eventHarness();f.leave();const e=f.events.visibility();f.asks[0].resolve({status:200,data:packet(41,1,0,otherCid,scope,1)});await e;
 assert.deepEqual([f.commits.length,f.stales.length,f.display()],[0,1,['91/100','22/30']]);
});
test('event: same CID cannot substitute a different scope or generation',async()=>{
 for(const [q,gen] of [[otherScope,1],[scope,2]]){
  const f=eventHarness();f.leave();const e=f.events.visibility();f.asks[0].resolve({status:200,data:packet(41,1,0,fixtureCid,q,gen)});await e;
  assert.deepEqual([f.commits.length,f.stales.length],[0,1]);
 }
});
test('event: old reply does not paint after the trusted current role changes',async()=>{
 const f=eventHarness();f.leave();const e=f.events.visibility();f.setKey(role(otherCid,41));
 f.asks[0].resolve({status:200,data:packet(41,83,14)});await e;
 assert.deepEqual([f.commits.length,f.stales.length],[0,1]);
});
test('event: unverified identity sends no read; 401 and 503 do not invent values',async()=>{
 const x=eventHarness(true);x.leave();await x.events.visibility();assert.deepEqual([x.asks.length,x.stales.length],[0,1]);
 for(const status of [401,503]){
  const f=eventHarness();f.leave();const e=f.events.visibility();f.asks[0].resolve({status});await e;
  assert.deepEqual([f.commits.length,f.stales.length,f.display()],[0,1,['91/100','22/30']]);
 }
});
test('event: prior return and lower-version replies do not overwrite newer values',async()=>{
 const f=eventHarness();f.leave();const first=f.events.visibility();f.leave();const second=f.events.pageshow({persisted:true});
 f.asks[1].resolve({status:200,data:packet(43,97,25)});await second;
 f.asks[0].resolve({status:200,data:packet(41,2,3)});await first;
 await f.events.visibility();assert.deepEqual([f.asks.length,f.commits.length,f.display()],[2,1,['97/100','25/30']]);
 f.leave();const third=f.events.visibility();f.asks[2].resolve({status:200,data:packet(42,3,9)});await third;
 assert.deepEqual([f.commits.length,f.stales.length,f.display()],[1,1,['97/100','25/30']]);
});

const request={path:'/api/world/world63/society',method:'GET',body:undefined};
const reply=(version,health,shield,cid=fixtureCid)=>({
 status:200,readOnly:true,version,proof:role(cid),scene:condition(health,shield)
});
function sharedReadHarness(){
 let active=null,queued=null,epoch=0,left=false,served=-1,current=role(),version=9;
 const sends=[],accepted=[],notes=[],H=hud();
 function pump(){
  if(active||!queued)return;
  const q=queued;queued=null;
  if(q.epoch!==epoch||!same(q.proof,current)){q.ack.resolve(null);return}
  start(q.epoch,q.proof,q.ack);
 }
 function start(e,k,ack){
  const wire=deferred();
  const task={kind:'get',epoch:e,proof:k,ack:ack??deferred()};
  active=task;sends.push({epoch:e,options:request,resolve:wire.resolve});
  wire.promise.then(value=>{if(active===task)active=null;task.ack.resolve(value);pump()});
  return task.ack.promise;
 }
 function ask(){
  if(active?.kind==='get'&&active.epoch===epoch&&same(active.proof,current))return active.ack.promise;
  if(queued?.epoch===epoch&&same(queued.proof,current))return queued.ack.promise;
  if(active){const ack=deferred();queued={epoch,proof:current,ack};return ack.promise}
  return start(epoch,current);
 }
 async function resumeEvent(){
  if(served===epoch)return;
  served=epoch;
  const e=epoch,prior=current,answer=await ask();
  if(e!==epoch||!same(prior,current))return;
  if(answer?.status===401||answer?.status===403||answer?.status===200&&!same(answer.proof,current)){
   H.paint(undefined);notes.push('identity-unverified');return;
  }
  if(answer?.status!==200||answer.readOnly!==true||answer.version<version){notes.push('stale');return}
  version=answer.version;accepted.push(version);H.paint(answer.scene);
 }
 return {ask,resumeEvent,forceBusy(){const marker={kind:'external'};active=marker;return ()=>{if(active===marker)active=null;pump()}},
  leave(){if(!left){epoch++;left=true}},visible(){left=false},sends,accepted,notes,hud:H.snapshot};
}

test('read slot: both events share a poll already issued for this return and role',async()=>{
 const r=sharedReadHarness();r.leave();r.visible();const poll=r.ask(),a=r.resumeEvent();await r.resumeEvent();assert.equal(r.sends.length,1);
 r.sends[0].resolve(reply(10,83,14));await Promise.all([poll,a]);assert.deepEqual([r.accepted,r.hud().values],[[10],['83/100','14/30']]);
});
test('read slot: do not use last return poll; queue one fresh read',async()=>{
 const r=sharedReadHarness(),poll=r.ask();r.leave();r.visible();const a=r.resumeEvent();await r.resumeEvent();assert.equal(r.sends.length,1);
 r.sends[0].resolve(reply(10,60,2));await poll;assert.equal(r.sends.length,2);assert.deepEqual(r.hud().values,['91/100','22/30']);
 r.sends[1].resolve(reply(11,85,19));await a;assert.deepEqual([r.accepted,r.hud().values],[[11],['85/100','19/30']]);
});
test('read slot: when another operation owns the slot, send only one GET after it',async()=>{
 const r=sharedReadHarness(),finish=r.forceBusy();r.leave();r.visible();const a=r.resumeEvent();await r.resumeEvent();
 assert.equal(r.sends.length,0);finish();assert.equal(r.sends.length,1);
 r.sends[0].resolve(reply(11,87,21));await a;
 assert.deepEqual([r.sends[0].options.method,r.sends[0].options.body],['GET',undefined]);
});
test('read slot: temporary 503 preserves confirmed values and marks stale once',async()=>{
 const r=sharedReadHarness();r.leave();r.visible();const a=r.resumeEvent();r.sends[0].resolve({status:503});await a;await r.resumeEvent();
 assert.deepEqual([r.sends.length,r.accepted,r.notes,r.hud()],[1,[],['stale'],{hidden:false,values:['91/100','22/30']}]);
});
test('read slot: 401 or definitive identity mismatch hides the old display',async()=>{
 for(const value of [{status:401},reply(11,100,30,otherCid)]){
  const r=sharedReadHarness();r.leave();r.visible();const a=r.resumeEvent();r.sends[0].resolve(value);await a;
  assert.deepEqual([r.accepted,r.notes,r.hud()],[[],['identity-unverified'],{hidden:true,values:['','']}]);
 }
});
