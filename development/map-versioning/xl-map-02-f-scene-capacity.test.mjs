import test from 'node:test';import assert from 'node:assert/strict';
import {createFSceneCapacityReader} from './xl-map-02-f-scene-capacity.mjs';
test('E context read requires explicit original owner providers and matching map pin',async()=>{
 assert.throws(()=>createFSceneCapacityReader({}),/owner/);
 // Synthetic protocol guard only: not a map record, no capacity value.
 const pin={revision:'0'.repeat(40),mapManifestDigest:'1'.repeat(64),baseProofDigest:'2'.repeat(64),specializedManifestDigest:'3'.repeat(64),residentialExportDigest:'4'.repeat(64)};
 let reads=0,active=pin;
 const reader=createFSceneCapacityReader({readCurrentPin:()=>active,readE:()=>{reads++;return new Response(null,{status:403});}});
 const aPin={sourceRevision:pin.revision,manifestDigest:pin.mapManifestDigest};
 assert.equal((await reader(null,{districtId:'fixture',aPin:{...aPin,manifestDigest:'5'.repeat(64)}})).reason,'E-source-map-pin-mismatch');assert.equal(reads,0);
 const denied=await reader(null,{districtId:'fixture',aPin});assert.equal(denied.reason,'E-district-read-denied');assert.equal(reads,1);assert.equal(denied.formalImpact,null);assert.ok(!denied.sections);
 active=null;assert.equal((await reader(null,{districtId:'fixture',aPin})).reason,'E-source-map-pin-mismatch');assert.equal(reads,1);
});
