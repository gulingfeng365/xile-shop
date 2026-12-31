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
import {projectSealedShopThreshold} from '../../site/city2d-sealed-shop-threshold.js';
const qms=target+1000,scopeId='local-test';
function fixture(){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 assert.equal(sha(bytes),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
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
test('a genuine nearby sealed plan outside the phone camera must not stop the already existing door-to-door artwork schedule',{skip:!FIXTURE},async()=>{
 const f=fixture(),g=streetGround(f.dm),base=f.actor,pt=[7889016,8451248],door=f.dm.locate('xlb-yd-xl-xlc-main-0001-10v6'),w=390,h=760,scale=Math.min(2.15,Math.max(w/840,h/560,.93)),slow=1.5/50;
 assert.deepEqual(pt,door.sidewalk);assert.ok(g.clear(pt,pt));
 const blocks=f.dm.around([pt[0]-1800,pt[1]-1800,3600,3600]),cam=camera(0,...pt,w,h,scale,w/2-pt[0]*scale,h/2-pt[1]*scale,true);
 const visible=(q,c=cam,W=w,H=h,S=scale)=>anonymousStreetFigureInViewport(c.sx+((q.x-pt[0])*Math.cos(c.a)-(q.y-pt[1])*Math.sin(c.a))*S,c.sy+((q.x-pt[0])*Math.sin(c.a)+(q.y-pt[1])*Math.cos(c.a))*S*c.pitch,W,H,S);
 const actor={...base,clock:{...base.clock,rate:1.5},record:{...base.record,ground:{pose:{pin:f.pin,scene:'street',district,point:pt}}}};
 const packet=await f.call(actor),plans=packet.plans.map(p=>sampleAnonymousCurrentStreetPlan(p,packet,qms)).filter(Boolean);
 const ids=['anon-model-be5a7bb25e9b6713aa238d6aa00c04f8f87b5eb892751786ccd264ac9ae4b029','anon-model-a2ff30465a1186496ff1fc0ba3563a0bac268af408f655efb3fa8f9bb095e374'];assert.deepEqual(plans.map(q=>q.id),ids);
 assert.equal(plans.filter(q=>visible(q)).length,0,'verified nearby does not imply actually drawn');
 let stamp=0,calls=0,targetTime=qms,pending=null;
 const session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},world:{ground:()=>g},scene:()=> 'street',
  population:()=>{calls++;pending=f.call({...actor,clock:{...actor.clock,worldMs:targetTime}});return pending}};
 const pop=createStreetPopulation(session,{now:()=>stamp}),old=createRebuildWalkers({ground:g}),candidate=createRebuildWalkers({ground:g});
 const ctx={active:true,x:pt[0],y:pt[1],worldMs:qms};
 pop.sample(ctx);
 // Simulate the actual frame ordering: artwork is sampled before the
 // authorized projection, then the actual painted count is reported.
 const rows=(sampler,admission,clock)=>blocks.flatMap(b=>sampler.sample({rebuild:{blocks:[b],bounds:b.envelope}},clock.artMs,clock.hour,slow,admission));
 const start=npcSceneSample(qms),oldInitial=rows(old,'start',start),newInitial=rows(candidate,'start',start);
 assert.deepEqual(oldInitial,newInitial);
 await pending;await settle();const first=pop.sample(ctx);assert.deepEqual(first.map(q=>q.id),ids);assert.equal(pop.ambient(),false,'unpainted packet is not yet proven outside actual camera');pop.rendered(first.filter(q=>visible(q)).length);
 let oldVisible=0,newVisible=0,newStarts=[],newSeen=new Set(newInitial.map(p=>p.id)),firstCount=null;
 for(let t=100;t<=10000;t+=100){
  stamp=t;targetTime=qms+Math.round(t*1.5);const clock=npcSceneSample(targetTime);
  const a=rows(old,'drain',clock),b=rows(candidate,pop.ambient()?'start':'drain',clock);
  for(const p of b)if(!newSeen.has(p.id)){
   const origin=f.dm.locate(p.originDoor);assert.ok(origin&&p.modelOnly&&!p.formalPresence&&!p.actualDuty);
   assert.ok(p.progress<.03&&Math.hypot(p.x-origin.point[0],p.y-origin.point[1])<4,'only its original real door departure, not a new halfway model');
   newSeen.add(p.id);newStarts.push(p.id);
  }
  const x=a.filter(q=>visible(q)).length,y=b.filter(q=>visible(q)).length;
  oldVisible+=Number(x>0);newVisible+=Number(y>0);if(y&&!firstCount)firstCount={at:t,ids:b.filter(q=>visible(q)).map(p=>p.id)};
  const live=pop.sample({...ctx,worldMs:targetTime});assert.deepEqual(live.map(q=>q.id),ids);assert.equal(live.filter(q=>visible(q)).length,0);pop.rendered(0);
 }
 assert.equal(calls,1,'normal 11s request cadence unchanged');
 assert.ok(newStarts.includes('xl-walk-244447706-0-13929029'));
 assert.ok(newVisible>oldVisible,JSON.stringify({oldVisible,newVisible,firstCount,newStarts}));
 assert.match(streetPopulationText(pop.snapshot()),/画面.*非正式/);
 // A genuine same owner packet becomes visible when the user widens the
 // camera. Stop future artwork admission, not the already walking people.
 const W=2560,H=1440,S=2.15*.68,model=pop.sample({...ctx,worldMs:targetTime}).find(q=>q.id===ids[1]),yaw=-Math.atan2(model.y-pt[1],model.x-pt[0]),wide=camera(yaw,...pt,W,H,S,W/2-pt[0]*S,H/2-pt[1]*S);
 assert.equal(visible(model,wide,W,H,S),true);
 const beforeWide=rows(candidate,'start',npcSceneSample(targetTime));
 pop.rendered(pop.sample({...ctx,worldMs:targetTime}).filter(q=>visible(q,wide,W,H,S)).length);assert.equal(pop.ambient(),false);
 const atWide=rows(candidate,'drain',npcSceneSample(targetTime));assert.deepEqual(atWide,beforeWide,'camera change never clears known route');
 const advanced=rows(candidate,'drain',npcSceneSample(targetTime+1500));
 assert.ok(advanced.every(p=>atWide.some(q=>q.id===p.id&&q.destinationDoor===p.destinationDoor&&p.progress>=q.progress)));
 pop.rendered(0);assert.equal(pop.ambient(),true);
 pop.setMode('historical-v1');assert.equal(pop.ambient(),false);
 pop.setMode('off');assert.equal(pop.ambient(),false);
 console.log(JSON.stringify({genuineSealedPlans:ids,nearbyButUnpainted:2,oldVisibleFrames:oldVisible,newVisibleFrames:newVisible,firstCount,newStarts:newStarts.length,calls,formalWrites:0,formalPresence:false}));
});
