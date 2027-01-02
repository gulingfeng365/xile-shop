import assert from 'node:assert/strict';import{createHash}from'node:crypto';
import{replaceQLMapOwnerImpact}from'./institution-final-map-owner-impact-ql-delta.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
// All input bytes must come from exact original signed map, prior actual #2520/#2525,
// and actual #2530 source package. No private DB or game runtime.
export function verifyActualQLMapOwnerImpactDelta({expectedManifestBytes,expectedQLGzip,...inp}){
 const r=replaceQLMapOwnerImpact(inp),repeat=replaceQLMapOwnerImpact(inp);assert.deepEqual(r.summary,repeat.summary);assert.equal(sha(r.summaryBytes),'fcc0f4cf68e0f6a509b9203db9753cb5ad0dbad10c1ae0fd878acf9fcf3dd3d9');assert.deepEqual(r.summaryBytes,expectedManifestBytes);
 for(let i=0;i<12;i++){assert.deepEqual(r.shards[i].gzip,repeat.shards[i].gzip);if(r.shards[i].state==='YD-QL')assert.deepEqual(r.shards[i].gzip,expectedQLGzip);else assert.deepEqual(r.shards[i].gzip,inp.readPriorShard(r.shards[i].state));}
 const rejected=[];for(const k of ['previousInventoryBytes','nextInventoryBytes','restorationProofBytes','previousLedgerBytes','originalBytes','previousCandidateBytes','previousReviewBytes','newCandidateBytes','newReviewBytes']){const modified=Buffer.from(inp[k]);modified[0]^=1;assert.throws(()=>replaceQLMapOwnerImpact({...inp,[k]:modified}),/wrong exact raw|wrong exact/);rejected.push(k);}
 assert.throws(()=>replaceQLMapOwnerImpact({...inp,readPriorShard:s=>{const b=Buffer.from(inp.readPriorShard(s));if(s==='YD-QL')b[0]^=1;return b}}),/wrong exact prior gzip/);rejected.push('readPriorShard');
 assert.equal(r.summary.delta.otherDistrictsIdentical,295);assert.equal(r.summary.delta.otherStateShardsByteIdentical,11);assert.equal(r.summary.counts.publicChangeRecords,25226);assert.equal(r.summary.actualPrivateOwnerCount,null);assert.equal(r.summary.actualPrivatePlayerPositionCount,null);assert.equal(r.summary.mayActivate,false);
 return {sourceOnly:true,mayActivate:false,formalWriteAuthorized:false,manifestSHA:sha(r.summaryBytes),exactRepeat:true,otherStateShardsByteIdentical:11,negativeExactPinInputs:rejected,counts:r.summary.counts,delta:r.summary.delta};
}
