const {Miniflare}=await import(process.env.XILE_MINIFLARE_MODULE||'miniflare');
import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const prefix='current-phase-v3/14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd/wide-v1/seals/';
const data=JSON.parse(fs.readFileSync(process.env.XILE_STABLE_SEAL_OBJECTS,'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');for(const [k,v] of Object.entries(data))if(k!=='national-head.json')assert.equal(sha(v),k.split('/').at(-1).slice(0,-5));
const mf=new Miniflare({modules:true,scriptPath:new URL('workerd-fixture.mjs',import.meta.url).pathname,compatibilityDate:'2025-12-01',r2Buckets:['ARCHIVE']});
try{
 const bucket=await mf.getR2Bucket('ARCHIVE');for(const [k,v] of Object.entries(data))await bucket.put(prefix+k,v);
 const call=async path=>(await mf.dispatchFetch('http://localhost/'+path,{headers:{'x-fixture-auth':'isolated-local'}})).json();
 const bad=await mf.dispatchFetch('http://localhost/normal');assert.equal(bad.status,403);await bad.text();
 const legacy=await call('legacy');assert.equal(legacy.result.currentActivityReadout,undefined);assert.ok(legacy.elapsed>=650&&legacy.elapsed<1400);
 const normal=await call('normal');assert.equal(normal.result.currentActivityReadout.model.available,true);assert.equal(normal.result.currentActivityReadout.model.national.population,25000000);assert.equal(normal.result.currentActivityReadout.model.districtActivity.population,415574);assert.equal(normal.result.currentActivityReadout.registeredOnline,null);assert.equal(normal.result.currentActivityReadout.verifiedNearbyPositions,null);assert.equal(normal.times.length,4);
 const cross=await call('cross-district');assert.equal(cross.result.currentActivityReadout.model.available,false);assert.equal(cross.result.currentActivityReadout.model.reason,'current-activity-read-timed-out');assert.equal(cross.result.currentActivityReadout.district,'YD-BC-01-D02');
 const early=await call('early-final');assert.equal(early.result.currentActivityReadout.model.available,false);assert.equal(early.times.length,0);
 const next=await call('same-epoch-advance');assert.equal(next.result.currentActivityReadout.model.available,true);assert.equal(next.result.currentActivityReadout.model.lagWorldMs,19187060);assert.equal(next.result.currentActivityReadout.registeredOnline,null);
 const wrong=await call('wrong-authority');assert.deepEqual(wrong.result,{prepared:false});assert.equal(wrong.times.length,0);
 const inventory=await bucket.list();assert.equal(inventory.objects.length,3);for(const [k,v] of Object.entries(data)){const obj=await bucket.get(prefix+k);assert.equal(await obj.text(),v)}
 console.log(JSON.stringify({legacyMs:legacy.elapsed,legacyGetsAtReturn:legacy.times.length,normalMs:normal.elapsed,normalFourR2GetsMs:normal.times,crossDistrictDenied:true,wrongAuthorityDenied:true,earlyUnknown:true,sameEpochLag:next.result.currentActivityReadout.model.lagWorldMs,privateCountersUnknown:true,fixtureObjectCountUnchanged:3,actualDataDigestsVerified:true},null,2));
}finally{await mf.dispose()}
