import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../site/city2d-rebuild-services.js';
import {projectSealedShopThreshold} from '../../site/city2d-sealed-shop-threshold.js';
import {streetGeometry} from '../map-versioning/rebuild/population/geometry.mjs';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
import {createCurrentAnonymousStreetReader as make,anonymousCurrentStreetAuthority as A,readAnonymousStreetOrdinalCandidates,ANON_STREET_CAPS} from './world63-current-anonymous-street-reader.mjs';
const fixture=process.env.XILE_ANON_STREET_FIXTURE;
const target=1805046630409,epochId='national-initial-world.formal.v2',epochAt=1802479753842,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const store='xlb-yd-xl-xlc-main-0001-1197',supermarket='xlb-yd-xl-xlc-main-0001-10zz',identity='anon-model-a1efd7aed5c5da86604a0fcfa0f6793a02b15e86300a2196b678a1ca11b650f1';
function actual(){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 assert.equal(sha(bytes),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root))),map=openDistrict(JSON.parse(bytes));
 assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
 const index=JSON.parse(readFileSync(join(fixture,'index.json'),'utf8')),objects=new Map();
 for(const [k,v] of Object.entries(index)){
  const body=readFileSync(join(fixture,k+'.bin'));assert.equal(body.length,v.len);assert.equal(sha(body),v.sha);objects.set(v.key,body)
 }
 assert.equal(JSON.parse(readFileSync(join(fixture,'head.bin'))).target,target);
 const reads=[],archive={async get(k){reads.push(k);const b=objects.get(k);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}};
 const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)});
 const reader=make({archive,input:archive,enabled:()=>true,includeRetailWindows:true,enableVerifiedRouteSegments:true});
 function read(lot,t,retail,geometry=streetGeometry(map,lot.point),prefetch=false){
  const selected=prefetch?make({archive,input:archive,enabled:()=>true,includeRetailWindows:true,enableVerifiedRouteSegments:true,prefetchVerifiedShopArrival:true}):reader;
  const observer={room:'street',city:0,position:lot.point,...(retail?{surface:'retail-floor',venue:lot.id}:{})};
  return selected.read({scope:scope(t),mode:'live-v1',observer,geometry},A)
 }
 let checks=[];
 async function owner(lot,t,materialized=false){
  const floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)},subject={cid:'isolated-test',generation:1,epochId,epochAt},viewer='isolated-retail-scope';
  const actor={verified:true,scope:viewer,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:t,paused:false,rate:50},
   record:{scope:viewer,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
  const view={pin,districtAt:()=>district,district:async()=>map,locate:async id=>map.locate(id)};
  const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',
   WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive,WORLD63_NATIONAL_LIFE_INPUTS:archive,
   XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:typeof materialized==='function'?materialized(args.slice(2)).map(ordinal=>({ordinal})):materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
  const ownerRead=process.env.XILE_ARRIVAL_SCENE_BUNDLE?(await import(pathToFileURL(process.env.XILE_ARRIVAL_SCENE_BUNDLE))).readStreetProjection:readStreetProjection;
  const reply=await ownerRead({env,context:{ownerScope:viewer},body:{mode:'live-v1'},owner:actor,view,recheck:async()=>actor});
  return {reply,floor,view:{active:true,mode:'live-v1',scene:'floor',viewerScope:viewer,district,city:0,venue:lot.id,pin,level:1,worldMs:t,...reply.scope,sealSequence:reply.sealSequence,sealAsOfWorldMs:reply.sealAsOfWorldMs}};
 }
 return {map,reader,read,owner,checks,scope,reads,getBytes:()=>reads.reduce((n,k)=>n+(objects.get(k)?.length??0),0)}
}
test('actual same supermarket scope does not spend model/identity/route budget on unrelated verified street intents',{skip:!fixture,timeout:60000},async()=>{
 const f=actual(),lot=f.map.locate(supermarket);assert.equal(lot.name,'喜乐城超市 47951号');
 const street=await f.read(lot,target+1000,false);assert.ok(street.available);
 assert.ok(street.plans.some(p=>p.intent==='job-search'&&p.destination.venue!==lot.id));
 const scoped=await f.read(lot,target+1000,true);assert.ok(scoped.available);
 assert.ok(scoped.plans.every(p=>p.intent==='shopping'&&p.destination.venue===lot.id));
 assert.ok(scoped.retailStays.length>0&&scoped.retailStays.every(p=>p.venue===lot.id));
 assert.ok(scoped.routeAttempts<street.routeAttempts,'irrelevant venue/intent must not consume route calculation');
 assert.equal(readAnonymousStreetOrdinalCandidates(scoped,A).length,scoped.plans.length+scoped.retailStays.length);
 const {reply}=await f.owner(lot,target+1000);assert.equal(reply.ok,true);
 assert.equal(f.checks.at(-1).length-2,reply.plans.length+reply.retailStays.length);
 assert.ok(scoped.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&scoped.lanesRead<=ANON_STREET_CAPS.lanes);
 assert.equal(reply.formalWrites,0);assert.equal(reply.formalPresence,false);
 console.log(JSON.stringify({shop:lot.name,unscopedAttempts:street.routeAttempts,scopedAttempts:scoped.routeAttempts,
  unscopedModels:street.plans.length+street.retailStays.length,scopedModels:scoped.plans.length+scoped.retailStays.length,
  sameOwnerOrdinalChecks:f.checks.at(-1).length-2,formalWrites:0}));
});
test('genuine sealed outbound shopper is visible inside the same real measured shop immediately after its model door crossing, without stale/foreign/formal leakage',{skip:!fixture,timeout:60000},async()=>{
 const f=actual(),lot=f.map.locate(store);assert.equal(lot.name,'喜乐城沿街店铺 48283号');
 const street=await f.read(lot,target+1000,false),p=street.plans.find(p=>p.modelId===identity);
 assert.ok(p);assert.equal(p.destination.venue,lot.id);assert.equal(p.direction,'outbound');assert.equal(p.retailWindow.enteredWorldMs,target+103433);
 const t=p.retailWindow.enteredWorldMs;
 const before=await f.owner(lot,t-1);assert.ok(!before.reply.plans.some(q=>q.modelId===identity&&
  projectSealedShopThreshold({packet:before.reply,plan:q,lot,floor:before.floor,view:before.view})),
  'an authorized pending original model must not be visible inside before its exact arrival');
 const during=await f.owner(lot,t+1000),reply=during.reply;
 assert.equal(reply.ok,true);assert.equal(reply.venue,lot.id);
 const accepted=reply.plans.find(q=>q.modelId===identity);assert.ok(accepted,'fresh sealed outbound reached its original verified shop window');
 assert.deepEqual(accepted.pathPoints,p.pathPoints);assert.equal(accepted.formalPurchase,false);
 const at=projectSealedShopThreshold({packet:reply,plan:accepted,lot,floor:during.floor,view:during.view});
 assert.ok(at);assert.equal(at.id,identity);assert.equal(at.phase,'entering');assert.equal(at.modelOnly,true);
 assert.equal(at.formalPresence,false);assert.equal(at.confirmedVisit,false);assert.equal(at.formalPurchase,false);
 const omit=await f.owner(lot,t+1000,true);assert.ok(!omit.reply.plans.some(q=>q.modelId===identity));
 const stale=await f.owner(lot,target+300001);assert.equal(stale.reply.available,false);assert.equal(stale.reply.reason,'sealed-model-stale');
 console.log(JSON.stringify({shop:lot.name,seal:reply.sealSequence,crossingAfterSeal:t-target,modelOnly:true,formalWrites:reply.formalWrites}));
});

