// Source-only contract regression using exact retained #2496 → #2500 artifacts.
// Call with real archive readers, not generated fake districts or a game runtime.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeReviewedDisjointRoadRestorations as compose} from './compose-reviewed-disjoint-road-restorations.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function verifyReviewedRealRoadComposition({parentManifestBytes,baseInventoryBytes,childInventoryBytes,childProofBytes,readOriginal,readBaseCandidate,readCandidate,readNativeReview}){
 const overlay={inventoryBytes:childInventoryBytes,expectedInventorySHA:'0e4af5300320514928a7f557008cf96559c7d5f226b275ad8ec43cb384a4a47a',proofBytes:childProofBytes,expectedProofSHA:'fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e'};
 const options={parentManifestBytes,baseInventoryBytes,expectedBaseInventorySHA:'54cb5802f155c153151319e8463d934fa4e830ccba919defbd8ed166762d9d4e',overlays:[overlay],readOriginal,readBaseCandidate,readCandidate,readNativeReview};
 const result=compose(options),expected=JSON.parse(childInventoryBytes);assert.deepEqual(result.rows,expected.rows);assert.deepEqual(result.counts,expected.counts);assert.equal(result.verifiedOriginalBytes,expected.verifiedOriginalBytes);assert.equal(result.verifiedCurrentBytes,expected.verifiedCurrentBytes);assert.deepEqual(result.currentBatch,{actualDistricts:2,originalBlocks:7,originalLots:35,originalRoads:21});
 const append=b=>Buffer.concat([b,Buffer.from(' ')]);let negatives=0;const rejects=o=>{assert.throws(()=>compose(o));negatives++};
 rejects({...options,baseInventoryBytes:append(baseInventoryBytes)});rejects({...options,overlays:[overlay,overlay]});rejects({...options,readCandidate:(o,id)=>append(readCandidate(o,id))});rejects({...options,readNativeReview:(o,id)=>append(readNativeReview(o,id))});rejects({...options,overlays:[{...overlay,proofBytes:append(childProofBytes)}]});
 const altered=JSON.parse(childInventoryBytes);altered.rows.find(q=>q.district==='YD-BC-01-D01').source='unreviewed change';const ab=Buffer.from(JSON.stringify(altered)+'\n');rejects({...options,overlays:[{...overlay,inventoryBytes:ab,expectedInventorySHA:sha(ab)}]});
 const stale=JSON.parse(childProofBytes);stale.rows[0].previousCandidateDigest='f'.repeat(64);const sb=Buffer.from(JSON.stringify(stale)+'\n');rejects({...options,overlays:[{...overlay,proofBytes:sb,expectedProofSHA:sha(sb)}]});
 return {baseInventorySHA:sha(baseInventoryBytes),expectedChildInventorySHA:sha(childInventoryBytes),proofSHA:sha(childProofBytes),all296RowsAndCountsExactlyMatch:true,actualOriginalBytes:result.verifiedOriginalBytes,actualFinalBytes:result.verifiedCurrentBytes,currentBatch:result.currentBatch,currentCounts:result.counts,negativeChecks:negatives,sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false};
}
