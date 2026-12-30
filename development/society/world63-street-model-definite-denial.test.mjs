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
import {createStreetPopulation} from '../../site/city2d-rebuild-population.js';
const settle=()=>new Promise(r=>setImmediate(r));
test('true authorized street sample cannot survive a definite HTTP owner refusal',{skip:!FIXTURE},async()=>{
 const f=fixture(),g=streetGround(f.dm),base=f.actor,point=f.lot.sidewalk;
 const street={...base,record:{...base.record,ground:{pose:{pin:f.pin,scene:'street',district,point}}}};
 const packet=await f.call(street);assert.ok(packet.plans.length);
 let stamp=0,status=null,calls=0;
 const session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},world:{ground:()=>g},scene:()=> 'street',
   population:async()=>{calls++;if(status!==null)throw Object.assign(Error('scene unavailable'),{status});return packet}};
 const pop=createStreetPopulation(session,{now:()=>stamp}),ctx={active:true,x:point[0],y:point[1],worldMs:qms};
 assert.equal(pop.snapshot().suspended,true);
 pop.sample(ctx);await settle();assert.ok(pop.sample(ctx).length);assert.equal(pop.snapshot().suspended,false);
 stamp=4501;status=503;pop.sample({...ctx,worldMs:qms+1000});await settle();
 assert.ok(pop.sample({...ctx,worldMs:qms+1000}).length,'real transient failure may retain within unchanged verified time');
 stamp=30000;status=null;pop.sample({...ctx,worldMs:qms+2000});await settle();assert.ok(pop.sample({...ctx,worldMs:qms+2000}).length);
 stamp=34501;status=403;pop.sample({...ctx,worldMs:qms+3000});await settle();
 assert.deepEqual(pop.sample({...ctx,worldMs:qms+3000}),[],'explicit denied owner read is not a transient transport failure');
 assert.equal(pop.snapshot().plans,0);assert.equal(pop.snapshot().status,'projection-unavailable');
 const before=calls;for(let i=0;i<120;i++)pop.sample({...ctx,worldMs:qms+3000+i});assert.equal(calls,before);
 pop.suspend();assert.equal(pop.snapshot().suspended,true);assert.equal(pop.snapshot().plans,0);
 pop.setMode('off');assert.equal(pop.ambient(),false);
});
