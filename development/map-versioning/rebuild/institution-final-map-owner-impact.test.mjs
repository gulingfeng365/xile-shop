import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildFinalMapOwnerImpact} from './institution-final-map-owner-impact.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
// The references are actual immutable #2520 original signed + candidate bytes.
// This checks public source only, never loads a real game or private user data.
export function verifyActualFinalMapOwnerImpact({expectedManifestBytes,readExpectedGzip,...inputs}){
 const x=buildFinalMapOwnerImpact(inputs);assert.equal(sha(expectedManifestBytes),'e25f3e15f66c41964940456262247b1b38e907164d694dd0ba19c317fd7ae20a');assert.ok(x.summaryBytes.equals(expectedManifestBytes));assert.equal(x.shards.length,12);for(const s of x.shards)assert.ok(s.gzip.equals(readExpectedGzip(s.state)));
 assert.deepEqual(x.summary.counts,{originalBuildings:3659,originalDoors:3659,originalChangedParking:12186,newUnassignedParkingGeometry:5768,changedAllocationBlocks:564,splitAllocationBlocks:29,publicChangeRecords:25272,routeReferenceRecords:6280,streetReviewIds:13427,streetReviewIdsUnique:13427});
 assert.equal(x.summary.actualPrivateOwnerCount,null);assert.equal(x.summary.actualPrivatePlayerPositionCount,null);const append=b=>Buffer.concat([b,Buffer.from(' ')]);let negative=0;for(const tamper of [{finalInventoryBytes:append(inputs.finalInventoryBytes)},{signedManifestBytes:append(inputs.signedManifestBytes)},{readOriginal:id=>append(inputs.readOriginal(id))},{readFinalCandidate:id=>append(inputs.readFinalCandidate(id))},{readNativeReview:id=>append(inputs.readNativeReview(id))}]){assert.throws(()=>buildFinalMapOwnerImpact({...inputs,...tamper}));negative++;}
 return {manifestSHA:sha(x.summaryBytes),originalSignedDistricts:296,actualNativeReviewBytes:x.summary.actualNativeReviewBytes,actualOriginalBytes:x.summary.actualOriginalBytes,actualCandidateBytes:x.summary.actualCandidateBytes,exactStateGzipReadback:12,counts:x.summary.counts,rawPinTamperNegativeChecks:negative,sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false};
}
