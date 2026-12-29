import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {region,simulate,width,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {formalPopSceneAuthority,createAnonymousCurrentStreetGeometry,formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority as A,readAnonymousStreetOrdinalCandidates,filterMaterializedAnonymousStreet} from './world63-current-anonymous-street-reader.mjs';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:1});
function fixtures(dir=FIXTURE){
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),byName={},objects=new Map();for(const [k,v] of Object.entries(meta)){const data=readFileSync(join(dir,k+'.bin'));assert.equal(data.length,v.len);assert.equal(sha(data),v.sha);byName[k]={...v,data};objects.set(v.key,data)}
 return {meta,byName,objects}
}
const map=()=>expand(region(simulate(0)),0,()=>{});
function geometryAt(w,s,i=9403,j=11569,shift=0,samplingPolicy='public-only-v1'){
 const position=[i*width+420+shift,originY(j)+220],observer={room:'street',city:0,position},tiles=[];
 for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){const t=w.at((i+u)*width+420,originY(j+v)+220);if(t&&!tiles.some(x=>x.key===t.key))tiles.push(t)}
 return {observer,geometry:createAnonymousCurrentStreetGeometry({map:w,observer,visibleTiles:tiles,scope:s,samplingPolicy},formalPopSceneAuthority)}
}
function storage(f,mutate){
 const reads=[];return {reads,archive:{async get(key){reads.push(key);const b=mutate?.(key)??f.objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
}

test('separate, bounded deterministic forecast between seals; default live and later seal remain independent',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixtures(),db=storage(f),opts={archive:db.archive,input:db.archive,enabled:()=>true},w=map();
 const on=createCurrentAnonymousStreetReader({...opts,enableModelForecast:true}),off=createCurrentAnonymousStreetReader(opts);
 const query=(reader,mode,t,dx=0)=>{const s=scope(t);return reader.read({scope:s,mode,...geometryAt(w,s,9403,11569,dx)},A)};
 for(const ms of [1000,300000,3600001])assert.equal((await query(on,'model-forecast-v1',target+ms)).reason,'outside-model-forecast-horizon');
 assert.equal((await query(off,'model-forecast-v1',target+600000)).reason,'not-authorized');assert.ok(!db.reads.some(k=>k.endsWith('.phase')));
 assert.equal((await query(on,'live-v1',target+600000)).reason,'sealed-model-stale');
 const observed=await query(on,'live-v1',target+1000),observedIds=new Set(observed.plans.map(x=>x.modelId));assert.ok(observed.plans.length);
 let frames=0,newIds=new Set(),example;for(const m of [6,10,20,30,40,50,60]){
   const s=await query(on,'model-forecast-v1',target+m*60000);assert.equal(s.available,true,JSON.stringify(s));assert.equal(s.source,'anonymous-model-forecast-scene-v1');
   assert.equal(s.confirmedAtSample,false);assert.equal(s.formalWrites,0);assert.ok(s.forecastChecks<=256&&s.lanesRead<=3&&s.routeAttempts<=8&&s.plans.length<=8);
   for(const p of s.plans){assert.equal(p.source,'anonymous-deterministic-street-forecast-v1');assert.equal(p.mode,'model-forecast-v1');assert.equal(p.sealAsOfWorldMs,target);assert.equal(p.formalPresence,false);assert.equal(p.confirmedAtSample,false);assert.ok(p.forecastUntilWorldMs<=target+3600000);assert.equal(sampleAnonymousCurrentStreetPlan(p,s,p.predictedAtWorldMs),null);assert.ok(!('ordinal'in p)&&!('cid'in p));
    if(!observedIds.has(p.modelId))newIds.add(p.modelId);if(!example)example=[s,p,m];frames++}
 }
 assert.ok(frames>0);assert.ok(newIds.size>0);const [s,p,m]=example;const repeated=await query(on,'model-forecast-v1',target+m*60000,2);
 assert.deepEqual(repeated.plans.find(q=>q.modelId===p.modelId),p);const privateIds=readAnonymousStreetOrdinalCandidates(s,A);assert.ok(privateIds.length);assert.ok(!filterMaterializedAnonymousStreet(s,privateIds,A).plans.length);
 console.log('original archive single neighborhood: 7 samples,',frames,'forecast paths,',newIds.size,'IDs not in the initial street sample; these are forecasts, not observed arrivals');
 if(process.env.XILE_ANON_STREET_FIXTURE_SEQ2){const f2=fixtures(process.env.XILE_ANON_STREET_FIXTURE_SEQ2),b2=storage(f2),r2=createCurrentAnonymousStreetReader({archive:b2.archive,input:b2.archive,enabled:()=>true,enableModelForecast:true}),t2=JSON.parse(f2.byName.head.data).target;
   const fresh=await query(r2,'live-v1',t2+1000);assert.ok(fresh.available);assert.equal(fresh.sealSequence,2);assert.equal((await query(r2,'model-forecast-v1',t2+1000)).reason,'outside-model-forecast-horizon');
 }
});
