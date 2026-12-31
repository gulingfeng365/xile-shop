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
async function setup(t,{slow=false,onMove}={}){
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
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,moving=action==='pose'&&body?.action==='move';
  if(moving){posts++;requests.push(body);onMove?.(posts,clock)}else if(action==='pose'&&!body)ownerReads++;
  const result=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(moving){const data=await result.clone().json();replies.push(data);
   if(slow&&posts===1){started();await receive}}
  return result;
 });
 const session=await openRebuildSession(binding);
 assert.deepEqual(session.saved().point,from.point);
 return {session,replies,requests,ownerReads:()=>ownerReads,posts:()=>posts,begin,release,clock,set,call,actual:async()=>(await call()).json(),
  tick:ms=>{clock.motionMs+=ms;clock.worldMs+=Math.round(ms*1.5)}};
}

function tabStore(t){
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 return values;
}
async function startDense(t,ignoreHold=false,maxLegs=600){
 const values=tabStore(t),f=await setup(t,{slow:true}),{session,tick,begin,release,actual,posts}=f;
 session.mark(path[0]);session.mark(path[1]);tick(2000);session.advance(1000);await begin;
 let last=session.street();assert.equal(posts(),1);
 const first=path[1];assert.deepEqual((await actual()).pose.point,first);
 const corner=[7902456,8325219],vertical=[7902456,8325236];
 assert.ok(ground.clear(last,corner));session.mark(corner);last=corner;
 assert.ok(ground.clear(last,vertical));session.mark(vertical);last=vertical;
 let walked=0;for(let k=1;k<=maxLegs&&(ignoreHold||!session.movementBackpressure());k++){
  const p=[vertical[0]+(k%2?.25:-.25),vertical[1]+k*.42];
  assert.ok(ground.clear(last,p));session.mark(p);walked++;last=p;
 }
 return {...f,values,first,last,walked,journal:()=>[...values.values()].map(JSON.parse).find(v=>Array.isArray(v.tail))};
}
test('next physical street input is held before hundreds of dense actual legs exceed ordinary queue; no per-frame owner request',async t=>{
 const f=await startDense(t),{session,tick,release,actual,posts,last,walked,journal,requests}=f;
 try{
  assert.ok(walked>=470&&walked<512);assert.ok(session.movementBackpressure());
  assert.deepEqual(journal().tail.at(-1),last);assert.deepEqual(session.street(),last);assert.equal(posts(),1);
  tick(15000);const cold=await openRebuildSession(binding);
  assert.deepEqual(cold.street(),last);const reads=f.ownerReads();assert.ok(await cold.flush());
  assert.equal(posts(),2);assert.equal(f.ownerReads(),reads);assert.deepEqual((await actual()).pose.point,last);
  assert.ok(requests.every(v=>v.points.length<=512));console.log('normal dense held',JSON.stringify({walked,posts:posts(),extraReads:f.ownerReads()-reads}));
 }finally{release()}
});
test('already reached >512 real tiny legs can cold reopen intact and drain sequentially with original 512 limit and actual elapsed clock',async t=>{
 const f=await startDense(t,true),{session,tick,release,actual,posts,last,walked,journal,requests}=f;
 try{
  assert.equal(walked,600);assert.ok(journal().tail.length>512);assert.deepEqual(journal().tail.at(-1),last);
  tick(15000);const cold=await openRebuildSession(binding);assert.deepEqual(cold.street(),last);
  const reads=f.ownerReads(),firstDrain=await cold.flush();assert.equal(firstDrain,false);
  assert.equal(posts(),2);assert.notDeepEqual((await actual()).pose.point,last);assert.deepEqual(cold.street(),last);
  assert.equal(cold.fault(),null);assert.ok(journal().tail.length>0);
  // No repeated premature POST while the real original owner clock is unchanged.
  assert.equal(await cold.flush(),false);assert.equal(posts(),2);
  tick(3000);await new Promise(r=>setTimeout(r,2200));
  assert.ok(await cold.flush());assert.equal(posts(),3);assert.deepEqual((await actual()).pose.point,last);
  assert.ok(requests.every(v=>v.points.length<=512));assert.ok(f.replies.every(v=>v.ok));
  console.log('compat dense drain',JSON.stringify({walked,posts:posts(),extraReads:f.ownerReads()-reads,lengths:requests.map(v=>v.points.length)}));
 }finally{release()}
});
test('pace read refuses a new actual CID before any old oversized tail POST and keeps old tab-private bytes',async t=>{
 const f=await startDense(t,true),{session,release,tick,actual,posts,last,values,set}=f;
 try{
  tick(15000);const cold=await openRebuildSession(binding);
  assert.deepEqual(cold.street(),last);const original=await actual(),stored=[...values.entries()];
  set(user,{cid:'replacement-dense-actual'});
  const changed=await actual();assert.equal(changed.scope,original.scope);assert.notEqual(changed.ordinaryLocalLife,original.ordinaryLocalLife);
  assert.equal(await cold.flush(),false);assert.equal(posts(),1);assert.deepEqual(cold.street(),last);
  assert.ok(cold.fault());assert.deepEqual([...values.entries()],stored);
 }finally{release()}
});
test('actual pace no-progress/paused owner does not emit a new movement or repeat read bursts; resumes genuine exact held path',async t=>{
 const f=await startDense(t,true),{session,release,tick,actual,posts,last,clock}=f;
 try{
  tick(15000);clock.paused=true;clock.rate=0;
  // Original first POST was committed before pause, and its delayed ACK
  // remains the genuine earlier successful response. No new write.
  release();const reads=f.ownerReads();
  assert.equal(await session.flush(),false);assert.equal(posts(),1);assert.deepEqual(session.street(),last);
  const pausedReads=f.ownerReads();assert.equal(pausedReads-reads,1);
  for(let k=0;k<5;k++)assert.equal(await session.flush(),false);
  assert.equal(f.ownerReads(),pausedReads);assert.equal(posts(),1);
  clock.paused=false;clock.rate=1.5;tick(3000);await new Promise(r=>setTimeout(r,5100));
  assert.equal(await session.flush(),false);assert.equal(posts(),2);assert.deepEqual(session.street(),last);
  tick(3000);await new Promise(r=>setTimeout(r,2200));assert.ok(await session.flush());
  assert.equal(posts(),3);assert.deepEqual((await actual()).pose.point,last);
 }finally{release()}
});
test('newer genuine different official head during split drain refuses old path without overwriting that owner',async t=>{
 const f=await startDense(t,true),{tick,actual,call,release,posts,last}=f;
 try{
  tick(15000);const cold=await openRebuildSession(binding);
  assert.equal(await cold.flush(),false);assert.equal(posts(),2);
  const prefix=await actual(),p=prefix.pose.point,other=[p[0],p[1]+.5];assert.ok(ground.clear(p,other));
  tick(3000);const r=await call('pose',{pin,action:'move',seq:prefix.pose.seq,points:[other],acceptPrefix:true});
  assert.ok((await r.json()).ok);await new Promise(r=>setTimeout(r,2200));
  assert.equal(await cold.flush(),false);assert.equal(posts(),2);assert.equal(cold.fault()!=null,true);
  assert.deepEqual(cold.street(),last);assert.deepEqual((await actual()).pose.point,other);
 }finally{release()}
});

