import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
import {footGait} from '../../../../site/city2d-journey-guide.js';
const {pin,view,original}=await linksFixture(),folder=new URL('../rail-map/',import.meta.url);
const read=p=>readFileSync(new URL(p,folder));
const from=await view.locate('road-964043736',pin),to=await view.locate('plot-ginkgo-1761',pin);
const district=await view.district(from.district,pin),ground=streetGround(district,original),route=ground.walk(from.point,to.point,{limit:6000});
assert.equal(route.points.length,7);assert.ok(route.distanceM*24>720);
const pace=footGait({moving:true,formal:true,outside:true,stride:{walk:155,speed:315,canRun:true}}).pace;
assert.equal(pace,36);const twoSeconds=pace*2;
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-walk-budget.invalid',user='isolated-budget';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
function refine(points,stride=4){
 const out=[];
 for(let n=1;n<points.length;n++){
  const a=points[n-1],b=points[n],len=Math.hypot(b[0]-a[0],b[1]-a[1]),segments=Math.ceil(len/stride);
  for(let i=1;i<=segments;i++)out.push(i===segments?b:a.map((v,j)=>v+(b[j]-v)*i/segments));
 }
 return out;
}
const path=refine(route.points);
async function setup(t,{slow=false}={}){
 const {d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[from.district,[null,null,null,from.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:from.id,migration:{ok:true,
  pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:from.point[0],y:from.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action='pose',body=null,extra={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v] of Object.entries(extra))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 let posts=0;const replies=[],base='/world63-map/'+pin.revision+'/';
 let release,started;const receive=new Promise(r=>release=r),begin=new Promise(r=>started=r);
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,moving=action==='pose'&&body?.action==='move';
  if(moving)posts++;
  const result=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(moving){const data=await result.clone().json();replies.push(data);
   if(slow&&posts===1){started();await receive}}
  return result;
 });
 const session=await openRebuildSession(binding);
 assert.deepEqual(session.saved().point,from.point);
 return {session,replies,posts:()=>posts,begin,release,clock,set,call,actual:async()=>(await call()).json(),
  tick:ms=>{clock.motionMs+=ms;clock.worldMs+=Math.round(ms*1.5)}};
}
test('the actual original owner rejects the old unbounded 120-second HTTP path, despite genuine elapsed time',async t=>{
 const {session,tick,actual,call}=await setup(t);
 const initial=await actual();tick(120000);
 const r=await call('pose',{pin,action:'move',seq:initial.pose.seq,points:path,acceptPrefix:true});
 const body=await r.json();assert.equal(body.reason,'too-fast');
 assert.deepEqual((await actual()).pose.point,from.point);
 assert.deepEqual(session.saved().point,from.point);
});
test('the same real signed waypoint path succeeds in bounded two-second ordinary walking windows',async t=>{
 const {session,tick,replies,actual}=await setup(t);let i=0;
 while(i<path.length){
  let used=0,at=session.street();
  while(i<path.length){const p=path[i],d=Math.hypot(p[0]-at[0],p[1]-at[1]);if(used+d>twoSeconds)break;
   assert.ok(ground.clear(at,p));session.mark(p);at=p;used+=d;i++}
  tick(2000);assert.ok(await session.flush());assert.deepEqual(session.saved().point,at);assert.equal(session.movementBackpressure(),false);
 }
 assert.deepEqual(session.saved().point,to.point);assert.deepEqual((await actual()).pose.point,to.point);
 assert.ok(replies.length>=12);assert.ok(replies.every(v=>v.ok));
});
test('slow actual original movement response keeps unconfirmed plus queued path under the reviewed street limit; resume without replay',async t=>{
 const {session,tick,begin,release,replies,actual,posts}=await setup(t,{slow:true});let i=0;
 let at=session.street(),used=0;
 while(i<path.length){const p=path[i],d=Math.hypot(p[0]-at[0],p[1]-at[1]);if(used+d>twoSeconds)break;
  session.mark(p);at=p;used+=d;i++}
 tick(2000);session.advance(1000);await begin;
 assert.equal(posts(),1);assert.deepEqual(session.saved().point,from.point);
 assert.deepEqual((await actual()).pose.point,at);
 // The next original owner's response is held, not forged. Continue actual
 // legal walking only until the client reports its real bounded backlog.
 tick(15000);
 while(i<path.length&&!session.movementBackpressure()){
  const p=path[i++],d=Math.hypot(p[0]-at[0],p[1]-at[1]);session.mark(p);at=p;used+=d;
 }
 assert.equal(session.movementBackpressure(),true);assert.ok(used>=456&&used<465);
 assert.equal(posts(),1);assert.ok(i<path.length);assert.deepEqual(session.street(),at);
 release();assert.ok(await session.flush());assert.equal(session.movementBackpressure(),false);
 assert.deepEqual(session.saved().point,at);assert.equal(posts(),2);assert.ok(replies.every(v=>v.ok));
 while(i<path.length){
  let length=0;at=session.street();
  while(i<path.length){const p=path[i],d=Math.hypot(p[0]-at[0],p[1]-at[1]);if(length+d>twoSeconds)break;
   session.mark(p);at=p;length+=d;i++}
  tick(2000);assert.ok(await session.flush());
 }
 assert.deepEqual((await actual()).pose.point,to.point);assert.deepEqual(session.saved().point,to.point);
 assert.ok(replies.every(v=>v.ok));
});

test('a completed original receipt plus unsent actual tail survive a same-tab cold reopen before the next heartbeat',async t=>{
 const values=new Map(),descriptors=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [key,old] of descriptors){if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]}});
 const {session,tick,begin,release,actual,posts}=await setup(t,{slow:true});
 const first=path[1],last=path[3];
 session.mark(path[0]);session.mark(first);tick(2000);session.advance(1000);await begin;
 assert.equal(posts(),1);assert.deepEqual((await actual()).pose.point,first);
 session.mark(path[2]);session.mark(last);release();
 // Wait only for the known held response to finish; no extra original POST
 // or periodic server read is involved.
 for(let n=0;n<100&&JSON.stringify(session.saved().point)!==JSON.stringify(first);n++)await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(session.saved().point,first);assert.deepEqual(session.street(),last);
 const stored=Array.from(values.values()).map(JSON.parse).find(v=>Array.isArray(v.tail));
 assert.deepEqual(stored.request.points.at(-1),first);assert.deepEqual(stored.tail.at(-1),last);
 const cold=await openRebuildSession(binding);
 assert.deepEqual(cold.saved().point,first);assert.deepEqual(cold.street(),last);assert.equal(cold.fault(),null);
 tick(2000);assert(await cold.flush());assert.equal(posts(),2);
 assert.deepEqual((await actual()).pose.point,last);assert.equal(values.size,0);
});

