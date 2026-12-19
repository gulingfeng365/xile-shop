import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld63SingleCourseBinding,world63SingleCourseBindingPolicy,world63SingleSwimShore}
 from './world63-single-swim-course-binding.mjs';
import {readWorld63SwimQualificationAdapter} from './world63-private-swim-adapter.mjs';

// These records are invented only to test the adapter's accepted shape.
// Nothing binds an official role, enrolls a player, creates a course, or
// executes a receipt transaction. The genuine movement authority is absent.
const ref=id=>'urn:xile-shop:review:'+id;
const approvalRef=ref('owner-course-reference');
const course={kind:'player-gameplay-course',courseId:'LocalExampleCourse',stageId:'LocalExampleStage',
 venueId:'LocalExampleVenue',lakeId:'LocalExampleLake',courseRevision:3,courseRegistryRef:ref('recorded-course'),approvalRef};
const grant={issuerId:'LocalExampleIssuer',authorityRecordRef:ref('recorded-issuer'),approvalRef,
 permission:'world63:swim:verified-completion:issue',permissionRevision:5,notBeforeWorldMs:800,expiresAtWorldMs:1300};
const proofs={committedShoreRef:ref('private-shore'),roleSessionRef:ref('role-session'),
 transactionalReceiptRef:ref('receipt-core'),privateQualificationReadRef:ref('private-qualification'),revocationAndRollbackRef:ref('rollback-plan')};
const manifest={kind:'world63-swim-predeploy-v1',reviewIntent:'REVIEW_CANDIDATE',
 mapScope:world63SingleSwimShore,gameCourse:course,issuerGrant:grant,privateSourceProofs:proofs};
const role={subjectStatus:'active-persisted-role',actor:{uid:'LocalExampleAccount',cid:'LocalExampleCharacter',generation:1},
 epoch:{id:'LocalExampleEpoch',at:700},sessionBinding:'a'.repeat(64),visualReturnScope:'b'.repeat(64),expectedVersion:15,
 clock:{protocol:'world63-dual-phase-v1',paused:false,revision:9,worldMs:1000,motionMs:100}};
const owner={source:'project-owner-course-approval',status:'approved',independentReview:'REVIEW_READY',approvalRevision:27,
 checkedWorldMs:1000,course,grant,mapScope:world63SingleSwimShore,proofs};
