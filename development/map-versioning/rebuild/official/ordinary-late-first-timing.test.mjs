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
async function setup(t,{slow=false,onMove,onRead,holdRetry=false}={}){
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
 let posts=0,ownerReads=0;const replies=[],requests=[],base='/world63-map/'+pin.revision+'/';
 let release,started;const receive=new Promise(r=>release=r),begin=new Promise(r=>started=r);
 let retryRelease,retryStarted;const retryGate=new Promise(r=>retryRelease=r),retryBegin=new Promise(r=>retryStarted=r);
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,moving=action==='pose'&&body?.action==='move';
  if(moving){posts++;requests.push(body);onMove?.(posts,clock);if(slow&&posts===1){started();await receive}}else if(action==='pose'&&!body){ownerReads++;if(onRead?.(ownerReads))return new Response('temporary gateway outage',{status:503})}
  const result=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(moving){const data=await result.clone().json();replies.push(data);if(holdRetry&&posts===3){retryStarted();await retryGate}}
  return result;
 });
 const session=await openRebuildSession(binding);
 assert.deepEqual(session.saved().point,from.point);
 return {session,replies,requests,ownerReads:()=>ownerReads,posts:()=>posts,begin,release,retryBegin,retryRelease,clock,set,call,actual:async()=>(await call()).json(),
  tick:ms=>{clock.motionMs+=ms;clock.worldMs+=Math.round(ms*1.5)}};
}

function tabStore(t){
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 return values;
}


