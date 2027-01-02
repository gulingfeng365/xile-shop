import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{summarizeExactFinalGeometryDelta}from'./institution-final-map-geometry-summary-delta.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),buf=x=>Buffer.from(JSON.stringify(x)+'\n');
export function verifyNativeFinalGeometryDelta({expectedRaw,...inputs}){
 const result=summarizeExactFinalGeometryDelta(inputs),raw=buf(result),expectedSHA='048913948ec4ae858fcc2a9d5a7d670f80fc4c1b6299566214790bd0beb2e6f3';
 assert.equal(sha(raw),expectedSHA);assert.deepEqual(raw,expectedRaw);
 assert.equal(result.exactOriginalDirectoryRows,296);assert.equal(result.changedAllocationBlocks,563);assert.equal(result.affectedOriginalLots,3651);assert.equal(result.delta.housing.grossM2,0);
 assert.ok(Math.abs(result.delta.service.footprintM2-1221823.888888889)<1e-5);assert.ok(Math.abs(result.delta.service.grossM2-6847006.777777778)<1e-5);assert.equal(result.delta.housing.numberedBays+result.delta.service.numberedBays,5762);
 assert.equal(result.delta.service.buildings,0);assert.equal(result.delta.housing.buildings,0);assert.equal(result.actualPropertyOrParkingRights,null);assert.equal(result.actualFormalOperatingCapacity,null);assert.equal(result.actualPrivatePositionMigration,null);assert.equal(result.mayActivate,false);
 const neg=[];const flip=x=>{const b=Buffer.from(x);b[0]^=1;return b};for(const k of ['inventoryBytes','ownerLedgerBytes','signedManifestBytes','signedDirectoryBytes']){assert.throws(()=>summarizeExactFinalGeometryDelta({...inputs,[k]:flip(inputs[k])}),/wrong exact source bytes/);neg.push(k);}
 for(const k of ['readOriginal','readCandidate','readReview']){assert.throws(()=>summarizeExactFinalGeometryDelta({...inputs,[k]:(...a)=>flip(inputs[k](...a))}),/wrong exact source bytes/);neg.push(k);}
 return {scope:'actual-exact-native-static-source-replay-not-official',sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false,expectedSHA:sha(raw),exactRepeat:true,negativeRawPins:neg,actualOriginalDirectoryRows:296,originalLotsInChangedAllocation:3651,changedAllocationBlocks:563,footprintDeltaM2:result.delta.service.footprintM2,grossDeltaM2:result.delta.service.grossM2,usableDeltaM2:result.delta.service.usableM2,additionalUnassignedBayGeometry:5762};
}
