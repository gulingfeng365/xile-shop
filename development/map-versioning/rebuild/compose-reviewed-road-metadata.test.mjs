import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeReviewedDisjointRoadRestorations as compose} from './compose-reviewed-disjoint-road-restorations.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
// A source child may carry correct individual district bytes but stale aggregate
// fields. Reject that declared metadata instead of silently correcting it.
export function verifyRoadInventoryMetadataGuard({parentManifestBytes,baseInventoryBytes,childInventoryBytes,childProofBytes,readOriginal,readBaseCandidate,readCandidate,readNativeReview}){
 const o={inventoryBytes:childInventoryBytes,expectedInventorySHA:'0e4af5300320514928a7f557008cf96559c7d5f226b275ad8ec43cb384a4a47a',proofBytes:childProofBytes,expectedProofSHA:'fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e'};
 const opts={parentManifestBytes,baseInventoryBytes,expectedBaseInventorySHA:'54cb5802f155c153151319e8463d934fa4e830ccba919defbd8ed166762d9d4e',overlays:[o],readOriginal,readBaseCandidate,readCandidate,readNativeReview};const safe=compose(opts),actual=JSON.parse(childInventoryBytes);assert.deepEqual(safe.rows,actual.rows);assert.deepEqual(safe.counts,actual.counts);assert.equal(safe.verifiedCurrentBytes,actual.verifiedCurrentBytes);
 const wrongMetadata=JSON.parse(childInventoryBytes);wrongMetadata.modifiedDistricts.push('YD-CG-03-D01');wrongMetadata.counts.actualOverlayDistricts++;wrongMetadata.counts.unchangedPriorRows--;const a=Buffer.from(JSON.stringify(wrongMetadata)+'\n');assert.throws(()=>compose({...opts,overlays:[{...o,inventoryBytes:a,expectedInventorySHA:sha(a)}]}),/child cumulative overlay district history mismatch/);
 const wrongBytes=JSON.parse(childInventoryBytes);wrongBytes.verifiedCurrentBytes++;const b=Buffer.from(JSON.stringify(wrongBytes)+'\n');assert.throws(()=>compose({...opts,overlays:[{...o,inventoryBytes:b,expectedInventorySHA:sha(b)}]}),/child declared current bytes differ/);
 return {baseSHA:sha(baseInventoryBytes),childSHA:sha(childInventoryBytes),actual296RowsExact:true,actualCurrentBytes:safe.verifiedCurrentBytes,actualOriginalBytes:safe.verifiedOriginalBytes,metadataAndByteTotalNegativeChecks:2,sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false};
}
