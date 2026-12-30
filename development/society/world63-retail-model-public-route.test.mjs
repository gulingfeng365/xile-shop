import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:1});
function fixtures(dir=FIXTURE){
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),byName={},objects=new Map();for(const [k,v] of Object.entries(meta)){const data=readFileSync(join(dir,k+'.bin'));assert.equal(data.length,v.len);assert.equal(sha(data),v.sha);byName[k]={...v,data};objects.set(v.key,data)}
 return {meta,byName,objects}
}
function storage(f,mutate){
 const reads=[];return {reads,archive:{async get(key){reads.push(key);const b=mutate?.(key)??f.objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
}

import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../site/city2d-rebuild-services.js';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
import {projectSealedShopThreshold,sampleRetailPublicRoute,verifiedRetailPublicModel} from '../../site/city2d-sealed-shop-threshold.js';
import {createFloorVisit} from '../../site/city2d-rebuild-floor.js';
import {floorClear,clip} from '../../site/city2d-rebuild-physics.js';
import {contains} from '../../site/city2d-rebuild-block.js';
import {metre} from '../../site/city2d-grid.js';
const qms=target+1000,scopeId='local-test';
function fixture(){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root))),knownDistrict={
  '83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee':'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4',
  '306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27':'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'};
 assert.equal(sha(bytes),knownDistrict[pin.manifestDigest],'exact known signed district only');
 const dm=openDistrict(JSON.parse(bytes)),lot=dm.locate('xlb-yd-xl-xlc-main-0001-10zz'),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 const subject={cid:'isolated-cid',generation:1,epochId,epochAt},actor={verified:true,scope:scopeId,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:qms,paused:false,rate:50},record:{scope:scopeId,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
 const view={pin,districtAt:()=>district,district:async()=>dm,locate:async id=>dm.locate(id)},archive=storage(fixtures()),checks=[];
 let materialized=false;
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive.archive,WORLD63_NATIONAL_LIFE_INPUTS:archive.archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:args.slice(2).filter(ordinal=>materialized===true||Number.isSafeInteger(materialized)&&ordinal===materialized).map(ordinal=>({ordinal}))})}}}}}};
 const call=(o=actor,next=o,b={mode:'live-v1'})=>readStreetProjection({env,context:{ownerScope:scopeId},body:b,owner:o,view,recheck:async()=>next});
 return {pin,dm,lot,floor,actor,view,call,env,archive,checks,materialize:(only=true)=>materialized=only};
}


