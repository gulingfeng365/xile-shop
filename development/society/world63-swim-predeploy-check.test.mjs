import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validatePredeployShape,reviewSwimPredeployManifest,closeSwimPredeployDraft,rollbackSwimPredeployDraft}
 from './world63-swim-predeploy-check.mjs';

const hold=JSON.parse(await readFile(new URL('./world63-swim-predeploy.hold.json',import.meta.url),'utf8'));
const ref=id=>'urn:xile-shop:review:'+id;
const proposal=()=>{
 const d=structuredClone(hold);
 d.reviewIntent='REVIEW_CANDIDATE';
 // Synthetic test records only, never written to a repository manifest.
 d.gameCourse={kind:'player-gameplay-course',courseId:'ExampleCourse',stageId:'ExampleStage',venueId:'ExampleVenue',lakeId:'ExampleLake',
  courseRevision:4,courseRegistryRef:ref('recorded-course'),approvalRef:ref('owner-record')};
 d.issuerGrant={issuerId:'ExampleIssuer',authorityRecordRef:ref('recorded-issuer'),approvalRef:ref('owner-record'),
  permission:'world63:swim:verified-completion:issue',permissionRevision:3,notBeforeWorldMs:100,expiresAtWorldMs:500};
 d.privateSourceProofs={committedShoreRef:ref('committed-shore'),roleSessionRef:ref('role-session'),
  transactionalReceiptRef:ref('transactional-receipt'),privateQualificationReadRef:ref('private-qual-read'),
  revocationAndRollbackRef:ref('revocation-and-rollback')};
 return d;
};
const reviewed={courseVerified:true,sameOwnerApprovalVerified:true,issuerGrantVerified:true,currentShoreSourceVerified:true,
 roleSessionScopeVerified:true,atomicReceiptRevisionVerified:true,rollbackVerified:true,privateQualificationReadVerified:true};

test('current preflight sample is HOLD, has no course or signer, and never consults outside review',async()=>{
 let calls=0;
 const r=await reviewSwimPredeployManifest(hold,{reviewWorldMs:200,verifyReviewedEvidence:()=>{calls++;return reviewed}});
 assert.equal(r.valid,true);assert.equal(r.disposition,'HOLD');assert.equal(r.mayIssue,false);
 assert.equal(r.activationAuthorized,false);assert.equal(calls,0);
 assert.deepEqual([hold.gameCourse,hold.issuerGrant,hold.privateSourceProofs],[null,null,null]);
});
test('schema rejects a swapped map ID, changed rollback hash, invented control and nested secret field',()=>{
 for(const edit of [
   x=>{x.mapScope.regionTileKey=241510764},x=>{x.mapScope.bankScope='other-shore'},
   x=>{x.rollbackTarget.artifactSHA256='0'.repeat(64)},x=>{x.reviewIntent='ENABLE_LIVE'},
   x=>{x.privateSourceProofs.key='must-not-be-accepted'},x=>{x.privateOperations.preservePlayerRecords=false},
   x=>{x.issuerGrant.permission='world63:superadmin'},x=>{x.gameCourse.kind='real-world-course'},
 ]){const x=proposal();edit(x);assert.equal(validatePredeployShape(x).valid,false);}
});
test('isolated course, blank own approval, conflicting issuer and invalid interval reject',()=>{
 for(const edit of [
   x=>{x.gameCourse.stageId='lake-practice-switches'},x=>{x.issuerGrant.issuerId='isolated-practice-engine'},
   x=>{x.gameCourse.approvalRef=''},x=>{x.issuerGrant.approvalRef=ref('different-owner-record')},
   x=>{x.issuerGrant.notBeforeWorldMs=x.issuerGrant.expiresAtWorldMs},
 ]){const x=proposal();edit(x);assert.equal(validatePredeployShape(x).valid,false);}
});
test('typed complete metadata cannot authorize, expires at exact boundary, and needs independent review',async()=>{
 let calls=0;
 const x=proposal();
 assert.equal(validatePredeployShape(x).valid,true);
 assert.equal((await reviewSwimPredeployManifest(x)).disposition,'HOLD');
 assert.equal((await reviewSwimPredeployManifest(x,{reviewWorldMs:200})).disposition,'HOLD');
 const atExpiry=await reviewSwimPredeployManifest(x,{reviewWorldMs:500,verifyReviewedEvidence:()=>{calls++;return reviewed}});
 assert.deepEqual([atExpiry.disposition,calls],['HOLD',0]);
 const partial=await reviewSwimPredeployManifest(x,{reviewWorldMs:200,verifyReviewedEvidence:()=>({...reviewed,atomicReceiptRevisionVerified:false})});
 assert.equal(partial.disposition,'HOLD');
 const r=await reviewSwimPredeployManifest(x,{reviewWorldMs:200,verifyReviewedEvidence:()=>reviewed});
 assert.deepEqual([r.disposition,r.activationAuthorized,r.mayIssue,r.websiteChanged],['REVIEW_READY',false,false,false]);
});
test('private one-command closure strips authority sources; rollback is only the pinned no-write plan',async()=>{
 const x=proposal(),closed=closeSwimPredeployDraft(x);
 assert.deepEqual([closed.reviewIntent,closed.issuerGrant,closed.privateSourceProofs],['HOLD',null,null]);
 assert.notEqual(x.issuerGrant,null);
 assert.equal((await reviewSwimPredeployManifest(closed)).disposition,'HOLD');
 const rollback=rollbackSwimPredeployDraft(x);
 assert.equal(rollback.first,'withdraw-private-course-registration');
 assert.equal(rollback.willExecute,false);assert.equal(rollback.websiteChanged,false);
 assert.equal(rollback.preservePlayerRecords,true);
 assert.deepEqual(rollback.restore,hold.rollbackTarget);
});