function setup(){
 let record=owner,shoreScope=world63SingleSwimShore,revoking=null;
 const calls={approval:0,fence:0,qual:0,transaction:0};
 let command=null;
 const own=p=>({actor:p.actor,epoch:p.epoch,sessionBinding:p.sessionBinding,expectedVersion:p.expectedVersion});
 const opts={enabled:true,manifest,policy:world63SingleCourseBindingPolicy,
 readProjectApproval(){calls.approval++;return record},
 operations:{
  readRole:()=>role,
  readCurrentShore:p=>({...own(p),source:'server-current-committed-foot',committed:true,restoredHistory:false,
   room:'street',mode:'foot',region:'shore',lakeId:course.lakeId,venueId:course.venueId,
   commitId:'local-step-1',topologyVersion:'local-topology',frameRevision:4,blockerRevision:2,clock:p.clock,mapScope:shoreScope}),
  readIssuerPermission:(p,c,f)=>({...c,...own(p),source:'approved-server-course',status:'open',
   permission:grant.permission,maySignVerifiedCompletion:true,footCommitId:f.commitId,approvalId:approvalRef,
   courseRevision:course.courseRevision,permissionRevision:grant.permissionRevision,
   notBefore:grant.notBeforeWorldMs,expiresAt:grant.expiresAtWorldMs}),
  readQualificationFence:p=>{calls.fence++;if(revoking)record=revoking;return {...p,qualificationRevision:0}},
  readQualificationOutcome(){calls.qual++;return null},
  readVerifiedCompletion:(eventId,p)=>({...course,...own(p),issuerId:grant.issuerId,source:'approved-server-course',
   verification:'verified-completion',outcome:'passed',eventId,enrollmentId:'LocalExampleEnrollment',approvalId:approvalRef,
   expectedQualificationRevision:0,courseRevision:course.courseRevision,permissionRevision:grant.permissionRevision,
   completedAt:1000,permission:grant.permission}),
  commitCompletionAtomically(p){calls.transaction++;command=p;return {committed:false}}
 }};
 return {opts,calls,owner:edit=>{record={...owner,...edit}},shore:edit=>{shoreScope={...world63SingleSwimShore,...edit}},
  revokeDuringFence:()=>{revoking={...owner,status:'withdrawn'}},command:()=>command};
}
test('hold, missing owner approval, wrong lake, and passed expiry cannot bind a course',async()=>{
 const f=setup();
 const off=await createWorld63SingleCourseBinding({...f.opts,enabled:false}).refresh();
 assert.equal(off.enabled,false);assert.equal(f.calls.approval,0);
 const hold=await createWorld63SingleCourseBinding({...f.opts,manifest:{...manifest,reviewIntent:'HOLD'}}).refresh();
 assert.equal(hold.enabled,false);assert.equal(f.calls.approval,0);
 assert.equal((await createWorld63SingleCourseBinding({...f.opts,
  manifest:{...manifest,mapScope:{...world63SingleSwimShore,regionTileKey:world63SingleSwimShore.nationalBlockKey}}}).refresh()).enabled,false);
 assert.equal((await createWorld63SingleCourseBinding({...f.opts,
  manifest:{...manifest,mapScope:{...world63SingleSwimShore,archiveSha:'0'.repeat(40)}}}).refresh()).enabled,false);
 const binder=createWorld63SingleCourseBinding(f.opts);
 f.owner({status:'pending'});assert.equal((await binder.refresh()).enabled,false);
 f.owner({checkedWorldMs:grant.expiresAtWorldMs});assert.equal((await binder.refresh()).enabled,false);
 f.owner({independentReview:'HOLD'});assert.equal((await binder.refresh()).enabled,false);
});
test('one reviewed owner binding obtains the actual 0e registration; different current shore denies opening',async()=>{
 const f=setup(),binder=createWorld63SingleCourseBinding(f.opts),runtime=await binder.refresh();
 assert.equal(runtime.enabled,true);assert.equal(runtime.authOptions.privateSwimQualificationEnabled,true);
 assert.equal((await runtime.checkOpening()).mayOfferPractice,true);
 f.shore({bankScope:'another-bank'});
 assert.equal((await runtime.checkOpening()).mayOfferPractice,false);
 assert.equal(f.calls.transaction,0);
});
test('withdrawal invalidates an already assembled 0e reader, opening and completion authority',async()=>{
 const f=setup(),binder=createWorld63SingleCourseBinding(f.opts),old=await binder.refresh();
 f.owner({status:'withdrawn',approvalRevision:28});
 assert.equal((await binder.refresh()).enabled,false);
 assert.equal((await old.checkOpening()).mayOfferPractice,false);
 assert.equal((await old.issueVerifiedCompletion('LocalExampleEvent')).saved,false);
 const q=await readWorld63SwimQualificationAdapter(old.authOptions.privateSwimQualification,role,()=>role);
 assert.equal(q.qualification,'unknown');assert.equal(f.calls.fence,0);assert.equal(f.calls.qual,0);assert.equal(f.calls.transaction,0);
});
test('the new owner approval revision closes an old in-flight fence; future transaction gets precise private CAS',async()=>{
 const f=setup(),binder=createWorld63SingleCourseBinding(f.opts),old=await binder.refresh();
 f.revokeDuringFence();
 const q=await readWorld63SwimQualificationAdapter(old.authOptions.privateSwimQualification,role,()=>role);
 assert.equal(q.qualification,'unknown');assert.equal(f.calls.fence,1);assert.equal(f.calls.qual,0);
 f.owner({approvalRevision:28});
 const fresh=await binder.refresh();
 assert.equal(fresh.enabled,true);
 assert.equal((await old.issueVerifiedCompletion('LocalExampleEvent')).saved,false);
 const blocked=await fresh.issueVerifiedCompletion('LocalExampleEvent');
 assert.equal(blocked.saved,false);assert.equal(f.calls.transaction,1);
 const command=f.command();
 assert.equal(command.ownerApprovalRevision,28);assert.equal(command.permissionRevision,5);
 assert.equal(command.mapScope.nationalBlockKey,241510764);assert.equal(command.authorityRecordRef,grant.authorityRecordRef);
 assert.equal(command.expectedQualificationRevision,0);
 assert.equal(blocked.reason,'atomic-course-commit-unconfirmed');
});