test('forward containment reads a truly reached 1024-point durable tail and explicit paced drain never drops or auto-reposts it',async t=>{
 const f=await startDense(t,true,1022),{tick,release,actual,posts,last,journal,requests}=f;
 try{
  assert.equal(journal().tail.length,1024);assert.deepEqual(journal().tail.at(-1),last);
  // A real previous candidate has already made/persisted these steps.
  // Emergency containment retains the current format and original
  // explicit paced drain, but disables automatic exceptional reads.
  const sourceUrl=new URL('../../../../site/city2d-rebuild-session.js',import.meta.url);
  const source=readFileSync(sourceUrl,'utf8');
  const original='(!pacedDrain||performance.now()>=paceNotBefore)&&steps.length';
  const containment='!pacedDrain&&steps.length';
  const originalFirst="lastSave=now;void write('move');";
  const containedFirst="lastSave=now;if(ordinaryBatch(saved,steps).split){pacedDrain=true;return}void write('move');";
  assert.equal(source.split(original).length,2);assert.equal(source.split(originalFirst).length,2);
  const body=source.replace(original,containment).replace(originalFirst,containedFirst).replace(/from '(\.\/[^']+)'/g,(_,p)=>"from '"+new URL(p,sourceUrl).href+"'");
  const {openRebuildSession:containedOpen}=await import('data:text/javascript;base64,'+Buffer.from(body).toString('base64'));
  tick(15000);const cold=await containedOpen(binding);assert.deepEqual(cold.street(),last);
  const firstReads=f.ownerReads();
  for(let k=0;k<10;k++)cold.advance(1000+k*1000);
  await new Promise(r=>setTimeout(r,25));assert.equal(posts(),1);assert.equal(f.ownerReads(),firstReads);
  assert.equal(await cold.flush(),false);assert.equal(posts(),2);
  tick(3000);await new Promise(r=>setTimeout(r,2200));const reads=f.ownerReads();
  for(let k=0;k<10;k++)cold.advance(1000+k*1000);
  await new Promise(r=>setTimeout(r,25));assert.equal(posts(),2);assert.equal(f.ownerReads(),reads);
  assert.ok(await cold.flush());assert.equal(posts(),3);assert.deepEqual((await actual()).pose.point,last);
  assert.ok(requests.every(v=>v.points.length<=512));assert.ok(f.replies.every(v=>v.ok));
  console.log('forward 1024 tail',JSON.stringify({posts:posts(),lengths:requests.map(v=>v.points.length)}));
 }finally{release()}
});

