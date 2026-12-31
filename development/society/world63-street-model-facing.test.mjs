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

import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';
import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {figure} from '../../site/city2d-art.js';

// Capture actual eye ellipse commands in the real standing sprite painter.
// The context substitutes only the native canvas raster target. Its orbit
// value is the same value camera.apply supplies before the upright pass.
function eyeFacing(style,angle){
 const eyes=[],ctx=new Proxy({orbit:angle,flatOrbit:false,ellipse(x,y,rx,ry){
  if(y===-31&&rx===1.5&&ry===2)eyes.push(x)
 }},{get(obj,key){return key in obj?obj[key]:()=>{}}});
 figure(ctx,style.x??0,style.y??0,style.color??'#557755',style.step??0,false,style.dir??1,style);
 assert.equal(eyes.length,2,'two actual sprite eye drawing commands');
 return Math.sign((eyes[0]+eyes[1])/2);
}
const angles=[Math.PI/2,Math.PI,-Math.PI/2,0];
const delta=(a,b)=>[b.x-a.x,b.y-a.y];
const expected=([dx,dy],angle)=>{
 const n=Math.hypot(dx,dy),u=dx*Math.cos(angle)-dy*Math.sin(angle);
 return Math.abs(u)<=n*.075?0:Math.sign(u);
};
function sameSegment(a,b,c){
 if(!a||!b||!c||a.id!==b.id||a.id!==c.id)return null;
 const d=delta(a,b),e=delta(b,c),n=Math.hypot(...d),m=Math.hypot(...e);
 return n>1e-7&&m>1e-7&&(d[0]*e[0]+d[1]*e[1])/(n*m)>.99999?d:null;
}
function assertPaint(p,d){
 for(const angle of angles)assert.equal(eyeFacing(p,angle),expected(d,angle),JSON.stringify({angle,dir:p.dir,delta:d,source:p.activitySource??p.source}));
 assert.ok(Array.isArray(p.visualTravel));
 const v=p.visualTravel,n=Math.hypot(...v),m=Math.hypot(...d);
 assert.ok(n>0&&(v[0]*d[0]+v[1]*d[1])/(n*m)>.9999);
}
test('genuine sealed measured street path faces its screen travel through actual rotated sprite paint',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),{actor,lot,dm}=f,ground=streetGround(dm);
 const street={...actor,record:{...actor.record,ground:{pose:{pin:f.pin,scene:'street',district,point:lot.sidewalk}}}};
 const r=await f.call(street,street);assert.ok(r.available&&r.plans.length);
 const chosen=new Map();
 for(const p of r.plans)for(let t=qms+100;t<target+299900;t+=1000){
  const a=sampleAnonymousCurrentStreetPlan(p,r,t-100),b=sampleAnonymousCurrentStreetPlan(p,r,t),c=sampleAnonymousCurrentStreetPlan(p,r,t+100),d=sameSegment(a,b,c);
  if(!d||!ground.clear([b.x,b.y],[b.x,b.y]))continue;
  const key=Math.abs(d[0])>Math.abs(d[1])?'horizontal:'+Math.sign(d[0]):'vertical:'+Math.sign(d[1]);
  if(!chosen.has(key))chosen.set(key,{b,d});
 }
 assert.ok([...chosen.keys()].some(k=>k.startsWith('vertical')),'genuine vertical route segment');
 const sampleDigest=sha(Buffer.from(JSON.stringify([...chosen.values()].map(({b})=>[b.id,b.x,b.y,b.dir,b.step]))));
 console.log(JSON.stringify({seal:r.sealSequence,modelPlans:r.plans.length,actualSegmentDirections:[...chosen.keys()],rotations:angles.length,sampleDigest,formalWrites:0}));
 for(const {b,d} of chosen.values())assertPaint(b,d);
});
const hour=ms=>Math.floor((ms+576000)%1728000/72000);
test('local door-to-door visual model uses the same facing over measured pavements, both traversal directions',{skip:!FIXTURE,timeout:60000},()=>{
 const f=fixture(),ground=streetGround(f.dm),[x,y]=f.lot.sidewalk;
 const blocks=f.dm.around([x-1800,y-1800,3600,3600]),walker=createRebuildWalkers({ground});
 const found=new Map(),prior=new Map(),older=new Map();
 let n=0;
 for(let ms=0;ms<360000&&found.size<4;ms+=100){
  const people=blocks.flatMap(block=>walker.sample({rebuild:{blocks:[block],bounds:block.envelope}},ms,hour(ms)));
  assert.equal(new Set(people.map(p=>p.id)).size,people.length);
  for(const p of people){
   const b=prior.get(p.id),a=older.get(p.id),d=sameSegment(a,b,p);
   if(!d||!ground.clear([b.x,b.y],[b.x,b.y]))continue;
   const key=Math.abs(d[0])>Math.abs(d[1])?'horizontal:'+Math.sign(d[0]):'vertical:'+Math.sign(d[1]);
   if(!found.has(key)){
    found.set(key,{b,d});n++;
    assert.equal(b.modelOnly,true);assert.equal(b.formalPresence,false);
    assert.ok(b.originDoor&&b.destinationDoor&&b.originDoor!==b.destinationDoor);
   }
  }
  older.clear();for(const [id,p] of prior)older.set(id,p);
  prior.clear();for(const p of people)prior.set(p.id,p);
 }
 assert.ok(found.size>=3,JSON.stringify([...found.keys()]));
 const sampleDigest=sha(Buffer.from(JSON.stringify([...found.values()].map(({b})=>[b.id,b.x,b.y,b.dir,b.step]))));
 console.log(JSON.stringify({realMeasuredBlocks:blocks.length,localDirections:[...found.keys()],sampled:n,rotations:angles.length,sampleDigest,formalPresence:false}));
 for(const {b,d} of found.values())assertPaint(b,d);
});
test('registered or other actor styles cannot change old sprite facing through mere tangent fields',()=>{
 const base={x:0,y:0,dir:1,visualTravel:[-10,0],formalPresence:true};
 for(const style of [base,{...base,modelOnly:true,activitySource:'rebuild-ambient-model-v1'},
  {...base,formalPresence:false,interactable:true,source:'anonymous-sealed-model-visual-only'},
  {...base,formalPresence:false,source:'unrelated-model',interactable:false,solid:false},
  {...base,formalPresence:false,modelOnly:true,activitySource:'rebuild-ambient-model-v1',visualTravel:[NaN,1]}])
  assert.equal(eyeFacing(style,Math.PI/2),1);
});
