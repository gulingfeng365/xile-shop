import test from 'node:test';
import assert from 'node:assert/strict';
import {hash} from './artifact.mjs';
import {verifyPositionContinuityReceipt} from './release-gate-position-continuity.mjs';

// Pure source-level contract checks, not a game, a live inventory, a
// deployment adapter, an approval, or an alternate game environment.
const d=label=>hash({label});
const scope={
  service:'xile-world63-official',queue:32,direction:'activate',
  pin:{revisionId:'source-contract-placeholder'},sourceRevision:'base',
  bundleDigest:d('bundle'),before:{version:'before'},after:{version:'after'},
  inventory:{epochId:'epoch',epochAt:0,worldVersion:1,worldMs:0,
    geometryDigest:d('geometry'),sourceInventoryDigest:d('source'),
    recoveryInventoryDigest:d('recovery'),counts:{poses:{source:2,
      verified:2,mapped:2,recoverable:2,inventoryDigest:d('poses')}}}
};
const record=(s=scope,total=s.inventory.counts.poses.source)=>({
  format:'world63-position-continuity-v1',scopeDigest:hash(s),
  ownerEvidenceDigest:d('owner'),authenticatedPositionOwnerVerified:true,
  complete:true,nonBlockingSaveVerified:true,counts:{
    source:total,verified:total,coordinatesExact:total,sceneFloorAnchorExact:total,
    stateExact:total,compatibleGeometry:total,safeDeferredGeometry:0,
    relocated:0,reprojected:0,rejectedSaves:0,frozenMovement:0,manualRecovery:0,
    unverified:0,pending:0},deferredGeometryEvidenceDigest:null
});
test('aggregate exact and frozen; does not grant release authority',()=>{
  const row=record(),result=verifyPositionContinuityReceipt(row,scope);
  assert.deepEqual(result,row);assert(Object.isFrozen(result)&&Object.isFrozen(result.counts));
  assert.equal(result.releaseApproved,undefined);
  assert.equal(result.authorizesWrite,undefined);
  row.counts.source=999;assert.equal(result.counts.source,2);
});
test('empty owner-verified inventory and retained geometry are representable',()=>{
  const empty=structuredClone(scope);empty.inventory.counts.poses.source=0;
  assert.equal(verifyPositionContinuityReceipt(record(empty),empty).counts.source,0);
  const r=record();r.counts.compatibleGeometry=1;r.counts.safeDeferredGeometry=1;
  r.deferredGeometryEvidenceDigest=d('retained compatibility overlay');
  assert.equal(verifyPositionContinuityReceipt(r,scope).counts.safeDeferredGeometry,1);
  r.deferredGeometryEvidenceDigest=null;
  assert.throws(()=>verifyPositionContinuityReceipt(r,scope),/incomplete/);
});
test('missing, sampled, unauthenticated or private extra fields never pass',()=>{
  for(const row of [null,undefined,{}, {...record(),authenticatedPositionOwnerVerified:false},
    {...record(),complete:false},{...record(),nonBlockingSaveVerified:false},
    {...record(),ownerEvidenceDigest:'short'},{...record(),rawPose:{}},
    {...record(),counts:{...record().counts,privateCoordinates:[]}},
    {...record(),counts:{...record().counts,source:1,verified:1,coordinatesExact:1,
      sceneFloorAnchorExact:1,stateExact:1,compatibleGeometry:1}}]){
    assert.throws(()=>verifyPositionContinuityReceipt(row,scope),/position-owner-continuity/);
  }
});
test('all displacement, stripped state, manual recovery and stalled saves are rejected',()=>{
  for(const field of ['coordinatesExact','sceneFloorAnchorExact','stateExact','verified',
    'relocated','reprojected','rejectedSaves','frozenMovement','manualRecovery','unverified','pending']){
    const row=record();row.counts[field]=1;
    assert.throws(()=>verifyPositionContinuityReceipt(row,scope),/incomplete/);
  }
  for(const val of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
    const row=record();row.counts.compatibleGeometry=val;
    assert.throws(()=>verifyPositionContinuityReceipt(row,scope),/required/);
  }
});
test('receipt cannot be reused across pin, worker, rights or time fences',()=>{
  for(const change of [
    s=>s.pin.revisionId='other',s=>s.bundleDigest=d('changed'),s=>s.before.version='changed',
    s=>s.after.version='changed',s=>s.inventory.worldMs=1,s=>s.inventory.worldVersion=2,
    s=>s.inventory.epochAt=1,s=>s.inventory.sourceInventoryDigest=d('other'),
    s=>s.inventory.recoveryInventoryDigest=d('other'),
    s=>s.inventory.counts.poses.inventoryDigest=d('other'),s=>s.queue=31,s=>s.direction='rollback',
    s=>s.service='other']){
    const altered=structuredClone(scope);change(altered);
    assert.throws(()=>verifyPositionContinuityReceipt(record(),altered),/required/);
  }
});
