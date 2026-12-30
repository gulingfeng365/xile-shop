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
test('same real authenticated public retail floor may read only its own anonymous model stay; no other shop or formal resident leaked',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),r=await f.call();assert.equal(r.ok,true);assert.equal(r.surface,'retail-floor');assert.equal(r.venue,f.lot.id);assert.deepEqual(r.viewport,f.lot.point);
 const stays=r.retailStays;assert.ok(stays.length>0,JSON.stringify({reason:r.reason,checked:r.checked,plans:r.plans.length,lanes:r.lanesRead}));
 assert.ok(stays.every(p=>p.venue===f.lot.id&&p.formalPresence===false&&p.confirmedVisit===false&&p.formalPurchase===false&&!('ordinal'in p)&&!('cid'in p)));
 assert.ok(r.plans.every(p=>p.destination.venue===f.lot.id));
 const a=stays[0],view={active:true,mode:'live-v1',scene:'floor',viewerScope:scopeId,district,city:0,venue:f.lot.id,pin:f.pin,level:1,worldMs:qms,sealSequence:r.sealSequence,sealAsOfWorldMs:r.sealAsOfWorldMs,...r.scope};
 const p=projectSealedShopThreshold({packet:r,plan:a,lot:f.lot,floor:f.floor,view});assert.ok(p);assert.equal(p.id,a.modelId);assert.equal(p.formalPresence,false);
 f.materialize();const omit=await f.call();assert.equal(omit.retailStays.length,0);assert.equal(omit.plans.length,0);
});
test('indoor admission is owner-rechecked, only a true public retail ground floor; historical, foreign scope, wrong floor and elapsed expiry rejected',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),a=f.actor,p=a.record.ground.pose,replace=(patch)=>({...a,record:{...a.record,ground:{pose:{...p,...patch}}}});
 assert.equal((await f.call(a,a,{mode:'historical-v1'})).ok,false);
 assert.equal((await f.call(a,a,{mode:'model-forecast-v1'})).ok,false);
 assert.equal((await f.call(a,a,{mode:'live-v1',door:f.lot.id})).ok,false);
 assert.equal((await f.call(replace({level:2}))).ok,false);
 assert.equal((await f.call(replace({point:[-100,-100]}))).ok,false);
 assert.equal((await f.call({...a,scope:'different'})).ok,false);
 assert.equal((await f.call(a,replace({scene:'street',point:f.lot.point}))).reason,'viewer-changed');
 const late={...a,clock:{...a.clock,worldMs:target+300001}};const r=await f.call(a,late);
 assert.equal(r.available,false);assert.equal(r.reason,'sealed-model-stale');assert.deepEqual(r.plans,[]);assert.deepEqual(r.retailStays,[]);
});

import {createRetailModelVisitors} from '../../site/city2d-retail-model-visitors.js';
const settle=()=>new Promise(done=>setImmediate(done));
test('retail canvas sampler renders the genuine model at same authorized foyer, then hides on mode/room/expiry; no poll in a frame loop',{skip:!FIXTURE},async()=>{
 const f=fixture(),packet=await f.call(),pose={...f.floor,x:f.floor.plan.entry[0],y:f.floor.plan.entry[1]},session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},lot:()=>f.lot,floor:()=>({pose:()=>pose}),scene:()=>room,population:async()=>{calls++;return packet}};
 let calls=0,stamp=0,room='floor',mode='live-v1';
 const models=createRetailModelVisitors(session,{enabled:true,mode:()=>mode,now:()=>stamp});
 const ctx={active:true,worldMs:qms,lot:f.lot,pose};
 assert.equal(models.sample(ctx).length,0);await settle();
 const seen=models.sample(ctx),ids=["anon-model-d005788167d202c3f267895e4ccd6c33a67d2abd9c1590a7ddde4068e51a05c2","anon-model-b6e20f9d33c4faced47a9097498cd87a10f24786171f3f743aa74cdda63fd792"];assert.deepEqual(seen.map(q=>q.id),ids);assert.ok(seen.every(q=>q.formalPresence===false));
 for(let n=1;n<=500;n++){stamp=n/100;assert.deepEqual(models.sample({...ctx,worldMs:qms+n}).map(q=>q.id),ids)}assert.equal(calls,1);
 mode='historical-v1';assert.equal(models.sample(ctx).length,0);
 mode='live-v1';models.sample(ctx);await settle();assert.deepEqual(models.sample(ctx).map(q=>q.id),ids);
 room='street';assert.equal(models.sample(ctx).length,0);
 room='floor';models.sample(ctx);await settle();assert.equal(models.sample({...ctx,worldMs:target+300001}).length,0);
 assert.equal(models.sample({...ctx,active:false}).length,0);
});


