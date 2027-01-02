// Exact source-only supplement; no game runtime, signing or formal writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash} from './artifact.mjs';
import {reviewSupplementReblockRoutes,reviewSupplementDistrict} from './joint-reblock-route-receipts.mjs';
export function verifySupplementRouteNegatives({parentRoot,supplementRoot}){
 const id='YD-BC-01-D01',q={parentManifestBytes:readFileSync(join(parentRoot,'manifest.json')),previousBytes:readFileSync(join(parentRoot,'districts',id+'.json')),candidateBytes:readFileSync(join(supplementRoot,'changed-districts',id+'.json')),impact:JSON.parse(readFileSync(join(supplementRoot,'new-reviews',id+'.json'))).review};
 let a=structuredClone(q.impact);a.changed.find(x=>x.newSerialRanges.length===2).newSerialRanges[0][0]++;
 assert.throws(()=>reviewSupplementDistrict({...q,impact:a}),/actual split-source owner impact differs/);
 a=structuredClone(q.impact);a.changed.find(x=>x.afterBlockDigests.length===2).afterBlockDigests[0]='0'.repeat(64);
 assert.throws(()=>reviewSupplementDistrict({...q,impact:a}),/unbound allocation split digest/);
 return {negativeActualSourceCases:2,rejected:true};
}
export function verifyExactSupplementRoutes(input){
 let first=null;const r=reviewSupplementReblockRoutes({...input,onDistrict:x=>{if(!first&&x.splitPartReceipts.length)first={district:x.district,p:x.splitPartReceipts[0]}}});
 assert.deepEqual(r.counts,{changedDistricts:27,inheritedDistricts:269,splitBlocks:30,splitParts:60,routeReceipts:15206,narrowVerified:13741,unverified:1465,changedParking:9664,crossReferences:0,sourceContacts:38,busBounds:0});
 assert.ok(r.districts.every(x=>x.railGallery?.ok));assert.equal(r.inherited.every(x=>x.routeRecomputed===false),true);
 assert.equal(first.district,'YD-BC-01-D01');assert.deepEqual(first.p.originalSerial,[5623,5631]);
 assert.deepEqual(first.p.parts.map(x=>x.serialRange),[[5623,5629],[5629,5631]]);
 assert.deepEqual(first.p.parts.map(x=>[x.actualCandidateBlockIndex,x.originalLotIds.length,x.verifiedCandidateRing,x.unverifiedCandidateRing]),[[707,6,8,0],[708,2,14,0]]);
 assert.equal(hash(r),'e5e9b389b0fc0a0f417032dd4ac0f904f27b97b221354f0741d29a9729bc317d');
 assert.ok(r.sourceOnly&&!r.mayActivate&&!r.signedMap&&!r.completeNationwideRouteProof);
 return {counts:r.counts,firstSplit:first,digest:hash(r),...verifySupplementRouteNegatives(input)};
}
if(import.meta.main){
 const [parentRoot,priorDraftRoot,supplementRoot]=process.argv.slice(2);
 assert.ok(parentRoot&&priorDraftRoot&&supplementRoot,'exact unsigned source inputs required');
 console.log(JSON.stringify(verifyExactSupplementRoutes({parentRoot,priorDraftRoot,supplementRoot})));
}
