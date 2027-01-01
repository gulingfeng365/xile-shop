import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {serviceFloor} from '../../site/city2d-rebuild-services.js';
import {streetGeometry} from '../map-versioning/rebuild/population/geometry.mjs';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
import {pathToFileURL} from 'node:url';
import {createCurrentAnonymousStreetReader as make,anonymousCurrentStreetAuthority as A,readAnonymousStreetOrdinalCandidates,filterMaterializedAnonymousStreet,ANON_STREET_CAPS,ANON_STREET_PIN} from './world63-current-anonymous-street-reader.mjs';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {projectSealedShopThreshold} from '../../site/city2d-sealed-shop-threshold.js';
const FULL=process.env.XILE_ANON_STREET_RETURN_FULL_FIXTURE,FIXTURE=process.env.XILE_ANON_STREET_SEQ2_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,seal=1805061030409,left=seal+43433,district='YD-XL-XLC-YX',worldVersion=6644,viewer='isolated-test';
const id='anon-model-19d32cdbcc6afc7778cad994b43faca4fd110f057a23a53281cbb439721a085d',shopId='xlb-yd-xl-xlc-main-0001-12bh',homeId='xlb-yd-xl-xlc-main-0001-12bd';
const sha=b=>createHash('sha256').update(b).digest('hex');
function fixture(dir=FIXTURE){
 const bytes=readFileSync(process.env.REBUILD_DISTRICT);assert.equal(sha(bytes),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN)),map=openDistrict(JSON.parse(bytes)),lot=map.locate(shopId),home=map.locate(homeId),ground=streetGround(map);
 assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');assert.equal(lot.name,'喜乐城沿街店铺 49661号');
 assert.deepEqual(lot.point,[7939068,8442596.5]);assert.deepEqual(lot.sidewalk,[7939104,8442596.5]);
 const index=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),objects=new Map();
 for(const [k,v] of Object.entries(index)){const b=readFileSync(join(dir,k+'.bin'));assert.equal(b.length,v.len);assert.equal(sha(b),v.sha);objects.set(v.key,b)}
 const h=JSON.parse(readFileSync(join(dir,'head.bin')));assert.equal(h.sequence,2);assert.equal(h.target,seal);
 const reads=[],archive={async get(k){reads.push(k);const b=objects.get(k);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}};
 const routeWitness=new Map(),idFor=n=>'anon-model-'+sha(Buffer.from(ANON_STREET_PIN.manifestHash+':'+epochId+':'+epochAt+':'+n));
 const slot=map.blockSlot(map.at(...home.point));assert.ok(slot);
 const scope=worldMs=>({district,epochId,epochAt,worldVersion,worldMs,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)});
 // Narrow isolated subset of the original real nearby origins, because
 // the supplied immutable fixture contains only two of the source lanes.
 // It never adds an origin or ordinal; use full owner test separately.
 function geometry(){
  const full=streetGeometry(map,lot.point);
  return {...full,origins:ps=>full.origins(ps).filter(o=>o.placeId===slot.placeId&&o.index===slot.index),
   route:(o,place,ordinal,...rest)=>{const r=full.route(o,place,ordinal,...rest);if(r)routeWitness.set(idFor(ordinal),r.pathPoints);return r}};
 }
 async function read(t,{floor=false,mode='live-v1',transition=true,prefetch=false,full=false}={}){
  const reader=make({archive,input:archive,enabled:()=>true,includeRetailWindows:floor,enableVerifiedRouteSegments:true,includeVerifiedShopReturn:transition,prefetchVerifiedShopReturn:prefetch});
  const observer={room:'street',city:0,position:lot.point,surface:floor?'retail-floor':'street',...(floor?{venue:lot.id}:{})};
  return reader.read({scope:scope(t),mode,observer,geometry:full?streetGeometry(map,lot.point):geometry()},A);
 }
 const packet=(scene,t,surface='street')=>({...scene,ok:true,pin,viewerScope:viewer,worldMs:t,rate:50,paused:false,viewport:lot.point,surface,...(surface==='retail-floor'?{venue:lot.id}:{})});
  async function owner(t,inside=false,materialized=false,mode='live-v1',mutateLatest=a=>a){
  const subject={cid:'isolated-qa',generation:1,epochId,epochAt},floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)},
   pose={pin,scene:inside?'indoor':'street',district,point:inside?floor.plan.entry:lot.point,...(inside?{level:1,door:lot.id}:{})};
  const actor={verified:true,scope:viewer,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',
   clock:{worldMs:t,paused:false,rate:50},record:{scope:viewer,subject,pin,ground:{pose}}};
  const view={pin,districtAt:()=>district,district:async()=>map,locate:async id=>map.locate(id)};
  const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive,WORLD63_NATIONAL_LIFE_INPUTS:archive,
   XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){return {all:async()=>({success:true,results:materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
  const readOwner=process.env.XILE_RETURN_SCENE_BUNDLE?(await import(pathToFileURL(process.env.XILE_RETURN_SCENE_BUNDLE))).readStreetProjection:readStreetProjection;
  return readOwner({env,context:{ownerScope:viewer},body:{mode},owner:actor,view,recheck:async()=>mutateLatest(actor)});
 }
 return {pin,map,lot,home,ground,scope,read,packet,reads,owner,routeWitness,getBytes:()=>reads.reduce((n,k)=>n+(objects.get(k)?.length??0),0)};
}
test('actual immutable phase10 shopping model leaves its exact original measured store during original freshness; not on street before departure',{skip:!FIXTURE,timeout:30000},async()=>{
 const f=fixture(),t=left-1000,inside=await f.read(t,{floor:true}),stay=inside.retailStays?.find(p=>p.modelId===id);
 assert.ok(stay,'actual selected genuine shop phase before departure');
 const originalRoute=f.routeWitness.get(id);assert.ok(originalRoute);assert.equal(stay.retailWindow.leftWorldMs,left);assert.deepEqual(stay.door,f.lot.point);assert.deepEqual(stay.sidewalk,f.lot.sidewalk);
 const floor={level:1,spec:f.lot.spec,plan:serviceFloor(f.lot.spec,1)},insidePacket=f.packet(inside,t,'retail-floor'),
 view={...inside.scope,active:true,mode:'live-v1',scene:'floor',viewerScope:viewer,district,city:0,venue:f.lot.id,pin:f.pin,level:1,worldMs:t,sealSequence:inside.sealSequence,sealAsOfWorldMs:inside.sealAsOfWorldMs};
 const interior=projectSealedShopThreshold({packet:insidePacket,plan:stay,lot:f.lot,floor,view});assert.ok(interior);assert.equal(interior.id,id);assert.equal(interior.phase,'leaving');assert.equal(interior.formalPresence,false);
 const before=await f.read(left-1);assert.ok(!before.plans.some(p=>p.modelId===id),'never draw the actual shop-phase model on street');
 const after=await f.read(left),out=after.plans.find(p=>p.modelId===id);
 assert.ok(out,'the genuine measured same model must resume its original public return path at departure');
 assert.equal(out.transitionProof,'sealed-shop-phase10-return-v1');assert.equal(out.direction,'return');assert.equal(out.intent,'shopping');assert.equal(out.startWorldMs,left);assert.ok(out.endWorldMs>left);
 assert.deepEqual(out.retailWindow,stay.retailWindow);assert.deepEqual(out.pathPoints.at(-1),f.lot.point);assert.deepEqual(out.pathPoints.at(-2),f.lot.sidewalk);
 assert.deepEqual(out.pathPoints[0],f.home.point);assert.deepEqual(out.pathPoints[1],f.home.sidewalk);assert.equal(out.pathPoints.length,8);assert.deepEqual(out.pathPoints,originalRoute);
 assert.ok(out.pathPoints.slice(1).every((p,i)=>f.ground.clear(out.pathPoints[i],p)));
 const p=f.packet(after,left),at=sampleAnonymousCurrentStreetPlan(out,p,left),later=sampleAnonymousCurrentStreetPlan(out,p,left+1000);
 assert.ok(at&&later);assert.deepEqual([at.x,at.y],f.lot.point);assert.equal(at.id,interior.id);assert.equal(later.id,id);
 assert.ok(Math.hypot(later.x-at.x,later.y-at.y)>0&&f.ground.clear([at.x,at.y],[later.x,later.y]));
 assert.equal(at.formalPresence,false);assert.equal(at.interactable,false);assert.equal(at.solid,false);
 assert.equal(sampleAnonymousCurrentStreetPlan(out,p,left-1),null);assert.equal(sampleAnonymousCurrentStreetPlan(out,p,seal+300001),null);
 assert.equal(projectSealedShopThreshold({packet:insidePacket,plan:stay,lot:f.lot,floor,view:{...view,worldMs:left}}),null);
 assert.equal((await f.read(seal+300001)).reason,'sealed-model-stale');
 const hist=await f.read(left,{mode:'historical-v1'});assert.ok(!hist.plans.some(p=>p.modelId===id));
 const disabled=await f.read(left,{transition:false});assert.ok(!disabled.plans.some(p=>p.modelId===id));
 assert.ok(after.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&after.lanesRead<=ANON_STREET_CAPS.lanes&&after.plans.length<=ANON_STREET_CAPS.plans);
 const ordinals=readAnonymousStreetOrdinalCandidates(after,A),omit=filterMaterializedAnonymousStreet(after,ordinals,A);
 assert.ok(!omit.plans.some(p=>p.modelId===id));assert.ok(!('ordinal'in out)&&!('cid'in out)&&!('registeredCid'in out));assert.equal(after.formalWrites,0);
 for(const q of [{...out,transitionProof:undefined},{...out,transitionProof:'other'},{...out,retailWindow:{...out.retailWindow,leftWorldMs:left-1}},
  {...out,retailWindow:{...out.retailWindow,enteredWorldMs:seal+1}},{...out,formalPresence:true},{...out,mode:'historical-v1'}])assert.equal(sampleAnonymousCurrentStreetPlan(q,p,left),null);
 console.log(JSON.stringify({sourceSeal:2,shop:f.lot.name,leavingAfterSeal:left-seal,door:[at.x,at.y],sameAnonModel:true,pathPoints:out.pathPoints.length,formalWrites:0,formalPresence:false,scope:'isolated original eligible origin only'}));
});

test('full original eligible origins via authenticated owner, actual immutable lane supplements only, return recheck and materialized guard',{skip:!FULL,timeout:30000},async()=>{
 const f=fixture(FULL),before=await f.owner(left-1000,true),stay=before.retailStays?.find(p=>p.modelId===id);
 assert.ok(before.ok&&before.available&&stay,JSON.stringify({ok:before.ok,reason:before.reason,stays:before.retailStays?.length}));
 const streetBefore=await f.owner(left-1);assert.ok(streetBefore.ok&&streetBefore.available);assert.ok(!streetBefore.plans.some(p=>p.modelId===id&&sampleAnonymousCurrentStreetPlan(p,streetBefore,left-1)));
 const after=await f.owner(left),p=after.plans?.find(p=>p.modelId===id);
 assert.ok(after.ok&&after.available&&p,JSON.stringify({ok:after.ok,reason:after.reason,plans:after.plans?.length}));
 assert.equal(p.formalPresence,false);assert.deepEqual(p.pathPoints.at(-1),stay.door);assert.deepEqual(p.retailWindow,stay.retailWindow);
 const q=sampleAnonymousCurrentStreetPlan(p,after,left);assert.ok(q&&q.id===id);assert.deepEqual([q.x,q.y],f.lot.point);
 assert.ok(!(await f.owner(left,true)).retailStays.some(p=>p.modelId===id),'same model leaves floor at exclusive boundary');
 const omitted=await f.owner(left,false,true);assert.ok(omitted.ok&&omitted.available);assert.equal(omitted.plans.length,0);
 const changed=await f.owner(left,false,false,'live-v1',a=>({...a,record:{...a.record,ground:{pose:{...a.record.ground.pose,point:[a.record.ground.pose.point[0]+421,a.record.ground.pose.point[1]]}}}}));
 assert.equal(changed.ok,false);assert.equal(changed.reason,'viewer-changed');
 const rolled=await f.owner(left,false,false,'live-v1',a=>({...a,clock:{...a.clock,worldMs:left-1}}));assert.equal(rolled.ok,false);
 assert.ok(after.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&after.lanesRead<=ANON_STREET_CAPS.lanes&&after.plans.length<=ANON_STREET_CAPS.plans);
 console.log(JSON.stringify({fullOriginalOwner:true,sameAnonModel:true,shop:f.lot.name,door:stay.door,sourceSeal:2,formalWrites:0,formalPresence:false}));
});

test('same full measured observer retains existing three-lane/eight-route read budget while recovering genuine return',{skip:!FULL},async()=>{
 const old=fixture(FULL),modern=fixture(FULL),a=await old.read(left,{full:true,transition:false}),b=await modern.read(left,{full:true});
 assert.ok(a.available&&b.available);assert.ok(!a.plans.some(p=>p.modelId===id)&&b.plans.some(p=>p.modelId===id));
 for(const q of [a,b])assert.ok(q.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&q.lanesRead<=ANON_STREET_CAPS.lanes&&q.plans.length<=ANON_STREET_CAPS.plans);
 const measurement={old:{gets:old.reads.length,bytes:old.getBytes(),lanes:a.lanesRead,paths:a.routeAttempts,plans:a.plans.length},
  recovered:{gets:modern.reads.length,bytes:modern.getBytes(),lanes:b.lanesRead,paths:b.routeAttempts,plans:b.plans.length}};
 console.log(JSON.stringify({trueMeasuredReadBudget:measurement,formalWrites:0}));
 assert.ok(modern.reads.length<=old.reads.length+2,'no extra lane fetch; at most one existing bounded descriptor pair if needed');
});

import {createStreetPopulation} from '../../site/city2d-rebuild-population.js';
test('real owner prefetches one immediately adjacent sealed model return; same door appears at departure between ordinary reads',{skip:!FULL,timeout:30000},async()=>{
 const f=fixture(FULL),t=left-1000,inside=await f.owner(t,true),stay=inside.retailStays?.find(p=>p.modelId===id);
 assert.ok(stay,'actual same shopper was inside before leaving');
 const early=await f.owner(t),p=early.plans?.find(p=>p.modelId===id);
 assert.ok(early.ok&&early.available&&p,'original deterministic adjacent return must be safely pre-cached');
 assert.equal(p.transitionProof,'sealed-shop-phase10-return-v1');assert.deepEqual(p.retailWindow,stay.retailWindow);
 assert.equal(early.plans.filter(q=>q.startWorldMs>t).length,1);
 assert.equal(sampleAnonymousCurrentStreetPlan(p,early,t),null);
 assert.equal(sampleAnonymousCurrentStreetPlan(p,early,left-1),null);
 const floor={level:1,spec:f.lot.spec,plan:serviceFloor(f.lot.spec,1)},fv={...inside.scope,active:true,mode:'live-v1',scene:'floor',viewerScope:viewer,district,city:0,venue:f.lot.id,pin:f.pin,level:1,worldMs:t,sealSequence:inside.sealSequence,sealAsOfWorldMs:inside.sealAsOfWorldMs};
 assert.equal(projectSealedShopThreshold({packet:inside,plan:stay,lot:f.lot,floor,view:fv})?.id,id);
 assert.equal(projectSealedShopThreshold({packet:inside,plan:stay,lot:f.lot,floor,view:{...fv,worldMs:left}}),null);
 const session={scope:viewer,pin:f.pin,map:{view:()=>({pin:f.pin,districtAt:()=>district})},scene:()=> 'street',world:{ground:()=>f.ground}};
 let stamp=0,calls=0;session.population=async()=>{calls++;return early};
 const client=createStreetPopulation(session,{now:()=>stamp}),sampleAt=worldMs=>client.sample({active:true,x:f.lot.point[0],y:f.lot.point[1],worldMs});
 sampleAt(t);await new Promise(resolve=>setImmediate(resolve));
 assert.ok(!sampleAt(t).some(q=>q.id===id));assert.ok(!sampleAt(left-1).some(q=>q.id===id));
 stamp=20;const first=sampleAt(left).find(q=>q.id===id);assert.ok(first);
 assert.deepEqual([first.x,first.y],stay.door);stamp=40;const next=sampleAt(left+1000).find(q=>q.id===id);
 assert.ok(next&&next.formalPresence===false&&Math.hypot(next.x-first.x,next.y-first.y)>0);
 assert.ok(f.ground.clear([first.x,first.y],[next.x,next.y]));assert.equal(calls,1,'no extra polling');
 assert.ok(!sampleAt(left-1).some(q=>q.id===id),'real rollback clears cache');
 client.setMode('off');assert.deepEqual(sampleAt(left),[]);
 assert.equal(sampleAnonymousCurrentStreetPlan(p,early,seal+300001),null);
 const material=await f.owner(t,false,true);assert.equal(material.plans.length,0);
 assert.ok(!(await f.owner(t,false,false,'historical-v1')).plans.some(q=>q.modelId===id));
 const denied=await f.owner(t,false,false,'live-v1',a=>({...a,record:{...a.record,ground:{pose:{...a.record.ground.pose,point:[a.record.ground.pose.point[0]+421,a.record.ground.pose.point[1]]}}}}));assert.equal(denied.ok,false);
 const wrong=createStreetPopulation({...session,scope:'other-scope'},{now:()=>stamp});
 wrong.sample({active:true,x:f.lot.point[0],y:f.lot.point[1],worldMs:t});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(wrong.sample({active:true,x:f.lot.point[0],y:f.lot.point[1],worldMs:left}),[]);
 assert.equal(early.formalWrites,0);assert.equal(early.actualPositions,null);assert.equal(early.actualAttendance,null);
 console.log(JSON.stringify({sourceSeal:2,actualShop:f.lot.name,sameAnonymousEntranceAndExit:true,noPredepartureStreetVisibility:true,firstDoor:stay.door,clientReads:1,originalFreshness:300000,formalWrites:0}));
});

test('prefetch uses only spare real route budget and does not displace current plans or fetch extra objects',{skip:!FULL,timeout:30000},async()=>{
 const old=fixture(FULL),modern=fixture(FULL),t=left-1000,a=await old.read(t,{full:true}),b=await modern.read(t,{full:true,prefetch:true});
 assert.ok(a.available&&b.available);const pending=b.plans.filter(p=>p.startWorldMs>t);
 assert.equal(pending.length,1);assert.equal(pending[0].modelId,id);
 assert.deepEqual(b.plans.filter(p=>p.startWorldMs<=t),a.plans,'all already eligible current plans retained exactly');
 assert.ok(b.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&b.lanesRead<=ANON_STREET_CAPS.lanes&&b.plans.length<=ANON_STREET_CAPS.plans);
 assert.deepEqual(modern.reads,old.reads,'prefetch reuses exact already-read sealed phase, no new R2 read');
 const m={old:{gets:old.reads.length,bytes:old.getBytes(),paths:a.routeAttempts,plans:a.plans.length},
 prefetched:{gets:modern.reads.length,bytes:modern.getBytes(),paths:b.routeAttempts,plans:b.plans.length}};
 assert.equal(m.prefetched.bytes,m.old.bytes);assert.equal(b.formalWrites,0);
 assert.ok(!(await modern.read(t,{full:true,prefetch:true,mode:'historical-v1'})).plans.some(p=>p.modelId===id));
 console.log(JSON.stringify({originalSpareBudget:m,formalWrites:0}));
});
