import test from 'node:test';import assert from 'node:assert/strict';
import {choiceDirectoryAuthority as A} from './xl-choice-01-public-directory.mjs';
import {createRemoteChoiceRegistry} from './xl-choice-01-registry-reader.mjs';
const pin={world:'YD',revision:'pinned-actual-source',manifestDigest:'a'.repeat(64),registryDigest:'b'.repeat(64)},districtId='YD-XL-XLC-YX',districtDigest='c'.repeat(64);
test('remote A owner only original GET paths, mismatched pin or authority fails closed',async()=>{
 const seen=[];let deny=false,wrong=false;
 const d=createRemoteChoiceRegistry({getCurrentPin:()=>pin,readAuthorized:async q=>{seen.push(q);return {status:deny?403:200,data:{districtId,registryDigest:wrong?'d'.repeat(64):pin.registryDigest,districtDigest,activationEligible:false,recordCount:1}}}},A);
 assert.deepEqual(await d.pin(),pin);
 assert((await d.readDistrictPin({...pin,districtId})).recordCount===1);
 await d.readDistrict({...pin,districtId,offset:0,limit:200,expectedDistrictDigest:districtDigest});
 assert.deepEqual(seen.map(x=>[x.method,x.path]),[['GET','/shadow-registry/district-pin'],['GET','/shadow-registry/district']]);
 deny=true;assert.equal(await d.readDistrictPin({...pin,districtId}),null);
 deny=false;wrong=true;assert.equal(await d.readDistrictPin({...pin,districtId}),null);
 assert.throws(()=>createRemoteChoiceRegistry({getCurrentPin:()=>pin,readAuthorized:async()=>null},Symbol()));
});
test('coalesce only opt-in stable service in-flight pins, never retain auth result; separate credential adapters isolated',async()=>{
 let calls=0,release,allow=true;let gate=new Promise(r=>release=r);
 const readAuthorized=async()=>{calls++;await gate;return {status:allow?200:403,data:{districtId,registryDigest:pin.registryDigest,districtDigest,activationEligible:false,recordCount:1}}};
 const d=createRemoteChoiceRegistry({getCurrentPin:()=>pin,readAuthorized,coalesceServicePins:true},A);
 const other=createRemoteChoiceRegistry({getCurrentPin:()=>pin,readAuthorized,coalesceServicePins:true},A);
 const p1=d.readDistrictPin({...pin,districtId}),p2=d.readDistrictPin({...pin,districtId}),p3=other.readDistrictPin({...pin,districtId});
 assert.equal(calls,2);release();assert((await p1));assert((await p2));assert((await p3));assert.equal(d.stats(A).coalescedPinReads,1);
 allow=false;assert.equal(await d.readDistrictPin({...pin,districtId}),null);assert.equal(calls,3);
 const noOpt=createRemoteChoiceRegistry({getCurrentPin:()=>pin,readAuthorized},A);
 await Promise.all([noOpt.readDistrictPin({...pin,districtId}),noOpt.readDistrictPin({...pin,districtId})]);assert.equal(calls,5);
});
test('bounded public service pin microbatch does not suppress later owner reauthorization',async()=>{
 let calls=0,allow=true;
 const deps={getCurrentPin:()=>pin,readAuthorized:async()=>{calls++;return {status:allow?200:403,data:{districtId,registryDigest:pin.registryDigest,districtDigest,activationEligible:false,recordCount:1}}}};
 assert.throws(()=>createRemoteChoiceRegistry({...deps,pinBatchMs:1},A));assert.throws(()=>createRemoteChoiceRegistry({...deps,pinBatchMs:6,coalesceServicePins:true},A));
 const d=createRemoteChoiceRegistry({...deps,coalesceServicePins:true,pinBatchMs:1},A);
 const out=await Promise.all(Array.from({length:30},()=>d.readDistrictPin({...pin,districtId})));assert(out.every(x=>x?.recordCount===1));assert.equal(calls,1);
 allow=false;assert.equal(await d.readDistrictPin({...pin,districtId}),null);assert.equal(calls,2);
});
