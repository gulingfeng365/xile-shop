// QA-reproduced civilian Line 6, northbound North68 -> North05. Original
// signed map, original SQLite/CAS owner and real timetable. No production.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {compileMetroLine,nextMetroDeparture,metroTrainAt} from '../../../../site/city2d-rebuild-metro.js';
import {database} from './isolated.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const root=process.env.XILE_REAL_WINDOW_MAP;
const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(root?join(root,p):new URL(p,folder));
const pin=JSON.parse(read('pin.json')),view=await openMapSnapshot({pin,read,acceptCandidate:true});
const district=await view.district('YD-XL-XLC-YX',pin),line=district.metro.lines.find(q=>q.id==='xlu-yd-xl-xlc-main-0001-l6');
const start=line.stations.find(s=>s.name==='喜乐北68站'),destination=line.stations.find(s=>s.name==='喜乐北05站');
const initial=await view.locate(start.plotId,pin),compiled=compileMetroLine(line);
assert.ok(start&&destination&&initial);assert.ok(compiled.vehicles.some(v=>v.id.endsWith('/13')));
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-metro-alight.invalid',user='isolated-line6-rider';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
async function setup(t,mode){
 const {db,d1,set}=database(t);set(user);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:72000,worldMs:12000,paused:false,rate:1.5};
 const env={XILE_DB:d1};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district.district,[null,null,null,initial.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:initial.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:start.point[0],y:start.point[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 async function owner(action,body=null,headers={}){
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin});
  for(const [k,v]of Object.entries(headers))h.set(k,v);
  return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async(action='pose')=>{const r=await owner(action);assert.equal(r.status,200);return r.json()};
 let holdNext=false,release=null,started=false,readSignal=null;let alights=0,reads=0,metroReads=0,lost=false,lateCommit=null,ownerAck=null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,alight=action==='metro'&&body?.id==='alight';
  const headers=Object.fromEntries(new Headers(options.headers));if(holdNext&&action==='metro'&&!body){holdNext=false;started=true;readSignal=options.signal;const old=await owner(action,body,headers);await new Promise(r=>release=r);return old;}
  if(alight){
   alights++;
   if(mode==='late-owner'){
    lateCommit=async()=>{assert.ok(lateCommit);lateCommit=null;const r=await owner(action,body,headers);ownerAck=await r.json();assert.ok(ownerAck.ok,ownerAck.reason);return ownerAck};
    lost=true;return new Response(null,{status:504})
   }
   if(mode==='missed-window'){
    const p=(await actual('metro')).pose,train=metroTrainAt(compiled,clock.motionMs,p.trip.vehicleId);
    advance(train.departMs+1000);
   }
  }
  const r=await owner(action,body,headers);
  if(alight){ownerAck=await r.clone().json();if(mode==='lost-ack'){assert.ok(ownerAck.ok);lost=true;return new Response(null,{status:504})}}
  if(lost&&action==='pose'&&!body)reads++;
  if(lost&&action==='metro'&&!body)metroReads++;
  return r;
 });
 let session=await openRebuildSession(binding);
 assert.deepEqual(session.street(),start.point);
 assert(await session.transition('metro',{lineId:line.id,stationId:start.id}));
 let state=await actual('metro');advance(state.pose.proof.readyMs);assert(await session.metro().sync());
 assert.equal(session.metro().pose().stage,'platform');
 assert(await session.transition('ride',{id:'choose:'+destination.id}));
 let d=nextMetroDeparture(compiled,start.id,destination.id,clock.motionMs);
 for(let i=0;i<compiled.vehicles.length+1&&!d.vehicleId.endsWith('/13');i++){advance(d.closeMs+1);d=nextMetroDeparture(compiled,start.id,destination.id,clock.motionMs)}
 assert.ok(d.vehicleId.endsWith('/13'));assert(await session.metro().sync());
 assert(await session.transition('ride',{id:'wait'}));state=await actual('metro');
 advance(Math.max(state.clock.motionMs,state.pose.openMs));assert(await session.metro().sync());
 assert(await session.transition('ride',{id:'board'}));state=await actual('metro');
 assert.equal(state.pose.stage,'ride');assert.equal(state.pose.trip.to,destination.id);assert.ok(state.pose.trip.vehicleId.endsWith('/13'));
 advance(state.pose.trip.arriveMs+400);assert(await session.metro().sync());
 const before=await actual(),ride=session.metro().pose();
 assert.equal(ride.stage,'ride');assert.equal(ride.status,'ready-to-alight');assert.equal(ride.atStop,destination.id);
 assert.ok(session.metro().actions().some(a=>a.id==='alight'&&!a.disabled));
 const train=metroTrainAt(compiled,clock.motionMs,ride.trip.vehicleId);
 assert.ok(train.doors>=.8);assert.equal(train.atStop,destination.id);
 if(mode==='missed-window'){advance(train.departMs-1000);assert(await session.metro().sync());assert.ok(session.metro().actions().some(a=>a.id==='alight'&&!a.disabled))}
 return {session,before,ride,actual,advance,clock,arm:()=>holdNext=true,held:()=>started,signal:()=>readSignal,releaseReady:()=>!!release,release:()=>release(),lateCommit:()=>lateCommit(),ownerAck:()=>ownerAck,counts:()=>({alights,reads,metroReads})};
}