const publicKinds=new Set(['sales','produce','reading','seating']);
function sample(f,a,pose,p,t){
 return projectSealedShopThreshold({packet:a,plan:p,lot:f.lot,floor:pose,
  view:{...a.scope,active:true,mode:'live-v1',scene:'floor',viewerScope:scopeId,city:p.city,district:f.lot.district,venue:f.lot.id,pin:f.pin,level:1,worldMs:t,sealSequence:a.sealSequence,sealAsOfWorldMs:a.sealAsOfWorldMs}})
}
const readFixture=async()=>{const f=fixture(),a=await f.call(),pose=createFloorVisit({lot:f.lot}).pose();assert.ok(a.available&&a.retailStays.length===2);return {f,a,pose}};
test('actual current verified shopper follows the original measured public aisle and enters the actual sales room within its genuine seal freshness',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,a,pose}=await readFixture(),p=a.retailStays[0],start=sample(f,a,pose,p,a.worldMs),later=sample(f,a,pose,p,a.worldMs+250000);
 assert.equal(start.id,p.modelId);assert.equal(later.id,p.modelId);assert.equal(start.routeProof,later.routeProof);
 assert.equal(start.positionAuthority,'sealed-model-retail-public-route-v1');assert.equal(later.phase,'entering');
 const room=pose.plan.rooms.find(r=>r.id===later.publicTargetRoomId);assert.equal(room.kind,'sales');assert.ok(contains(room.rect,later.x,later.y,-8));
 assert.ok(!contains(room.rect,start.x,start.y),'same resident arrives from the actual public aisle, not an invented in-room position');
 const [venue,roomId,pts]=JSON.parse(later.routeProof);assert.equal(venue,f.lot.id);assert.equal(roomId,room.id);
 assert.deepEqual(pts[0],pose.plan.entry);assert.deepEqual(pts[1],[pose.plan.entry[0],pose.plan.entry[1]-2*metre]);
 assert.ok(contains(room.rect,...pts.at(-1),-8));
 for(let i=1;i<pts.length;i++){
  assert.ok(floorClear(pose.spec,pose.plan,pts[i-1],pts[i]));
  assert.ok(!pose.plan.rooms.some(r=>!publicKinds.has(r.kind)&&clip(r.rect,pts[i-1],pts[i],8)));
 }
 for(const q of [start,later]){
  assert.ok(verifiedRetailPublicModel(pose.spec,pose.plan,f.lot.id,q));assert.equal(q.formalPresence,false);
  assert.equal(q.interactable,false);assert.equal(q.formalPurchase,false);assert.equal(q.confirmedVisit,false);assert.equal(q.solid,false);
 }
 assert.equal(sample(f,a,pose,p,a.sealAsOfWorldMs+300001),null,'cannot use modeled route beyond original sealed freshness');
 assert.equal(sample(f,a,pose,p,p.retailWindow.leftWorldMs),null,'never extend original shopping interval');
 assert.equal(sample(f,{...a,viewerScope:'wrong'},pose,p,a.worldMs),null);
 f.materialize();const removed=await f.call();assert.equal(removed.retailStays.length,0);assert.equal(sample(f,removed,pose,p,a.worldMs),null,'original materialization veto must not be bypassed');
 console.log(JSON.stringify({map:f.pin.revision,shop:f.lot.name,model:p.modelId,originalWindow:p.retailWindow,
  from:[start.x,start.y],inside:[later.x,later.y],actualRoom:room.id,steps:pts.length,formalPresence:false,formalWrites:0}));
});
test('the public route geometry exactly completes at the original door, with lawful dwell, unchanged ID, and no invented longer sealed lifetime',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,a,pose}=await readFixture();
 for(const p of a.retailStays){
  const windowMs=p.retailWindow.leftWorldMs-p.retailWindow.enteredWorldMs,common={spec:pose.spec,plan:pose.plan,venue:f.lot.id,id:p.modelId,windowMs};
  // This is pure isolated geometry over the existing real window, not an
  // authorization of historical or unobserved current model positions.
  const first=sampleRetailPublicRoute({...common,elapsedMs:0}),[venue,roomId,pts]=JSON.parse(first.routeProof);
  const total=pts.slice(1).reduce((sum,v,i)=>sum+Math.hypot(v[0]-pts[i][0],v[1]-pts[i][1]),0),legMs=Math.ceil(total/(2*metre)*100000);
  assert.deepEqual([first.x,first.y],pose.plan.entry);assert.equal(venue,f.lot.id);
  assert.ok(windowMs>=legMs*2+150000);
  const mid=sampleRetailPublicRoute({...common,elapsedMs:Math.floor(windowMs/2)});
  assert.deepEqual([mid.x,mid.y],pts.at(-1));assert.equal(mid.phase,'in-public-area');assert.equal(mid.walkStep,0);
  assert.equal(mid.routeProof,first.routeProof);
  let last=null,hasSwing=false;
  for(let elapsedMs=0;elapsedMs<windowMs;elapsedMs+=Math.max(1,Math.floor(windowMs/160))){
   const q=sampleRetailPublicRoute({...common,elapsedMs});assert.ok(q&&q.routeProof===first.routeProof);
   assert.ok(floorClear(pose.spec,pose.plan,[q.x,q.y]));assert.ok(!pose.plan.rooms.some(r=>!publicKinds.has(r.kind)&&contains(r.rect,q.x,q.y)));
   assert.ok(verifiedRetailPublicModel(pose.spec,pose.plan,f.lot.id,{...q,id:p.modelId,venue:f.lot.id}));
   if(last)assert.ok(Math.hypot(q.x-last.x,q.y-last.y)<=total/(legMs/1000)*(Math.floor(windowMs/160)/1000)+1e-5,'no teleport in physical model route');
   if(Math.abs(q.walkStep)>.1)hasSwing=true;last=q;
  }
  const end=sampleRetailPublicRoute({...common,elapsedMs:windowMs-1});assert.equal(end.phase,'leaving');
  assert.ok(Math.hypot(end.x-pose.plan.entry[0],end.y-pose.plan.entry[1])<1e-3);
  assert.equal(sampleRetailPublicRoute({...common,elapsedMs:windowMs}),null);
  assert.equal(sampleRetailPublicRoute({...common,windowMs:100000,elapsedMs:1}),null,'short visit can never be accelerated through public area to manufacture dwell');
  assert.ok(hasSwing);console.log(JSON.stringify({model:p.modelId,room:roomId,routeMetres:total/metre,legSimulationMs:legMs,dwellSimulationMs:windowMs-legMs*2,pureRouteGeometryOnly:true}));
 }
});
test('malformed public route position, identity, target, heading, venue or stale/mutated floor never passes the independent first-person geometry check',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,a,pose}=await readFixture(),q=sample(f,a,pose,a.retailStays[0],a.worldMs+250000);
 assert.ok(verifiedRetailPublicModel(pose.spec,pose.plan,f.lot.id,q));
 for(const bad of [{...q,x:q.x+1},{...q,y:q.y-1},{...q,heading:q.heading+.1},{...q,elapsedMs:q.elapsedMs+1000},
  {...q,routeProof:q.routeProof+' '},{...q,publicTargetRoomId:'other-room'},{...q,venue:'another-venue'},
  {...q,id:'bad-id'},{...q,windowMs:100000}])assert.equal(verifiedRetailPublicModel(pose.spec,pose.plan,f.lot.id,bad),false);
 const badPlan={...pose.plan,walls:[...pose.plan.walls,[q.x-1,q.y-1,2,2]]};
 assert.equal(verifiedRetailPublicModel(pose.spec,badPlan,f.lot.id,q),false,'new blocked geometry must not retain old route proof');
});
