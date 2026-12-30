// Isolated network fault injection around the actual signed metro and the
// original SQLite/CAS owner. No production credentials, data or endpoints.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';

const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const pin=JSON.parse(read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
const district=await view.district('YD-XL-XLC-YX',pin),line=district.metro.lines.find(q=>q.id==='xlu-yd-xl-xlc-main-0001-l1');
const start=line.stations[0],initial=await view.locate(start.plotId,pin);
assert.deepEqual(initial.point,start.point);
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-metro.invalid',user='isolated-metro-rider';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
const base='/world63-map/'+pin.revision+'/';

async function setup(t,mode,kind='metro'){
 const route=kind==='passage'?district.passages[0]:line,originGate=kind==='passage'?route.ends[0]:start;
 const door=await view.locate(originGate.plotId,pin);
 const {db,d1,set}=database(t);set(user);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:72000,worldMs:12000,paused:false,rate:1.5};
 const env={XILE_DB:d1};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district.district,[null,null,null,door.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:door.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:originGate.point[0],y:originGate.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 async function originalFetch(action,body=null,headers={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v] of Object.entries(headers))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async(action='pose')=>{const r=await originalFetch(action);assert.equal(r.status,200);return r.json()};
 let acks=0,reads=0,lost=false,before=null,override=null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,ack=action==='metro'&&body?.id==='ack';
  if(ack){acks++;if(mode==='auth')return new Response(null,{status:403});
    if(mode==='uncommitted'||mode==='dual-read-uncommitted'){lost=true;return new Response(null,{status:503})}}
  const r=await originalFetch(action,body,Object.fromEntries(new Headers(options.headers)));
  if(ack){assert.equal(r.status,200);assert.ok((await r.clone().json()).settled);lost=true;
   if(['lost-ack','stale-first','dual-read-503','dual-read-auth','dual-read-wrong-foot','dual-read-hidden','dual-read-repeat'].includes(mode))return new Response(null,{status:503});}
  if(lost&&action==='pose'&&!body){reads++;
   if(mode.startsWith('dual-read-')&&reads<=2)return new Response(null,{status:503});
   if(override)return override(r);
   if(mode==='dual-read-auth')return new Response(null,{status:403});
   if(mode==='dual-read-wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
   if(mode==='dual-read-partial-seq'){const data=await r.json();return Response.json({...data,journey:{...data.journey,seq:data.journey.seq-1}})}
   if(mode==='dual-read-wrong-foot'){const data=await r.json();return Response.json({...data,pose:{...data.pose,point:originGate.point}})}
   if(mode==='first-read-503'&&reads===1)return new Response(null,{status:503});
   if(mode==='stale-first'&&reads===1)return Response.json(before);
   if(mode==='wrong-foot'){const data=await r.json();return Response.json({...data,pose:{...data.pose,point:originGate.point}})}
   if(mode==='partial-seq'){const data=await r.json();return Response.json({...data,journey:{...data.journey,seq:data.journey.seq-1}})}
   if(mode==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
  }
  return r;
 });
 let session=await openRebuildSession(binding);
 assert.equal(session.scene(),'street');assert.deepEqual(session.street(),originGate.point);
 assert(await session.transition('metro',{lineId:route.id,stationId:originGate.id,...(kind==='passage'?{exitId:originGate.id}:{})}));
 let state=await actual('metro'),destination;
 if(kind==='passage'){
  assert.equal(state.pose.stage,'passage');destination=route.ends[1];
 }else{
  advance(state.pose.proof.readyMs);assert(await session.metro().sync());
  assert.equal(session.metro().pose().stage,'platform');assert(await session.transition('ride',{id:'wait'}));
  state=await actual('metro');advance(Math.max(state.clock.motionMs,state.pose.openMs));assert(await session.metro().sync());
  assert(await session.transition('ride',{id:'board'}));state=await actual('metro');
  assert.equal(state.pose.stage,'ride');destination=line.stations.find(s=>s.id===state.pose.trip.to);assert.notEqual(destination.id,originGate.id);
  advance(state.pose.trip.arriveMs+400);assert(await session.metro().sync());
  assert(await session.transition('ride',{id:'alight'}));assert(await session.transition('ride',{id:'exit'}));
  state=await actual('metro');
 }
 advance(state.pose.proof.readyMs);session=await openRebuildSession(binding);
 assert.equal(session.metro().pose().stage,'outside');assert.deepEqual(session.metro().pose().point,destination.point);
 before=await actual();assert.deepEqual(before.pose.point,originGate.point);
 return {session,destination,before,db,actual,advance,clock,setOverride:value=>override=value,counts:()=>({acks,reads})};
}
for(const mode of ['lost-ack','stale-first','first-read-503'])test('actual original metro landing survives '+mode+' without replaying ack or moving to the departure',async t=>{
 const {session,destination,before,db,actual,advance,clock,counts}=await setup(t,mode),events=[];
 session.listen(type=>events.push(type));assert(await session.transition('landing'));
 const after=await actual();assert.deepEqual(session.street(),destination.point);assert.equal(session.scene(),'street');
 assert.equal(session.fault(),null);assert.equal(session.metro().pose(),null);assert.equal(session.locked(),false);
 assert.equal(after.pose.seq,before.pose.seq+1);assert.equal(after.journey.seq,before.journey.seq+1);assert(after.journey.settled);
 assert.equal(counts().acks,1);assert.equal(counts().reads,mode==='lost-ack'?1:2);
 assert.deepEqual(events,['scene']);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 const lot=await view.locate(destination.plotId,pin);assert.deepEqual(lot.point,destination.point);
 advance(clock.motionMs+1000);session.mark(lot.sidewalk);assert(await session.flush());assert.deepEqual(session.saved().point,lot.sidewalk);
});
for(const mode of ['auth','wrong-foot','wrong-scope','uncommitted','partial-seq'])test('actual owner landing refuses '+mode+' and cannot release the old unconfirmed street',async t=>{
 const {session,before,counts,actual}=await setup(t,mode);assert.equal(await session.transition('landing'),false);
 assert.ok(session.fault());assert.equal(session.locked(),true);assert.deepEqual(session.street(),before.pose.point);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(counts().acks,1);
 assert.equal(counts().reads,mode==='auth'?0:mode==='uncommitted'?2:1);const end=await actual();
 assert.equal(end.journey.settled,!['auth','uncommitted'].includes(mode));
 session.mark([before.pose.point[0]+1,before.pose.point[1]]);assert.equal(await session.flush(),false);
});

test('actual surveyed pedestrian underpass preserves original exit after lost ack and delayed owner snapshot',async t=>{
 const {session,destination,before,actual,counts,db}=await setup(t,'stale-first','passage');
 assert(await session.transition('landing'));assert.equal(session.scene(),'street');assert.deepEqual(session.street(),destination.point);
 const after=await actual();assert.equal(after.pose.seq,before.pose.seq+1);assert.equal(after.journey.seq,before.journey.seq+1);
 assert.deepEqual(counts(),{acks:1,reads:2});assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});


for(const kind of ['metro','passage'])test('actual '+kind+' committed ACK survives two unavailable ground reads by explicit read alone',async t=>{
 const {session,destination,before,actual,counts,db}=await setup(t,'dual-read-503',kind),events=[];
 session.listen(type=>events.push(type));
 assert.equal(await session.transition('landing'),false);
 const end=await actual();assert.deepEqual(end.pose.point,destination.point);
 assert.equal(end.pose.seq,before.pose.seq+1);assert.equal(end.journey.seq,before.journey.seq+1);assert(end.journey.settled);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(session.scene(),'metro');assert.ok(session.locked());
 assert.equal(session.canRecoverMetroLanding(),true);
 assert.deepEqual(counts(),{acks:1,reads:2});
 session.advance(performance.now()+5000);assert.deepEqual(counts(),{acks:1,reads:2});
 assert(await session.recoverMetroLandingFault());
 assert.deepEqual(session.street(),destination.point);assert.equal(session.scene(),'street');assert.equal(session.fault(),null);
 assert.equal(session.locked(),false);assert.equal(session.metro().pose(),null);assert.equal(session.canRecoverMetroLanding(),false);
 assert.deepEqual(events,['scene']);assert.deepEqual(counts(),{acks:1,reads:3});
 assert.equal((await actual()).pose.seq,end.pose.seq);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
});
for(const mode of ['dual-read-auth','dual-read-wrong-foot','dual-read-wrong-scope','dual-read-partial-seq','dual-read-uncommitted'])test('actual already committed metro rejects later '+mode+' without releasing stale ground',async t=>{
 const {session,before,counts}=await setup(t,mode);
 assert.equal(await session.transition('landing'),false);assert(session.canRecoverMetroLanding());
 assert.equal(await session.recoverMetroLandingFault(),false);assert.equal(session.canRecoverMetroLanding(),false);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(session.scene(),'metro');assert(session.locked());
 assert.deepEqual(counts(),{acks:1,reads:mode==='dual-read-uncommitted'?4:3});
});
test('actual metro explicit transient read retains one control and hidden response cannot mutate mirror or place a foot',async t=>{
 const {session,before,counts,actual,destination,setOverride}=await setup(t,'dual-read-repeat');
 assert.equal(await session.transition('landing'),false);assert(session.canRecoverMetroLanding());
 setOverride(()=>new Response(null,{status:503}));assert.equal(await session.recoverMetroLandingFault(),false);
 assert.deepEqual(counts(),{acks:1,reads:4});assert(session.canRecoverMetroLanding());
 let foreground=true;setOverride(r=>{foreground=false;return r});
 assert.equal(await session.recoverMetroLandingFault(()=>foreground),false);
 assert.equal(session.metro().pose().stage,'outside');assert.deepEqual(session.saved().point,before.pose.point);assert(session.canRecoverMetroLanding());
 foreground=true;setOverride(null);assert(await session.recoverMetroLandingFault(()=>foreground));
 assert.deepEqual(session.street(),destination.point);assert.deepEqual(counts(),{acks:1,reads:6});
 assert.deepEqual((await actual()).pose.point,destination.point);
});

test('actual normal ACK clears local metro mirror but dual ground outage keeps the same original exit evidence',async t=>{
 const {session,destination,before,counts,actual}=await setup(t,'dual-read-ack-received');
 assert.equal(await session.transition('landing'),false);assert(session.canRecoverMetroLanding());
 assert.equal(session.metro().pose(),null);assert.equal(session.scene(),'metro');assert.deepEqual(session.saved().point,before.pose.point);
 assert(await session.recoverMetroLandingFault());assert.deepEqual(session.street(),destination.point);
 assert.deepEqual(counts(),{acks:1,reads:3});assert.equal((await actual()).pose.seq,before.pose.seq+1);
});
