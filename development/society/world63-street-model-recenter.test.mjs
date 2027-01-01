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
import {footGait} from '../../site/city2d-journey-guide.js';
import {createStreetPopulation} from '../../site/city2d-rebuild-population.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function along(points,u){
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],l=Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(l>=u)return [a[0]+(b[0]-a[0])*u/l,a[1]+(b[1]-a[1])*u/l];
  u-=l;
 }
 return points.at(-1);
}
function measuredWalk(f){
 const ground=streetGround(f.dm),[x,y]=f.lot.sidewalk;
 const end=f.dm.around([x-1400,y-1400,2800,2800]).flatMap(b=>b.lots)
  .find(l=>l.name==='喜乐城独立住宅 47949号');
 assert.ok(end,'measured neighbouring door');
 const route=ground.walk(f.lot.sidewalk,end.sidewalk,{limit:512});
 assert.ok(route?.points.length>=2);assert.deepEqual(route.points[0],f.lot.sidewalk);
 assert.ok(route.points.slice(1).every((v,i)=>ground.clear(route.points[i],v)));
 return {ground,points:route.points};
}
async function timeline({delay,rate=50,run=true,moving=true,endMs=5900,deny=false,fail=false,mode='live-v1',hiddenAt=Infinity}){
 const f=fixture(),{ground,points}=measuredWalk(f),speed=footGait({wantsRun:run,moving,outside:true,formal:true}).pace;
 const poseAt=t=>along(points,moving?speed*Math.max(0,t)/1000:0);
 let stamp=0,activeScope=scopeId,visible=0,gap=0,starts=[],inflight=[],accepted=null,abort=0;
 const ownerAt=t=>({...f.actor,scope:activeScope,clock:{...f.actor.clock,rate,worldMs:qms+Math.floor(t*rate)},
  record:{...f.actor.record,scope:activeScope,ground:{pose:{pin:f.pin,scene:'street',district,point:poseAt(Math.max(0,t-500))}}}});
 const session={get scope(){return activeScope},pin:f.pin,map:{view:()=>({pin:f.pin,districtAt:()=>district})},scene:()=> 'street',
  world:{ground:()=>ground},
  population(mode,signal){
   const now=stamp;starts.push(now);
   return new Promise(resolve=>inflight.push({now,mode,signal,resolve,due:now+delay}));
  }};
 const pop=createStreetPopulation(session,{now:()=>stamp});
 if(mode!=='live-v1')pop.setMode(mode);
 const id='anon-model-403aecd5917bfc7f23a25554893d8c645c0ac4f63cd4f0a975c1034f8e459029';
 const legalPoints=[];
 for(stamp=0;stamp<=endMs;stamp+=50){
  for(const job of inflight.filter(x=>x.due<=stamp)){
   if(job.signal.aborted){abort++;job.resolve({ok:false,reason:'projection-timeout'});continue}
   const q=(deny||fail)&&job.now>0?{ok:false,reason:deny?'viewer-changed':'projection-timeout'}:
    await f.call(ownerAt(job.now),ownerAt(stamp),{mode:job.mode});
   if(q.ok&&q.available){accepted=q;legalPoints.push(q.viewport)}
   job.resolve(q);
  }
  inflight=inflight.filter(x=>x.due>stamp);
  await settle();
  const p=poseAt(stamp),r=pop.sample({active:stamp<hiddenAt,x:p[0],y:p[1],worldMs:qms+Math.floor(stamp*rate)});
  if(stamp>=1500&&stamp<=endMs){
   if(r.some(v=>v.id===id)){
    visible++;assert.ok(accepted&&Math.hypot(p[0]-accepted.viewport[0],p[1]-accepted.viewport[1])<=420);
    assert.ok(r.every(v=>v.formalPresence===false&&v.interactable===false));
    assert.ok(r.every(v=>ground.clear([v.x,v.y],[v.x,v.y])));
   }else gap+=50;
  }
 }
 const end=poseAt(endMs);
 // Resolve and abort outstanding timers without making additional owner calls.
 pop.suspend();
 for(const j of inflight)j.resolve({ok:false,reason:'projection-timeout'});
 await settle();
 assert.ok(legalPoints.length>=1,'genuine original anonymous archive packets');
 return {delay,rate,run,moving,speed,starts,visible,gap,abort,delta:Math.hypot(end[0]-points[0][0],end[1]-points[0][1])};
}
test('genuine sealed route recentres before old viewport edge without increasing minimum owner read cadence',{skip:!FIXTURE,timeout:60000},async()=>{
 const rows=[];
 for(const d of [200,500,650,1000])rows.push(await timeline({delay:d}));
 console.log(JSON.stringify({sprint50x:rows,source:'genuine original seal+measured sidewalk; RTT injected in isolated fixture',formalWrites:0}));
 for(const row of rows){
  assert.deepEqual(row.starts,[0,4500]);
  assert.equal(row.abort,0);
  assert.ok(row.delta>420&&row.visible>0);
  assert.ok(row.gap<=Math.max(0,row.delay-500)+50,JSON.stringify(row));
 }
});
test('same measured route normal walk at 1x uses nominal eleven-second start cadence, still no old scope leakage',{skip:!FIXTURE,timeout:60000},async()=>{
 const r=await timeline({delay:650,rate:1,run:false,endMs:13500});
 console.log(JSON.stringify({walk1x:r,formalWrites:0}));
 assert.deepEqual(r.starts,[0,11000]);assert.ok(r.delta>420&&r.gap<=450,JSON.stringify(r));assert.equal(r.abort,0);
});
test('stationary viewer keeps completion interval and explicit denied response still clears model',{skip:!FIXTURE,timeout:60000},async()=>{
 const stopped=await timeline({delay:650,moving:false,run:false});
 assert.deepEqual(stopped.starts,[0,5150]);assert.equal(stopped.gap,0);
 const denied=await timeline({delay:500,deny:true});
 assert.deepEqual(denied.starts,[0,4500]);assert.ok(denied.gap>=900);assert.equal(denied.abort,0);
});

test('failure backoff survives crossing expired owner view; inactive and history never trigger early read',{skip:!FIXTURE,timeout:60000},async()=>{
 const fail=await timeline({delay:200,fail:true});
 assert.deepEqual(fail.starts,[0,4500]);assert.ok(fail.gap>=850);assert.equal(fail.abort,0);
 const historical=await timeline({delay:500,mode:'historical-v1',endMs:4900});
 assert.deepEqual(historical.starts,[0]);assert.equal(historical.gap,0);
 const hidden=await timeline({delay:500,hiddenAt:4500});
 assert.deepEqual(hidden.starts,[0]);assert.ok(hidden.gap>0);
});