import {createRetailModelVisitors} from '../../site/city2d-retail-model-visitors.js';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('genuine already-sealed model arriving at the observed measured shop is cached before arrival and enters exactly at its own boundary between normal reads',{skip:!fixture,timeout:60000},async()=>{
 const f=actual(),lot=f.map.locate(store),entered=target+103433,early=entered-1000;
 const street=await f.read(lot,early,false),p=street.plans.find(q=>q.modelId===identity);
 assert.ok(p&&p.direction==='outbound'&&p.retailWindow.enteredWorldMs===entered);
 const outcome=await f.owner(lot,early),packet=outcome.reply;
 assert.ok(packet.ok&&packet.available&&packet.retailStays.length>0,'actual already-authorized floor population');
 const prefetched=packet.plans.find(q=>q.modelId===identity);
 assert.ok(prefetched,'same already-sealed actual shopper needs an authenticated pre-arrival packet');
 assert.equal(prefetched.retailPrefetchProof,'sealed-shop-phase1-arrival-v1');assert.deepEqual(prefetched.pathPoints,p.pathPoints);assert.deepEqual(prefetched.retailWindow,p.retailWindow);
 const viewAt=worldMs=>({...outcome.view,worldMs});
 assert.equal(projectSealedShopThreshold({packet,plan:prefetched,lot,floor:outcome.floor,view:viewAt(early)}),null);
 assert.equal(projectSealedShopThreshold({packet,plan:prefetched,lot,floor:outcome.floor,view:viewAt(entered-1)}),null);
 const outside=sampleAnonymousCurrentStreetPlan(p,{...street,scope:street.scope},entered-1);
 assert.ok(outside&&outside.id===identity);assert.equal(sampleAnonymousCurrentStreetPlan(p,street,entered),null);
 const first=projectSealedShopThreshold({packet,plan:prefetched,lot,floor:outcome.floor,view:viewAt(entered)});
 assert.ok(first&&first.id===identity&&first.phase==='entering');assert.deepEqual([first.x,first.y],outcome.floor.plan.entry);
 const interior=projectSealedShopThreshold({packet,plan:prefetched,lot,floor:outcome.floor,view:viewAt(entered+25000)});
 assert.ok(interior&&interior.x===first.x&&interior.y<first.y&&interior.formalPresence===false);
 const frozen=projectSealedShopThreshold({packet,plan:prefetched,lot,floor:outcome.floor,view:viewAt(entered+125000)});assert.ok(frozen&&frozen.phase==='in-foyer');
 let calls=0,stamp=0,mode='live-v1',scopeId=packet.viewerScope;
 const pose={...outcome.floor,x:outcome.floor.plan.entry[0],y:outcome.floor.plan.entry[1]},session={get scope(){return scopeId},pin:outcome.view.pin,map:{view:()=>({pin:outcome.view.pin})},scene:()=> 'floor',lot:()=>lot,floor:()=>({pose:()=>pose}),population:async()=>{calls++;return packet}};
 const client=createRetailModelVisitors(session,{enabled:true,mode:()=>mode,now:()=>stamp}),sample=t=>client.sample({active:true,worldMs:t,lot,pose});
 sample(early);await settle();
 for(const t of [early,entered-1,entered,entered+25000,entered+125000]){
  stamp=(t-early)/50;const rows=sample(t),same=rows.filter(q=>q.id===identity);
  assert.equal(same.length,t<entered?0:1);assert.ok(rows.every(q=>q.formalPresence===false&&q.modelOnly===true));
  if(t===entered)assert.deepEqual([same[0].x,same[0].y],outcome.floor.plan.entry);
 }
 assert.equal(calls,1,'entire original entrance occurs between ordinary owner reads; no extra poll');
 const t=entered+150000;stamp=(t-early)/50;
 mode='off';assert.deepEqual(sample(t),[]);mode='live-v1';sample(t);await settle();assert.ok(sample(t).some(q=>q.id===identity));
 scopeId='wrong';assert.deepEqual(sample(t),[]);
 const omitted=await f.owner(lot,early,true);assert.ok(!omitted.reply.plans.some(q=>q.modelId===identity));
 const expired=await f.owner(lot,target+300001);assert.equal(expired.reply.available,false);
 assert.ok(packet.plans.length+packet.retailStays.length<=ANON_STREET_CAPS.plans);
 console.log(JSON.stringify({shop:lot.name,sameModel:true,seal:packet.sealSequence,arrivalAfterSeal:entered-target,actualFootpoints:[first.x,first.y,interior.x,interior.y],displayBeforeArrival:0,originalReadCount:1,formalWrites:0}));
});


