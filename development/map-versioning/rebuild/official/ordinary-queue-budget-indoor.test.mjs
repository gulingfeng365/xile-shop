import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const {pin,view,original}=await linksFixture(),folder=new URL('../rail-map/',import.meta.url);
const read=p=>readFileSync(new URL(p,folder));
const from=await view.locate('shop',pin);assert(from);
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-walk-budget.invalid',user='isolated-budget';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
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
 let posts=0,ownerReads=0;const replies=[],requests=[],base='/world63-map/'+pin.revision+'/';
 let release,started;const receive=new Promise(r=>release=r),begin=new Promise(r=>started=r);
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,moving=action==='pose'&&body?.action==='move';
  if(moving){posts++;requests.push(body)}else if(action==='pose'&&!body)ownerReads++;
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


async function startIndoor(t,ignoreHold=false){
 const {session,tick,begin,release,actual,posts,replies,requests,ownerReads}=await setup(t,{slow:true});
 assert(await session.transition('enter',{door:from.id}));const visit=session.floor();
 const foot=()=>{const p=visit.pose();return [p.x,p.y]};
 assert(visit.move(4,0));session.mark(foot());tick(2000);session.advance(1000);await begin;
 const initial=foot();assert.deepEqual((await actual()).pose.point,initial);assert.equal(posts(),1);
 tick(15000);let moved=0;
 for(let k=1;k<=105&&(ignoreHold||!session.movementBackpressure());k++){
  assert(visit.move(k%2?5:-5,0));session.mark(foot());moved++;
 }
 return {session,tick,release,actual,posts,replies,requests,ownerReads,initial,last:foot(),moved};
}
test('ordinary indoor real floor next step held before legal three-second owner budget, no old point rewind/no extra read',async t=>{
 const f=await startIndoor(t),{session,release,actual,posts,last,initial,moved,requests}=f;
 try{
  assert.ok(moved>=40&&moved<72);assert.ok(session.movementBackpressure());assert.notDeepEqual(last,initial);
  const reads=f.ownerReads();release();assert.ok(await session.flush());assert.equal(posts(),2);
  assert.equal(f.ownerReads(),reads);assert.deepEqual((await actual()).pose.point,last);assert.ok(f.replies.every(v=>v.ok));
  console.log('indoor normal held',JSON.stringify({moved,posts:posts(),extraReads:f.ownerReads()-reads,lengths:requests.map(v=>v.points.length)}));
 }finally{release()}
});
test('already reached oversize old-client real floor tail is drained on actual elapsed owner clock, not too-fast rewind',async t=>{
 const f=await startIndoor(t,true),{session,tick,release,actual,posts,last,moved,requests}=f;
 try{
  assert.equal(moved,105);const reads=f.ownerReads();release();assert.equal(await session.flush(),false);
  assert.equal(posts(),2);assert.equal(session.fault(),null);const p=session.floor().pose();assert.deepEqual([p.x,p.y],last);
  assert.equal(await session.flush(),false);assert.equal(posts(),2);
  tick(3000);await new Promise(r=>setTimeout(r,2200));assert.equal(await session.flush(),false);assert.equal(posts(),3);
  tick(3000);await new Promise(r=>setTimeout(r,2200));assert.ok(await session.flush());assert.equal(posts(),4);
  assert.deepEqual((await actual()).pose.point,last);assert.ok(f.replies.every(v=>v.ok));
  assert.ok(requests.every(v=>v.points.length<=512));
  console.log('compat indoor drain',JSON.stringify({moved,posts:posts(),extraReads:f.ownerReads()-reads,lengths:requests.map(v=>v.points.length)}));
 }finally{release()}
});

test('actual current indoor automatic route controller holds the next path point at budget and resumes that same path',async t=>{
 const f=await startIndoor(t),{session,release,tick,actual,posts,last}=f;
 try{
  const visit=session.floor();assert.ok(session.movementBackpressure());
  // Read the actual candidate game input controller, not a rewritten
  // movement heuristic. Its automatic while-loop must consult backpressure.
  const game=readFileSync(new URL('../../../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
  const begin=game.indexOf('  function move(visit,[dx,dy],dt,running){'),end=game.indexOf('  function renderFloor(',begin);
  assert.ok(begin>=0&&end>begin);
  assert.ok(game.includes('if(!paused&&!session.locked()&&!session.movementBackpressure())move(visit,input,dt,run)'));
  const goal=[last[0]-4,last[1]],floorPath=[goal];
  const move=new Function('session','first','floorPath',game.slice(begin,end)+';return move')(session,null,floorPath);
  move(visit,[0,0],.08,false);let p=visit.pose();assert.deepEqual([p.x,p.y],last);assert.deepEqual(floorPath,[goal]);
  release();assert.ok(await session.flush());assert.equal(posts(),2);assert.equal(session.movementBackpressure(),false);
  move(visit,[0,0],.08,false);p=visit.pose();const reached=[p.x,p.y];assert.notDeepEqual(reached,last);
  tick(2000);assert.ok(await session.flush());assert.equal(posts(),3);assert.deepEqual((await actual()).pose.point,reached);
 }finally{release()}
});

test('actual ordinary indoor foot before first movement POST survives same authenticated renderer loss',async t=>{
 const values=new Map(),ds=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of ds){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const {session,tick,actual,posts}=await setup(t);
 assert(await session.transition('enter',{door:from.id}),'original actual public shop entry');
 const official=await actual();assert.equal(official.pose.scene,'indoor');assert.equal(official.pose.level,1);assert.equal(official.pose.door,from.id);
 const original=official.pose.point;const visit=session.floor();assert(visit);
 let steps=0,last=original;
 for(const [dx,dy] of [[4,0],[4,0],[0,4],[0,4],[-4,-4],[-4,-4]]){
   if(visit.move(dx,dy)){const p=visit.pose();last=[p.x,p.y];session.mark(last);steps++;if(steps===2)break}
 }
 assert.ok(steps>=2);assert.notDeepEqual(last,original);assert.equal(posts(),0);assert.deepEqual((await actual()).pose.point,original);
 const cold=await openRebuildSession(binding);
 assert.equal(cold.scene(),'floor');assert.equal(cold.saved().door,from.id);assert.equal(cold.saved().level,1);assert.deepEqual(cold.saved().point,original);
 const p=cold.floor().pose();assert.deepEqual([p.x,p.y],last);assert.equal(cold.canRecoverMovement(),true);
 assert.ok(await cold.recoverMovementFault());assert.equal(posts(),0);tick(2000);assert.ok(await cold.flush());assert.equal(posts(),1);
 assert.deepEqual((await actual()).pose.point,last);assert.equal(values.size,0);
});