test('independent: passive GET crossing original door click, late old response cannot undo accepted alight',async t=>{
const h=await setup(t,'normal'),{session,ride,advance,clock,actual,counts}=h;
const owner=session.metro(),initial=owner.actions().find(q=>q.id==='alight');
assert(initial&&!initial.disabled);const train=metroTrainAt(compiled,clock.motionMs,ride.trip.vehicleId);
h.arm();const passive=owner.sync();assert(h.held());assert(owner.actions().some(q=>q.id==='alight'&&!q.disabled));
const first=session.transition('ride',{id:'alight'}),duplicate=session.transition('ride',{id:'alight'});
assert.equal(await duplicate,false);assert.equal(await first,true);
assert.equal(counts().alights,1);assert.ok(h.signal()?.aborted);
const remaining=(train.departMs-clock.motionMs)/1000;advance(train.departMs+1000);
while(!h.releaseReady())await new Promise(r=>setTimeout(r,1));h.release();await passive;const authoritative=await actual('metro');
assert.equal(authoritative.pose.stage,'platform');assert.equal(authoritative.pose.stationId,destination.id);assert.equal(counts().alights,1);
assert.equal(session.metro().pose().stage,'platform');assert.equal(session.metro().pose().stationId,destination.id);
assert.equal(session.canRecoverMetroAlight(),false);
console.log('independent pending GET green',JSON.stringify({previouslyEnabled:!initial.disabled,clicked:true,remaining,afterDoor:authoritative.pose.stage,writes:counts().alights,readAborted:h.signal().aborted}));
});
test('real signed Line6 train13 North68 to North05 accepts original in-window alight',async t=>{
 const {session,before,actual,ownerAck,counts}=await setup(t,'normal');
 assert(await session.transition('ride',{id:'alight'}));const after=await actual();
 assert.ok(ownerAck().ok);assert.equal(after.journey.seq,before.journey.seq+1);assert.equal(after.journey.pose.stage,'platform');
 assert.equal(after.journey.pose.stationId,destination.id);assert.equal(session.metro().pose().stationId,destination.id);
 assert.deepEqual(after.pose,before.pose);assert.equal(counts().alights,1);
});
test('real signed Line6 train13 click with server arrival after door window is refused, never fakes destination',async t=>{
 const {session,before,actual,ownerAck,counts}=await setup(t,'missed-window');
 assert.equal(await session.transition('ride',{id:'alight'}),false);const after=await actual();
 assert.equal(ownerAck().reason,'action-unavailable');assert.equal(after.journey.seq,before.journey.seq);
 assert.equal(after.journey.pose.stage,'ride');assert.equal(after.journey.pose.trip.to,destination.id);
 assert.deepEqual(after.pose,before.pose);assert.equal(counts().alights,1);
});
test('real signed Line6 train13 accepted alight with lost 504 response must immediately confirm original platform without replay',async t=>{
 const {session,before,actual,ownerAck,counts}=await setup(t,'lost-ack');
 const result=await session.transition('ride',{id:'alight'});const after=await actual();
 assert.ok(ownerAck().ok);assert.equal(after.journey.seq,before.journey.seq+1);assert.equal(after.journey.pose.stage,'platform');
 assert.ok(result);assert.equal(session.metro().pose().stage,'platform');assert.equal(session.metro().pose().stationId,destination.id);
 assert.deepEqual(after.pose,before.pose);assert.equal(counts().alights,1);assert.ok(counts().reads>=1);
});

test('independent: double click+unchanged initial reads+late real commit and two concurrent recovery buttons',async t=>{
 const h=await setup(t,'late-owner'),{session,before,actual,counts,lateCommit}=h;
 const [first,second]=await Promise.all([session.transition('ride',{id:'alight'}),session.transition('ride',{id:'alight'})]);
 assert.equal(first,false);assert.equal(second,false);assert.equal(counts().alights,1);assert.equal(session.metro().pose().stage,'ride');
 assert.equal(session.canRecoverMetroAlight(),true);
 assert.equal(await session.recoverMetroAlightFault(),false);
 assert.equal(counts().alights,1);
 await lateCommit();
 const [accepted,duplicate]=await Promise.all([session.recoverMetroAlightFault(),session.recoverMetroAlightFault()]);
 assert(accepted);assert.equal(duplicate,false);const dest=await actual();
 assert.equal(dest.journey.seq,before.journey.seq+1);assert.equal(session.metro().pose().stationId,destination.id);
 assert.equal(session.metro().pose().stage,'platform');assert.deepEqual(dest.pose,before.pose);
 assert.equal(session.canRecoverMetroAlight(),false);assert.equal(counts().alights,1);
 console.log('independent evidence',JSON.stringify({post:counts().alights,wholeOwnerReads:counts().reads,at:destination.name,first,second,accepted,duplicate}));
});
