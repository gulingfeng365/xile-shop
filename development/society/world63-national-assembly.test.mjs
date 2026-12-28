import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {assembleNationalWork,nationalAssemblyAuthority as permit} from './world63-national-assembly.mjs';

test('no deployment, implicit imports, public request input or optional owner may activate the national assembly',()=>{
 assert.equal(assembleNationalWork({},null,null,permit),null);
 assert.equal(assembleNationalWork({},null,{enabled:true},Symbol('internal')),null);
});

test('all six pinned sources build together and expose only gated server readers',{skip:!process.env.NATIONAL_WORK_BUNDLE},async()=>{
 const {createNationalWorkRuntime:open,nationalAssemblyAuthority:A}=await import(pathToFileURL(process.env.NATIONAL_WORK_BUNDLE));
 const unexpected=()=>assert.fail('assembly should not access a database');
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_DB:{batch:unexpected,prepare:unexpected}};
 const opts={enabled:true,readApprovedDistrict:async()=>null,workOwners:{}};
 assert.equal(open(env,opts,null),null);
 assert.equal(open(env,{...opts,enabled:false},A),null);
 const service=open(env,opts,A);
 assert.ok(service);
 assert.equal(service.regional,null);
 assert.equal(open(env,{...opts,ruralHome:{enabled:true}},A),null);
 const ruralHome={enabled:true,readPublishedAddress:unexpected,readTrustedIssuer:unexpected,
  readPhysicalRegistrationApproval:unexpected,readSeedApproval:unexpected};
 assert.ok(open(env,{...opts,ruralHome},A));
 assert.equal(open(env,{...opts,ruralHome,workOwners:{readVerifiedHome:unexpected}},A),null);
 assert.equal(service.dispatch,null);
 assert.equal(service.activity,null);
 assert.equal(open(env,{...opts,activityOwners:{enabled:false}},A).activity,null);
 const writable=open(env,{...opts,activityOwners:{enabled:true}},A);
 assert.equal(typeof writable.activity.advance,'function');
 assert.equal((await writable.activity.advance({})).ok,false);
 assert.equal(open(env,{...opts,attendanceOwners:{enabled:true}},A).dispatch,null);
 const attendanceOwners={enabled:true,readDutyApproval:unexpected,verifyDutyApproval:unexpected,resolveDutyOwner:unexpected};
 const approved=open(env,{...opts,attendanceOwners},A);
 assert.equal(typeof approved.dispatch.run,'function');
 assert.equal((await approved.dispatch.run([])).ok,false);
 assert.equal(typeof service.work.readPartition,'function');
 assert.equal(typeof service.scheduler.readDue,'function');
 assert.equal(service.scheduler.runDue,undefined);
 assert.equal((await service.scheduler.prepareWave({})).ok,false);
 const motionOwners=Object.fromEntries(['readMotionContext','readRegionalCoverage','verifyRegionalCoverage','verifyRegionalLease']
  .map(k=>[k,unexpected]));
 const {regional}=open(env,{...opts,motionOwners},A);
 assert.equal(typeof regional.verifyRegionalSurface,'function');
 assert.equal(await regional.verifyRegionalSurface(env,{},{}),false);
});