async function lateFirst(t,options={}){
 const values=tabStore(t),f=await setup(t,{...options,slow:true});
 const {session,actual,tick,begin,release,posts,replies,requests,ownerReads}=f;
 const first=path[1];session.mark(path[0]);session.mark(first);tick(500);session.advance(1000);await begin;
 assert.equal(posts(),1);assert.deepEqual((await actual()).pose.point,from.point);
 let last=first,distance=0;
 for(let i=2;i<22;i++){
  const p=path[i];assert.ok(ground.clear(last,p));
  const d=Math.hypot(p[0]-last[0],p[1]-last[1]);tick(Math.ceil(d/pace*1000));distance+=d;
  session.mark(p);last=p;
 }
 assert.ok(distance>24&&distance<456);assert.equal(session.movementBackpressure(),false);
 assert.deepEqual(session.street(),last);
 try{release();assert.equal(await session.flush(),false)}
 finally{release()}
 const owner=await actual();
 assert.equal(posts(),2);assert.deepEqual(replies.map(r=>r.reason??'ok'),['ok','too-fast']);
 assert.deepEqual(owner.pose.point,first);assert.equal(owner.pose.motionMs,f.clock.motionMs);
 assert.deepEqual(session.street(),last);assert.ok(session.timingAutomaticPending());
 const journal=[...values.values()].map(JSON.parse).find(v=>v.request?.action==='move');
 assert.deepEqual(journal.request.points.at(-1),last);assert.ok(!journal.draft);
 return {...f,values,first,last,distance};
}
async function awaitDone(session){
 for(let i=0;i<100&&session.timingAutomaticPending();i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(session.timingAutomaticPending(),false);
}
test('real delayed first POST arrival does not rewind real normal tail; exactly one foreground auto same-owner check and normal original retry',async t=>{
 const f=await lateFirst(t),{session,tick,actual,posts,ownerReads,last,first,requests,replies,values}=f;
 const changes=[];session.listen((x,y)=>changes.push([x,y]));const initialReads=ownerReads();
 for(let i=0;i<10;i++)session.advance(i*1000,()=>true);
 assert.equal(posts(),2);assert.equal(ownerReads(),initialReads);
 tick(1000);await new Promise(r=>setTimeout(r,600));
 session.advance(30000,()=>true);await awaitDone(session);
 assert.equal(posts(),3);assert.equal(ownerReads(),initialReads+1);
 assert.ok(replies.at(-1).ok);assert.deepEqual(requests[1],requests[2]);
 assert.deepEqual((await actual()).pose.point,last);assert.deepEqual(session.street(),last);
 assert.equal(session.fault(),null);assert.equal(values.size,0);
 assert.deepEqual(changes,[['movement-time-synced',undefined]]);
 console.log('actual late first',JSON.stringify({first,last,distance:f.distance,posts:posts(),exceptionalReads:ownerReads()-initialReads}));
});
test('late first timing auto reads once if owner motion still insufficient, stays exact; explicit original fresh recovery resumes',async t=>{
 const f=await lateFirst(t),{session,tick,actual,posts,ownerReads,last,first,requests}=f,reads=ownerReads();
 await new Promise(r=>setTimeout(r,600));session.advance(30000,()=>true);await awaitDone(session);
 assert.equal(posts(),2);assert.equal(ownerReads(),reads+1);assert.deepEqual(session.street(),last);assert.ok(session.canRecoverMovement());
 for(let i=0;i<10;i++)session.advance(31000+i*1000,()=>true);
 assert.equal(posts(),2);assert.equal(ownerReads(),reads+1);assert.deepEqual((await actual()).pose.point,first);
 tick(1500);await new Promise(r=>setTimeout(r,1100));assert.ok(await session.recoverMovementFault());
 assert.equal(posts(),3);assert.equal(ownerReads(),reads+2);
 assert.deepEqual(requests[1],requests[2]);assert.deepEqual((await actual()).pose.point,last);
 assert.equal(session.fault(),null);
});
test('cold actual too-fast attempted marker remains unknown and actual local foot, never enables auto replay',async t=>{
 const f=await lateFirst(t),{session,tick,actual,posts,ownerReads,last,first,values}=f;
 const journal=[...values.entries()],cold=await openRebuildSession(binding);
 assert.equal(cold.timingAutomaticPending(),false);assert.ok(cold.canRecoverMovement());
 assert.deepEqual(cold.street(),last);assert.deepEqual(cold.saved().point,first);
 tick(2000);await new Promise(r=>setTimeout(r,600));const reads=ownerReads();
 for(let i=0;i<10;i++)cold.advance(i*1000,()=>true);
 assert.equal(ownerReads(),reads);assert.equal(posts(),2);
 assert.equal(await cold.recoverMovementFault(),false);assert.equal(posts(),2);
 assert.deepEqual(cold.street(),last);assert.deepEqual((await actual()).pose.point,first);
 assert.deepEqual([...values.entries()],journal);
});
test('actual too-fast same public scope new CID cannot inherit one scheduled old timing retry',async t=>{
 const f=await lateFirst(t),{session,tick,actual,posts,ownerReads,last,first,set,values}=f;
 const old=await actual(),journal=[...values.entries()];
 set(user,{cid:'new-late-first-cid'});
 const newer=await actual();assert.equal(newer.scope,old.scope);assert.notEqual(newer.ordinaryLocalLife,old.ordinaryLocalLife);
 tick(1500);await new Promise(r=>setTimeout(r,600));const reads=ownerReads();
 session.advance(30000,()=>true);await awaitDone(session);
 assert.equal(ownerReads(),reads+1);assert.equal(posts(),2);assert.deepEqual(session.street(),last);
 assert.ok(session.fault());assert.deepEqual([...values.entries()],journal);
 assert.deepEqual((await actual()).pose.point,newer.pose.point);
});
test('stale rendered page does not start scheduled late timing check until bound foreground owner remains current',async t=>{
 const f=await lateFirst(t),{session,tick,posts,ownerReads,last}=f;
 tick(1000);await new Promise(r=>setTimeout(r,600));const reads=ownerReads();
 for(let i=0;i<10;i++)session.advance(30000+i*1000,()=>false);
 assert.equal(posts(),2);assert.equal(ownerReads(),reads);assert.deepEqual(session.street(),last);
 session.advance(50000,()=>true);await awaitDone(session);
 assert.equal(posts(),3);assert.equal(ownerReads(),reads+1);assert.equal(session.fault(),null);
});

test('actual active timing negative plus one temporary owner read 503 stops automatic checks, no ambiguous write or lost local foot',async t=>{
 let failNextRead=false;
 const f=await lateFirst(t,{onRead:()=>{if(failNextRead){failNextRead=false;return true}return false}}),
 {session,tick,posts,ownerReads,actual,last,first}=f;
 tick(1000);await new Promise(r=>setTimeout(r,600));const reads=ownerReads();failNextRead=true;
 session.advance(30000,()=>true);await awaitDone(session);
 assert.ok(session.canRecoverMovement());assert.equal(posts(),2);assert.equal(ownerReads(),reads+1);
 assert.deepEqual(session.street(),last);assert.deepEqual((await actual()).pose.point,first);
 for(let i=0;i<10;i++)session.advance(31000+i*1000,()=>true);
 assert.equal(posts(),2);assert.equal(ownerReads(),reads+1);
 assert.ok(await session.recoverMovementFault());assert.equal(posts(),3);assert.equal(ownerReads(),reads+2);
 assert.deepEqual((await actual()).pose.point,last);assert.equal(session.fault(),null);
});

test('actual timing retry committed before foreground loss, late ACK stays awaiting and fresh original exact owner read resolves without replay',async t=>{
 const f=await lateFirst(t,{holdRetry:true}),{session,tick,actual,posts,ownerReads,last,first,values,retryBegin,retryRelease}=f;
 let active=true;tick(1000);await new Promise(r=>setTimeout(r,600));
 try{
  session.advance(50000,()=>active);await retryBegin;
  assert.equal(posts(),3);assert.deepEqual((await actual()).pose.point,last);
  active=false;retryRelease();
  await awaitDone(session);
  assert.deepEqual(session.street(),last);assert.ok(session.canRecoverMovement());assert.ok(session.timingOwnerCheck());
  assert.ok(values.size>0);const read=ownerReads(),ok=await session.recoverMovementFault(()=>true);
  assert.ok(ok);
  assert.equal(posts(),3);assert.equal(ownerReads(),read+1);assert.equal(session.fault(),null);assert.equal(values.size,0);
  assert.deepEqual(session.street(),last);assert.deepEqual(session.saved().point,last);
  assert.deepEqual((await actual()).pose.point,last);
  console.log('actual late own retry adoption',JSON.stringify({posts:posts(),read:ownerReads()-read,last,saved:session.saved().point}));
 }finally{retryRelease()}
});
test('actual timing retry transport-unknown before owner commit never retains old negative authority or replays',async t=>{
 const f=await lateFirst(t,{onMove:n=>{if(n===3)throw new TypeError('isolated original transport unavailable before owner')}});
 const {session,tick,actual,posts,ownerReads,last,first,values}=f;
 tick(1000);await new Promise(r=>setTimeout(r,600));session.advance(50000,()=>true);await awaitDone(session);
 assert.equal(posts(),3);assert.deepEqual((await actual()).pose.point,first);assert.deepEqual(session.street(),last);
 assert.ok(session.canRecoverMovement());const entries=[...values.entries()];
 tick(2000);const reads=ownerReads();
 assert.equal(await session.recoverMovementFault(()=>true),false);
 assert.equal(posts(),3);assert.equal(ownerReads(),reads+1);assert.deepEqual([...values.entries()],entries);
 assert.deepEqual(session.street(),last);
});
