// Actual signed pavement and original SQLite ground owner, isolated network
// failure on the returned response; no original movement replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const {pin,view,original}=await linksFixture();
const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const lot=await view.locate('district-0-4',pin);
const next=lot.sidewalk;assert.notDeepEqual(lot.point,next);
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-walk.invalid',user='isolated-walk-reconnect';
async function setup(t,error,{keepalive=false}={}){
 const {db,d1,set}=database(t);set(user);
 const env={XILE_DB:d1},clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[lot.district,[null,null,null,lot.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:lot.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:lot.point[0],y:lot.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 async function call(action='pose',body=null,extra={}){
   const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
   for(const [k,v] of Object.entries(extra))h.set(k,v);
   return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async()=>{const r=await call();assert.equal(r.status,200);return r.json()};
 let posts=0,reads=0,lost=false;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,move=action==='pose'&&body?.action==='move';
  if(move){posts++;
    if(error==='initial-auth')return new Response(null,{status:403});
    if(error==='uncommitted'){lost=true;return new Response(null,{status:503})}}
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(move){assert.equal(r.status,200);assert.ok((await r.clone().json()).ok);lost=true;return new Response(null,{status:503})}
  if(lost&&action==='pose'&&!body){reads++;
    if(error==='read-auth')return new Response(null,{status:403});
    if(!keepalive&&reads<=2)return new Response(null,{status:503});
    if(error==='still-unavailable'&&reads===(keepalive?1:3))return new Response(null,{status:503});
    if(error==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
    if(error==='wrong-point'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:[q.pose.point[0]+100,q.pose.point[1]]}})}
    if(error==='wrong-seq'){const q=await r.json();return Response.json({...q,pose:{...q.pose,seq:q.pose.seq+1}})}
    if(error==='competing-trip'){const q=await r.json();return Response.json({...q,link:{...q.link,held:true}})}
    if(error==='later-auth')return new Response(null,{status:403});
  }
  return r;
 });
 const session=await openRebuildSession(binding),before=await actual();
 const distance=Math.hypot(next[0]-lot.point[0],next[1]-lot.point[1]);
 const elapsed=Math.ceil(distance*1000/120)+200;clock.motionMs+=elapsed;clock.worldMs+=Math.ceil(elapsed*1.5);
 session.mark(next);assert.equal(await session.flush(keepalive),false);assert.ok(session.fault());assert.equal(session.locked(),true);
 assert.deepEqual(session.saved().point,before.pose.point);
 return {session,before,actual,db,counts:()=>({posts,reads})};
}
for(const error of ['committed','uncommitted','still-unavailable'])
test('genuine original double read outage '+error+' can be resolved from explicit later GET only',async t=>{
 const {session,before,actual,db,counts}=await setup(t,error);assert.ok(session.canRecoverMovement());
 assert.deepEqual(counts(),{posts:1,reads:2});
 const events=[];session.listen(v=>events.push(v));
 if(error==='still-unavailable'){assert.equal(await session.recoverMovementFault(),false);assert.ok(session.fault());assert.ok(session.canRecoverMovement())}
 assert.ok(await session.recoverMovementFault());assert.equal(session.fault(),null);assert.equal(session.locked(),false);
 const after=await actual(),point=error==='uncommitted'?before.pose.point:next;
 assert.deepEqual(session.saved().point,point);assert.deepEqual(session.street(),point);
 assert.deepEqual(after.pose.point,point);assert.equal(after.pose.seq,before.pose.seq+(error==='uncommitted'?0:1));
 assert.equal(counts().posts,1);assert.equal(counts().reads,error==='still-unavailable'?4:3);assert.deepEqual(events,['rejected']);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
for(const error of ['initial-auth','read-auth','wrong-scope','wrong-point','wrong-seq','competing-trip','later-auth'])
test('movement recovery refuses '+error+' and never sends another write',async t=>{
 const {session,before,counts}=await setup(t,error);
 assert.equal(session.canRecoverMovement(),!['initial-auth','read-auth'].includes(error));
 assert.equal(await session.recoverMovementFault(),false);assert.equal(session.canRecoverMovement(),false);
 assert.ok(session.fault());assert.deepEqual(session.saved().point,before.pose.point);
 assert.equal(counts().posts,1);assert.equal(counts().reads,error==='initial-auth'?0:error==='read-auth'?1:3);
});

test('same scope must remain current during read and loading; no stale UI placement',async t=>{
 const {session,before,counts}=await setup(t,'committed');const events=[];
 session.listen(v=>events.push(v));let checks=0;
 assert.equal(await session.recoverMovementFault(()=>++checks<3),false);
 assert.ok(session.canRecoverMovement());assert.deepEqual(session.saved().point,before.pose.point);assert.deepEqual(events,[]);
 assert.equal(counts().posts,1);assert.ok(await session.recoverMovementFault());assert.deepEqual(session.saved().point,next);
});

for(const error of ['committed','uncommitted'])test('background keepalive lost '+error+' does not read or replay until explicit return',async t=>{
 const {session,before,actual,counts}=await setup(t,error,{keepalive:true});
 assert.deepEqual(counts(),{posts:1,reads:0});
 assert.ok(session.canRecoverMovement());
 assert.ok(await session.recoverMovementFault());
 const after=await actual(),point=error==='committed'?next:before.pose.point;
 assert.deepEqual(after.pose.point,point);assert.deepEqual(session.saved().point,point);
 assert.deepEqual(counts(),{posts:1,reads:1});
});
test('background keepalive authorization refusal does not permit recovery',async t=>{
 const {session,counts}=await setup(t,'initial-auth',{keepalive:true});
 assert.equal(session.canRecoverMovement(),false);
 assert.equal(await session.recoverMovementFault(),false);
 assert.deepEqual(counts(),{posts:1,reads:0});
});