test('arrival prefetch uses only spare existing budgets, no extra immutable object reads or separate materialization query, and no prefetch on a floor lacking current candidates',{skip:!fixture,timeout:60000},async()=>{
 const entered=target+103433,early=entered-1000,a=actual(),b=actual(),lot=a.map.locate(store),other=b.map.locate(store);
 const ordinary=await a.read(lot,early,true),expanded=await b.read(other,early,true,streetGeometry(b.map,other.point),true);
 assert.ok(ordinary.available&&expanded.available&&ordinary.retailStays.length>0);
 assert.deepEqual(expanded.retailStays,ordinary.retailStays);assert.deepEqual(expanded.plans.filter(p=>p.retailPrefetchProof===undefined),ordinary.plans);
 const pending=expanded.plans.filter(p=>p.retailPrefetchProof==='sealed-shop-phase1-arrival-v1');assert.equal(pending.length,1);assert.equal(pending[0].modelId,identity);
 assert.deepEqual(b.reads,a.reads,'no added immutable R2 object access');assert.equal(b.getBytes(),a.getBytes());const prefetchReads=b.reads.length,prefetchBytes=b.getBytes();
 assert.ok(expanded.plans.length+expanded.retailStays.length<=ANON_STREET_CAPS.plans);assert.ok(expanded.routeAttempts<=ANON_STREET_CAPS.routeAttempts&&expanded.lanesRead<=ANON_STREET_CAPS.lanes);
 const before=b.checks.length,owner=await b.owner(other,early);assert.equal(b.checks.length-before,1,'single existing materialization IN query');assert.ok(owner.reply.plans.some(q=>q.modelId===identity));
 // Original current companions omitted by formal materialization. The
 // pending model is still independently checked but not exposed in an
 // otherwise empty, already validated floor after owner recheck.
 const noCurrent=await b.owner(other,early,ordinals=>ordinals.slice(0,-1));
 assert.equal(noCurrent.reply.plans.length,0);assert.equal(noCurrent.reply.retailStays.length,0);
 // Preserve all original geo proofs except explicitly refusing every
 // currently eligible model in this isolated fixture. The actual known
 // arrival route must not be attempted and cannot trigger a new query.
 const g=streetGeometry(b.map,other.point);let futureRoutes=0;
 const noActive=await b.read(other,early,true,{...g,route(o,p,n,w,...rest){if(w.direction==='outbound'&&w.endWorldMs===entered){futureRoutes++;return g.route(o,p,n,w,...rest)}return null}},true);
 assert.ok(noActive.available);assert.equal(noActive.plans.length,0);assert.equal(noActive.retailStays.length,0);assert.equal(futureRoutes,0);
 console.log(JSON.stringify({verifiedSameShop:lot.name,old:{gets:a.reads.length,bytes:a.getBytes(),routes:ordinary.routeAttempts,current:ordinary.plans.length+ordinary.retailStays.length},prefetch:{gets:prefetchReads,bytes:prefetchBytes,routes:expanded.routeAttempts,current:expanded.plans.length+expanded.retailStays.length-pending.length,pending:pending.length},sameReadList:true,materializationQueries:1,emptyFloorPending:0,formalWrites:0}));
});
