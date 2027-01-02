// Source-only contract regression using exact retained #2496 → #2500 artifacts.
// Call with real archive readers, not generated fake districts or a game runtime.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeReviewedDisjointRoadRestorations as compose,verifyRestorationLineage} from './compose-reviewed-disjoint-road-restorations.mjs';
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

export function verifyRealPriorLineage({historicalBaseInventoryBytes,historicalProofBytes,producedInventoryBytes}){
 const legacyBaseSHA='0e4af5300320514928a7f557008cf96559c7d5f226b275ad8ec43cb384a4a47a',proofSHA='fc7e106ec83d0ceb2da8caee854979a5d6df4cf03785f596031000da20951a9e';
 const exact=[{bytes:historicalProofBytes,expectedSHA:proofSHA}],args={baseInventoryBytes:historicalBaseInventoryBytes,expectedBaseInventorySHA:legacyBaseSHA,priorAcceptedProofs:exact};
 const first=verifyRestorationLineage(args);assert.equal(first.previousBlocks.size,7);assert.equal(first.previousRoads.size,21);
 const futureArgs={baseInventoryBytes:producedInventoryBytes,expectedBaseInventorySHA:sha(producedInventoryBytes),priorAcceptedProofs:exact};const future=verifyRestorationLineage(futureArgs);assert.deepEqual(future.lineage,first.lineage);
 let negatives=0;const reject=o=>{assert.throws(()=>verifyRestorationLineage(o));negatives++};reject({...args,priorAcceptedProofs:[]});
 const forged=JSON.parse(historicalProofBytes);forged.rows[0].roads[0].id='street/junction-1/junction-2';const fb=Buffer.from(JSON.stringify(forged)+'\n');reject({...args,priorAcceptedProofs:[{bytes:fb,expectedSHA:sha(fb)}]});
 const altered=JSON.parse(producedInventoryBytes);altered.cumulativeRoadProofLineage[0].districts[0].candidateDigest='f'.repeat(64);const ab=Buffer.from(JSON.stringify(altered)+'\n');reject({...futureArgs,baseInventoryBytes:ab,expectedBaseInventorySHA:sha(ab)});
 const mismatched=JSON.parse(producedInventoryBytes);const row=mismatched.rows.find(q=>q.district===mismatched.cumulativeRoadProofLineage[0].districts[0].district);row.unsignedCandidateDigest='0'.repeat(64);const mb=Buffer.from(JSON.stringify(mismatched)+'\n');reject({...futureArgs,baseInventoryBytes:mb,expectedBaseInventorySHA:sha(mb)});
 const rights=JSON.parse(producedInventoryBytes);rights.rows[0].actualLandRights=true;const rb=Buffer.from(JSON.stringify(rights)+'\n');reject({...futureArgs,baseInventoryBytes:rb,expectedBaseInventorySHA:sha(rb)});
 return {legacyBaseSHA,proofSHA,producedInventorySHA:sha(producedInventoryBytes),originalBlocks:7,originalRoads:21,priorAndProducedLineageExact:true,negativeChecks:negatives,sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false};
}
