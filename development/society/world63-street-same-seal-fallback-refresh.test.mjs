import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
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
import {projectSealedShopThreshold} from '../../site/city2d-sealed-shop-threshold.js';
const qms=target+1000,scopeId='local-test';
function fixture(){
 const root=new URL('../map-versioning/rebuild/rail-map/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 assert.equal(sha(bytes),'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7');
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root))),dm=openDistrict(JSON.parse(bytes)),lot=dm.locate('xlb-yd-xl-xlc-main-0001-10zz'),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 const subject={cid:'isolated-cid',generation:1,epochId,epochAt},actor={verified:true,scope:scopeId,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:qms,paused:false,rate:50},record:{scope:scopeId,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
 const view={pin,districtAt:()=>district,district:async()=>dm,locate:async id=>dm.locate(id)},archive=storage(fixtures()),checks=[];
 let materialized=false;
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive.archive,WORLD63_NATIONAL_LIFE_INPUTS:archive.archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
 const call=(o=actor,next=o,b={mode:'live-v1'})=>readStreetProjection({env,context:{ownerScope:scopeId},body:b,owner:o,view,recheck:async()=>next});
 return {pin,dm,lot,floor,actor,view,call,env,archive,checks,materialize:()=>materialized=true};
}


import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {anonymousStreetFigureInViewport,createStreetPopulation,streetPopulationText} from '../../site/city2d-rebuild-population.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';
import {npcSceneSample} from '../../site/city2d-routine.js';
import {camera} from '../../site/city2d-orbit.js';
const settle=()=>new Promise(r=>setImmediate(r));
const tps=1.5,slow=tps/50;
const originalDoor='xlb-yd-xl-xlc-main-0001-12u0',nextDoor='xlb-yd-xl-xlc-main-0001-12u1';
const walkId='xl-walk-244510191-2-30217907';
async function measuredRefresh(){
 const f=fixture(),g=streetGround(f.dm),base=f.actor,pt=f.dm.locate(originalDoor).sidewalk,w=390,h=760,scale=Math.min(2.15,Math.max(w/840,h/560,.93));
 assert.deepEqual(pt,[7888704,8452408]);assert.ok(g.clear(pt,pt));
 const blocks=f.dm.around([pt[0]-900,pt[1]-900,1800,1800]),cam=camera(0,...pt,w,h,scale,w/2-pt[0]*scale,h/2-pt[1]*scale,true);
 const visible=q=>anonymousStreetFigureInViewport(cam.sx+((q.x-pt[0])*Math.cos(cam.a)-(q.y-pt[1])*Math.sin(cam.a))*scale,cam.sy+((q.x-pt[0])*Math.sin(cam.a)+(q.y-pt[1])*Math.cos(cam.a))*scale*cam.pitch,w,h,scale);
 const actor={...base,clock:{...base.clock,rate:tps},record:{...base.record,ground:{pose:{pin:f.pin,scene:'street',district,point:pt}}}};
 const get=(ms,other=actor)=>f.call({...other,clock:{...other.clock,worldMs:ms}});
 const initial=qms+83220,refresh=initial+16500,arrival=initial+16560;
 const a=await get(initial),b=await get(refresh);
 assert.equal(a.available,true);assert.equal(b.available,true);
 assert.equal(a.plans.length,2);assert.deepEqual(a.plans,b.plans);assert.deepEqual(a.viewport,b.viewport);
 assert.ok(!a.plans.some(p=>{const r=sampleAnonymousCurrentStreetPlan(p,a,initial);return r&&visible(r)}));
 assert.ok(!b.plans.some(p=>{const r=sampleAnonymousCurrentStreetPlan(p,b,arrival);return r&&visible(r)}));
 const rows=(sampler,admission,ms)=>{const r=npcSceneSample(ms);return blocks.flatMap(b=>sampler.sample({rebuild:{blocks:[b],bounds:b.envelope}},r.artMs,r.hour,slow,admission))};
 const sampler=()=>createRebuildWalkers({ground:g,pin:f.pin});
 function begin(next=b){
  let stamp=0,calls=0;
  const ctx={active:true,x:pt[0],y:pt[1]},pop=createStreetPopulation({scope:scopeId,pin:f.pin,map:{view:()=>f.view},world:{ground:()=>g},scene:()=> 'street',population:async()=>++calls===1?a:next},{now:()=>stamp});
  return {pop,at:(t,ms=initial+Math.round(t*tps))=>{stamp=t;return pop.sample({...ctx,worldMs:ms})},calls:()=>calls};
 }
 return {f,g,pt,visible,initial,refresh,arrival,a,b,get,actor,rows,sampler,begin};
}
test('same immutable off-camera owner refresh must not suppress a real measured new local walk',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=await measuredRefresh(),{initial,refresh,arrival,rows,visible}=f,s=f.sampler(),ref=f.sampler(),b=f.begin();
 assert.ok(!rows(s,'start',initial).some(q=>q.id===walkId));rows(ref,'start',initial);
 b.at(0);await settle();b.pop.rendered(0);assert.equal(b.pop.ambient(),true);
 for(let t=20;t<11000;t+=20){rows(s,'start',initial+Math.round(t*tps));rows(ref,'start',initial+Math.round(t*tps));b.pop.rendered(0)}
 assert.ok(!rows(s,'start',refresh).some(q=>q.id===walkId));rows(ref,'start',refresh);
 b.at(11000);b.pop.rendered(0);await settle();assert.equal(b.calls(),2);
 const before=rows(ref,'start',arrival).find(q=>q.id===walkId);
 assert.ok(before&&visible(before)&&before.progress<.01&&before.modelOnly&&!before.formalPresence&&!before.actualDuty);
 assert.equal(before.originDoor,originalDoor);assert.equal(before.destinationDoor,nextDoor);
 const at=rows(s,b.pop.ambient()?'start':'drain',arrival);b.pop.rendered(0);
 const after=rows(s,b.pop.ambient()?'start':'drain',arrival+30),expected=rows(ref,'start',arrival+30).find(q=>q.id===walkId);
 const shown=at.find(q=>q.id===walkId),kept=after.find(q=>q.id===walkId);
 console.log(JSON.stringify({source:'original signed local visual route (not formal)',id:walkId,seal:f.a.sealSequence,plans:f.b.plans.length,atDoor:shown&&visible(shown),nextFrame:kept&&visible(kept),sameOriginalDoor:originalDoor,otherDoor:nextDoor,view:f.pt,modelPoint:[shown?.x,shown?.y],reads:b.calls()}));
 assert.ok(shown&&kept&&visible(shown)&&visible(kept),'ordinary door departure and following frame survive an unchanged authenticated refresh');
 assert.deepEqual(shown,before);assert.deepEqual(kept,expected);
});
test('unchanged source only inherits a prior valid empty evaluation; other evidence resets the decision',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=await measuredRefresh();
 async function second(next,n=0,t=11000){
  const b=f.begin(next);b.at(0);await settle();b.pop.rendered(n);b.at(t);await settle();assert.equal(b.calls(),2);return b.pop;
 }
 const same=await second(f.b);assert.equal(same.snapshot().screenEvaluated,true);assert.equal(same.ambient(),true);
 // Rendering a subsequently visible genuine plan stops new local trips as usual.
 same.rendered(1);assert.equal(same.ambient(),false);
 const previouslyShown=await second(f.b,1);assert.equal(previouslyShown.snapshot().screenEvaluated,false);assert.equal(previouslyShown.ambient(),false);
 const expired=await second(f.b,0,15001);assert.equal(expired.snapshot().screenEvaluated,false);
 const rate=await f.get(f.refresh,{...f.actor,clock:{...f.actor.clock,rate:50}});
 assert.equal(rate.available,true);assert.equal(rate.rate,50);
 assert.equal((await second(rate)).snapshot().screenEvaluated,false);
 f.f.materialize();const changed=await f.get(f.refresh);
 assert.equal(changed.available,true);assert.notDeepEqual(changed.plans,f.a.plans);
 const altered=await second(changed);assert.equal(altered.snapshot().screenEvaluated,false);
 // The rest are negative packet-shape fixtures, not actual source changes.
 const reversed={...f.b,plans:f.b.plans.slice().reverse()};
 assert.equal((await second(reversed)).snapshot().screenEvaluated,false);
 const wrongViewport={...f.b,viewport:[f.b.viewport[0]+2,f.b.viewport[1]]};
 assert.equal((await second(wrongViewport)).snapshot().screenEvaluated,false);
 const wrongTime={...f.b,scope:{...f.b.scope,worldMs:f.a.scope.worldMs-1}};
 assert.equal((await second(wrongTime)).snapshot().screenEvaluated,false);
 const denied=await second({ok:false,reason:'viewer-changed'});assert.equal(denied.snapshot().screenEvaluated,false);
 assert.equal(denied.snapshot().plans,0);
});