test('real signed during-flight tail survives abrupt tab death BEFORE response and without pagehide',async t=>{
 const values=new Map(),descriptors=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of descriptors){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,begin,release,actual,posts}=await setup(t,{slow:true});
 const first=path[1],last=path[3];session.mark(path[0]);session.mark(first);tick(2000);session.advance(1000);await begin;
 assert.equal(posts(),1);assert.deepEqual((await actual()).pose.point,first);
 session.mark(path[2]);session.mark(last);assert.deepEqual(session.street(),last);
 const stored=Array.from(values.values()).map(JSON.parse).find(v=>Array.isArray(v.tail));
 assert.deepEqual(stored.tail.at(-1),last);assert.deepEqual(stored.request.points.at(-1),first);
 // Simulated abrupt tab death, no pagehide and no original ACK delivered
 // to the old renderer before cold reopening the same authenticated tab.
 try{
  const cold=await openRebuildSession(binding);
  assert.deepEqual(cold.saved().point,first);assert.deepEqual(cold.street(),last);assert.equal(posts(),1);
  tick(2000);assert(await cold.flush());assert.equal(posts(),2);
  assert.deepEqual((await actual()).pose.point,last);
 }finally{release()}
});

test('actual legal arrival before first heartbeat is retained after abrupt renderer loss, no old POST',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,actual,posts}=await setup(t);
 const last=path[1];assert.ok(ground.clear(from.point,path[0]));assert.ok(ground.clear(path[0],last));
 session.mark(path[0]);session.mark(last);
 assert.deepEqual(session.street(),last);assert.equal(posts(),0);assert.deepEqual((await actual()).pose.point,from.point);
 const cold=await openRebuildSession(binding);assert.equal(posts(),0);
 assert.deepEqual(cold.saved().point,from.point);
 assert.deepEqual(cold.street(),last,'actual unattempted pre-heartbeat foot is missing');
 assert.equal(cold.canRecoverMovement(),true);
 assert.equal(await cold.recoverMovementFault(),true);assert.equal(posts(),0);
 tick(2000);assert.equal(await cold.flush(),true);assert.equal(posts(),1);
 assert.deepEqual((await actual()).pose.point,last);assert.deepEqual(cold.saved().point,last);
 assert.equal(values.size,0);
});

