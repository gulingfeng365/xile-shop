import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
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
 const archive={async get(k){const b=objects.get(k);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}};
 const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)});
 const reader=make({archive,input:archive,enabled:()=>true,includeRetailWindows:true,enableVerifiedRouteSegments:true});
 function read(lot,t,retail,geometry=streetGeometry(map,lot.point)){
  const observer={room:'street',city:0,position:lot.point,...(retail?{surface:'retail-floor',venue:lot.id}:{})};
  return reader.read({scope:scope(t),mode:'live-v1',observer,geometry},A)
 }
 let checks=[];
 async function owner(lot,t,materialized=false){
  const floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)},subject={cid:'isolated-test',generation:1,epochId,epochAt},viewer='isolated-retail-scope';
  const actor={verified:true,scope:viewer,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:t,paused:false,rate:50},
   record:{scope:viewer,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
  const view={pin,districtAt:()=>district,district:async()=>map,locate:async id=>map.locate(id)};
  const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',
   WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive,WORLD63_NATIONAL_LIFE_INPUTS:archive,
   XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
  const reply=await readStreetProjection({env,context:{ownerScope:viewer},body:{mode:'live-v1'},owner:actor,view,recheck:async()=>actor});
  return {reply,floor,view:{active:true,mode:'live-v1',scene:'floor',viewerScope:viewer,district,city:0,venue:lot.id,pin,level:1,worldMs:t,...reply.scope,sealSequence:reply.sealSequence,sealAsOfWorldMs:reply.sealAsOfWorldMs}};
 }
 return {map,reader,read,owner,checks,scope}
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
 const before=await f.owner(lot,t-1);assert.ok(!before.reply.plans.some(q=>q.modelId===identity));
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