test('invalid clock/503 previously reached ordinary point stays locally when paused flag and rate disagree',async t=>{
 const {session,clock,tick,actual,posts,replies}=await setup(t),last=path[1];
 session.mark(path[0]);session.mark(last);tick(2000);clock.paused=true;
 assert.equal(await session.flush(),false);
 assert.equal(posts(),1);assert.deepEqual(session.street(),last);assert.ok(session.fault());
});

test('real paused owner refusal retains actual foot and original queue, throttles explicit checks and retries exactly once after real resume',async t=>{
 const values=tabStore(t),f=await setup(t),{session,clock,tick,actual,posts,replies,requests,ownerReads}=f,last=path[1];
 const old=session.saved().point;
 session.mark(path[0]);session.mark(last);tick(2000);clock.paused=true;clock.rate=0;
 assert.equal(await session.flush(),false);assert.equal(replies.at(-1).reason,'paused');
 assert.equal(posts(),1);assert.deepEqual(session.street(),last);assert.deepEqual(session.saved().point,old);
 assert.deepEqual((await actual()).pose.point,old);assert.ok(session.canRecoverMovement());
 const journal=[...values.values()].map(JSON.parse).find(v=>v.request?.action==='move');
 assert.ok(journal);assert.deepEqual(journal.request.points.at(-1),last);
 const before=ownerReads();
 assert.equal(await session.recoverMovementFault(),false);assert.equal(ownerReads(),before+1);
 for(let i=0;i<5;i++)assert.equal(await session.recoverMovementFault(),false);
 assert.equal(ownerReads(),before+1);assert.equal(posts(),1);assert.deepEqual(session.street(),last);
 clock.paused=false;clock.rate=1.5;tick(50);await new Promise(r=>setTimeout(r,1100));
 assert.ok(await session.recoverMovementFault());assert.equal(posts(),2);assert.equal(ownerReads(),before+2);
 assert.deepEqual(requests[0],requests[1]);assert.deepEqual((await actual()).pose.point,last);
 assert.equal(session.fault(),null);assert.deepEqual(session.street(),last);
 console.log('real pause retains',JSON.stringify({old,last,posts:posts(),explicitReads:ownerReads()-before}));
});
test('cold real paused attempted journal retains actual foot and never authorizes blind POST after resume',async t=>{
 const values=tabStore(t),f=await setup(t),{session,clock,tick,actual,posts,replies,ownerReads}=f,last=path[1];
 const old=session.saved().point;session.mark(path[0]);session.mark(last);tick(2000);clock.paused=true;clock.rate=0;
 assert.equal(await session.flush(),false);assert.equal(replies.at(-1).reason,'paused');
 const bytes=[...values.entries()],cold=await openRebuildSession(binding);
 assert.deepEqual(cold.street(),last);assert.deepEqual(cold.saved().point,old);assert.ok(cold.canRecoverMovement());
 clock.paused=false;clock.rate=1.5;tick(3000);
 assert.equal(await cold.recoverMovementFault(),false);assert.equal(posts(),1);
 assert.deepEqual(cold.street(),last);assert.deepEqual((await actual()).pose.point,old);
 assert.deepEqual([...values.entries()],bytes);
});
test('only another genuine unchanged paused negative receipt after fresh-read race permits later checked retry',async t=>{
 const values=tabStore(t),f=await setup(t,{onMove:(n,clock)=>{if(n===2){clock.paused=true;clock.rate=0}}});
 const {session,clock,tick,actual,posts,replies,requests,ownerReads}=f,last=path[1],old=session.saved().point;
 session.mark(path[0]);session.mark(last);tick(2000);clock.paused=true;clock.rate=0;
 assert.equal(await session.flush(),false);assert.equal(replies.at(-1).reason,'paused');
 clock.paused=false;clock.rate=1.5;tick(50);
 const reads=ownerReads();assert.equal(await session.recoverMovementFault(),false);
 assert.equal(posts(),2);assert.equal(replies.at(-1).reason,'paused');assert.equal(ownerReads(),reads+1);
 assert.deepEqual(session.street(),last);assert.deepEqual((await actual()).pose.point,old);
 for(let i=0;i<5;i++)assert.equal(await session.recoverMovementFault(),false);
 assert.equal(posts(),2);assert.equal(ownerReads(),reads+1);
 clock.paused=false;clock.rate=1.5;tick(50);await new Promise(r=>setTimeout(r,1100));
 assert.ok(await session.recoverMovementFault());assert.equal(posts(),3);
 assert.deepEqual(requests[0],requests[1]);assert.deepEqual(requests[1],requests[2]);
 assert.deepEqual((await actual()).pose.point,last);assert.deepEqual(session.street(),last);
 assert.equal(session.fault(),null);
});
