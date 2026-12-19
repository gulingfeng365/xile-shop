// node --test development/society/world63-swim-opening-preflight.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld63SwimOpeningPreflight,world63SwimOpeningPreflightPolicy,
 world63SwimCoursePermission} from './world63-swim-opening-preflight.mjs';

// Synthetic trusted shapes only. None of these IDs are a live course or
// registered player. No backing authority or game records are modified.
const course=Object.freeze({courseId:'qa-shore-module',stageId:'qa-game-stage',issuerId:'qa-local-course-authority',
 lakeId:'qa-lake-sample',venueId:'qa-entrance-sample'});
const base=Object.freeze({actor:Object.freeze({uid:'qa-account',cid:'qa-character',generation:3}),
 epoch:Object.freeze({id:'qa-world-era',at:100}),clock:Object.freeze({protocol:'world63-dual-phase-v1',paused:false,
 worldMs:1000,motionMs:605,revision:8}),sessionBinding:'a'.repeat(64),subjectStatus:'active-persisted-role',expectedVersion:7});
const bind=p=>({actor:p.actor,epoch:p.epoch,sessionBinding:p.sessionBinding,expectedVersion:p.expectedVersion});
const footing=(p,c=course)=>({...bind(p),source:'server-current-committed-foot',committed:true,restoredHistory:false,
 room:'street',mode:'foot',region:'shore',lakeId:c.lakeId,venueId:c.venueId,commitId:'qa-committed-306',
 topologyVersion:'qa-map-2',frameRevision:5,blockerRevision:3,clock:{...p.clock}});
const permission=(p,c,foot)=>({...c,...bind(p),source:'approved-server-course',status:'open',
 permission:world63SwimCoursePermission,maySignVerifiedCompletion:true,footCommitId:foot.commitId,
 approvalId:'qa-owner-approved-course',courseRevision:12,permissionRevision:25,notBefore:500,expiresAt:1200});
function set({roles,feet,grants}={}){
 const count={role:0,feet:0,grant:0,writes:0};
 const config={policy:world63SwimOpeningPreflightPolicy,enabled:true,approvedCourse:course,
  readRole(){const n=count.role++;return roles?roles(n):base},
  readCurrentShore(p,c){const n=count.feet++;return feet?feet(p,c,n):footing(p,c)},
  readIssuerPermission(p,c,f){const n=count.grant++;return grants?grants(p,c,f,n):permission(p,c,f)},
  issue(){count.writes++;throw Error('preflight cannot issue')},
  write(){count.writes++;throw Error('preflight cannot write')}
 };
 return {config,count};
}
const checks=(p,ready,reason)=>assert.deepEqual(p,{ready,reason,mayOfferPractice:ready,mayIssue:false,readOnly:true});
test('unauthorized config, URL hints and missing source never call or write',async()=>{
 for(const edit of [{enabled:false},{enabled:'true'},{policy:{}},{readIssuerPermission:undefined},
   {approvedCourse:{...course,issuerId:'isolated-practice-engine'}},
   {approvedCourse:{...course,stageId:'lake-practice-switches'}}]){
  const {config,count}=set();
  const verdict=await createWorld63SwimOpeningPreflight({...config,...edit})({ready:true,enabled:true,
   actor:base.actor,source:'approved-server-course'});
  assert.equal(verdict.ready,false);assert.equal(verdict.mayIssue,false);
  assert.deepEqual(count,{role:0,feet:0,grant:0,writes:0});
 }
});
test('same active role, current shallow shore and currently authorized provider ready without issuing',async()=>{
 const {config,count}=set(),verdict=await createWorld63SwimOpeningPreflight(config)();
 checks(verdict,true,'qualified-source-and-current-shore');
 assert.deepEqual(count,{role:3,feet:2,grant:2,writes:0});
 assert.doesNotMatch(JSON.stringify(verdict),/qa-|aaaa|permissionRevision/);
});
test('no current real role stops before position or permission reads',async()=>{
 for(const raw of [null,{...base,subjectStatus:'inactive'},
   {...base,actor:{...base.actor,uid:'practice-account-A'}},
   {...base,sessionBinding:''},{...base,clock:{...base.clock,paused:true}}]){
  const {config,count}=set({roles:()=>raw});
  checks(await createWorld63SwimOpeningPreflight(config)(),false,'live-role-unconfirmed');
  assert.deepEqual(count,{role:1,feet:0,grant:0,writes:0});
 }
});
test('render hints, resumed history, dry/deep/wrong private scope or stale shore deny permission lookup',async()=>{
 for(const edit of [{source:'client-map'},{region:'deep'},{region:'dry'},
   {restoredHistory:true},{venueId:'different-shore'},{sessionBinding:'b'.repeat(64)},
   {clock:{...base.clock,motionMs:base.clock.motionMs-251}}, {committed:false}]){
  const {config,count}=set({feet:(p,c)=>({...footing(p,c),...edit})});
  checks(await createWorld63SwimOpeningPreflight(config)(),false,'current-eligible-shore-unconfirmed');
  assert.deepEqual(count,{role:1,feet:1,grant:0,writes:0});
 }
});
test('missing, expired, revoked, wrong issuer, wrong terms or copied role cannot offer practice',async()=>{
 for(const edit of [{status:'revoked'},{issuerId:'qa-other-authority'},{stageId:'qa-other-stage'},
   {expiresAt:base.clock.worldMs},{permission:'qa-super-admin'},{footCommitId:'old-commit'},
   {actor:{...base.actor,generation:2}},{maySignVerifiedCompletion:false},{approvalId:'isolated-staged-approval'}]){
  const {config,count}=set({grants:(p,c,f)=>({...permission(p,c,f),...edit})});
  checks(await createWorld63SwimOpeningPreflight(config)(),false,'issuer-not-authorized');
  assert.equal(count.writes,0);
 }
});
test('role, footing or issuer revision changes while checking fail closed',async()=>{
 for(const [fixture,why] of [
  [{roles:n=>n===0?base:{...base,actor:{...base.actor,generation:4}}},'role-or-phase-changed'],
  [{roles:n=>n===0?base:{...base,sessionBinding:'b'.repeat(64)}},'role-or-phase-changed'],
  [{feet:(p,c,n)=>({...footing(p,c),commitId:n?'qa-new-foot':'qa-committed-306'})},'shore-changed'],
  [{grants:(p,c,f,n)=>({...permission(p,c,f),permissionRevision:25+n})},'issuer-grant-changed'],
  [{grants:(p,c,f,n)=>n?null:permission(p,c,f)},'issuer-grant-changed'],
  [{roles:n=>n<2?base:{...base,clock:{...base.clock,worldMs:1200}}},'opening-evidence-expired']
 ]){
  const {config,count}=set(fixture);
  checks(await createWorld63SwimOpeningPreflight(config)(),false,why);
  assert.equal(count.writes,0);
 }
});
test('authority errors never offer entry and public result contains no internal details',async()=>{
 const {config,count}=set({grants:()=>{throw Error('private session and course data')}});
 checks(await createWorld63SwimOpeningPreflight(config)(),false,'opening-source-failed');
 assert.equal(count.writes,0);
});