test('cannot ambiguously POST while an unattempted durable draft cannot be replaced or removed, then recover one real write',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 let readonly=false;
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>{if(readonly)throw Error('quota');values.set(k,v)},removeItem:k=>{if(readonly)throw Error('quota');values.delete(k)}},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,actual,posts}=await setup(t),last=path[1];
 session.mark(path[0]);session.mark(last);
 const draft=()=>[...values.values()].map(JSON.parse).find(v=>Array.isArray(v.tail));
 assert.equal(draft().draft,true);assert.deepEqual(draft().request.points.at(-1),last);
 readonly=true;tick(2000);
 assert.equal(await session.flush(),false);assert.equal(posts(),0);
 assert.deepEqual(session.street(),last);assert.deepEqual((await actual()).pose.point,from.point);
 assert.equal(draft().draft,true);
 readonly=false;assert.ok(await session.recoverMovementFault());assert.equal(posts(),0);
 assert.ok(await session.flush());assert.equal(posts(),1);assert.deepEqual((await actual()).pose.point,last);assert.equal(values.size,0);
});

test('attempted marker replaces prior draft before the actual held POST reaches the original owner',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,begin,release,actual,posts}=await setup(t,{slow:true}),last=path[1];
 const draft=()=>[...values.values()].map(JSON.parse).find(v=>Array.isArray(v.tail));
 session.mark(path[0]);session.mark(last);assert.equal(draft().draft,true);assert.equal(posts(),0);
 tick(2000);session.advance(1000);await begin;
 try{
  assert.equal(draft().draft,undefined);assert.equal(posts(),1);
  const cold=await openRebuildSession(binding);
  assert.deepEqual(cold.saved().point,last);assert.deepEqual(cold.street(),last);assert.equal(posts(),1);
  assert.equal(values.size,0);
 }finally{release()}
});

test('no available local storage and no earlier durable draft does not block the original normal save',async t=>{
 const ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:()=>{throw Error('unavailable')},setItem:()=>{throw Error('unavailable')},removeItem:()=>{throw Error('unavailable')}},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,actual,posts}=await setup(t),last=path[1];
 session.mark(path[0]);session.mark(last);tick(2000);assert.equal(await session.flush(),true);
 assert.equal(posts(),1);assert.deepEqual((await actual()).pose.point,last);
});

test('real new CID with the same public scope and original birth does not inherit the prior-life unattempted draft',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,actual,posts,set}=await setup(t),initial=await actual(),last=path[1];
 session.mark(path[0]);session.mark(last);assert.equal(posts(),0);
 const oldBytes=[...values.entries()];set(user,{cid:'replacement-ordinary-draft'});
 const fresh=await actual();assert.equal(fresh.scope,initial.scope);assert.notEqual(fresh.ordinaryLocalLife,initial.ordinaryLocalLife);
 assert.deepEqual(fresh.pose.point,from.point);
 const cold=await openRebuildSession(binding);
 assert.deepEqual(cold.street(),from.point);assert.equal(cold.canRecoverMovement(),false);
 assert.equal(await cold.recoverMovementFault(),false);assert.equal(posts(),0);
 assert.deepEqual([...values.entries()],oldBytes);
});

test('a real different official same-life point from another tab defeats a stale local unattempted draft',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,actual,posts,call}=await setup(t),initial=await actual(),last=path[1],other=path[3];
 session.mark(path[0]);session.mark(last);assert.equal(posts(),0);tick(2000);
 const r=await call('pose',{pin,action:'move',seq:initial.pose.seq,points:path.slice(0,4)});
 assert.equal(r.status,200);const received=await r.json();assert.ok(received.ok);assert.deepEqual(received.pose.point,other);
 const cold=await openRebuildSession(binding);assert.deepEqual(cold.street(),other);
 assert.equal(cold.canRecoverMovement(),false);assert.equal(await cold.flush(),true);assert.equal(posts(),0);
 assert.deepEqual((await actual()).pose.point,other);
});

test('same actual endpoint from another owner page after draft cold open is authoritative position, not a duplicate request',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,actual,posts,call}=await setup(t),initial=await actual(),last=path[1];
 session.mark(path[0]);session.mark(last);assert.equal(posts(),0);
 const cold=await openRebuildSession(binding);assert.deepEqual(cold.street(),last);assert.equal(cold.canRecoverMovement(),true);
 tick(2000);
 const another=await call('pose',{pin,action:'move',seq:initial.pose.seq,points:path.slice(0,2)});
 const receipt=await another.json();assert.ok(receipt.ok);assert.deepEqual(receipt.pose.point,last);assert.equal(posts(),0);
 assert.ok(await cold.recoverMovementFault(),'same legitimate current formal foot must not remain frozen');
 assert.equal(cold.fault(),null);assert.deepEqual(cold.saved().point,last);assert.equal(posts(),0);
 tick(2000);cold.mark(path[2]);assert.ok(await cold.flush());assert.equal(posts(),1);
 assert.deepEqual((await actual()).pose.point,path[2]);
});