test('bounded same-door read comparison and no render on missing clock, wrong scope, wrong shop, or inactive view',{skip:!FIXTURE},async()=>{
 const f=fixture(),b=fixture(),p=b.actor.record.ground.pose,streetActor={...b.actor,record:{...b.actor.record,ground:{pose:{...p,scene:'street',point:b.lot.point}}}};
 const objects=fixtures().objects,measure=(rec,q)=>({gets:rec.archive.reads.length,bytes:rec.archive.reads.reduce((n,k)=>n+(objects.get(k)?.length??0),0),packetBytes:Buffer.byteLength(JSON.stringify(q)),identityChecks:rec.checks.length,paths:q.plans.length,stays:q.retailStays?.length??0});
 const street=await b.call(streetActor),retail=await f.call();
 assert.ok(street.ok&&retail.ok&&retail.retailStays.length);
 const cold={street:measure(b,street),retail:measure(f,retail)};
 const before=measure(f,retail);await f.call();const after=measure(f,retail);
 console.log(JSON.stringify({isolatedSamePublicDoor:cold,retailWarm:{gets:after.gets-before.gets,bytes:after.bytes-before.bytes,identityChecks:after.identityChecks-before.identityChecks},formalWrites:0}));
 assert.ok(cold.retail.gets<=cold.street.gets+2);assert.equal(cold.retail.identityChecks,1);assert.ok(after.gets-before.gets<=3);
 let reply=retail,calls=0,mode='live-v1',stamp=0,room='floor';
 const pose={...f.floor,x:f.floor.plan.entry[0],y:f.floor.plan.entry[1]},session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},lot:()=>f.lot,floor:()=>({pose:()=>pose}),scene:()=>room,population:async()=>{calls++;return reply}};
 const view=createRetailModelVisitors(session,{enabled:true,mode:()=>mode,now:()=>stamp}),ctx={active:true,worldMs:qms,lot:f.lot,pose};
 assert.deepEqual(view.sample({...ctx,worldMs:undefined}),[]);assert.deepEqual(view.sample({...ctx,active:false}),[]);assert.equal(calls,0);
 for(const corrupt of [{...retail,viewerScope:'wrong'},{...retail,venue:'wrong-shop'},{...retail,surface:'street'},
   {...retail,scope:{...retail.scope,epochAt:0}},{...retail,worldMs:target+300001}]){
  reply=corrupt;view.clear();view.sample(ctx);await settle();assert.deepEqual(view.sample(ctx),[]);
 }
 reply={...retail,retailStays:[retail.retailStays[0],retail.retailStays[0]]};view.clear();view.sample(ctx);await settle();assert.equal(view.sample(ctx).length,1,'same authenticated anonymous model must never render twice');
 // The first-person branch invokes clear() instead of sample(), and an
 // inactive floor frame cannot issue another read or render a model.
 view.clear();const n=calls;for(let i=0;i<100;i++)assert.deepEqual(view.sample({...ctx,active:false}),[]);assert.equal(calls,n);
 mode='off';assert.deepEqual(view.sample(ctx),[]);assert.equal(calls,n);
});
