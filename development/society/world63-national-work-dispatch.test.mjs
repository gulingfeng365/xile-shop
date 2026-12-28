import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,due,start,hash,role} from './world63-national-scheduler-fixture.mjs';
import {isolatedSchedulerAuthority} from './world63-national-scheduler-isolated.mjs';
import {nationalWorkDispatchAuthority as auth,createNationalWorkDispatch,createBakeryDutyOwner} from './world63-national-work-dispatch.mjs';
import {formalPopDurableAuthority as admin,readFormalPopMember,formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
import {bakeryCommuteBytes,bakeryCommuteDDL} from './world63-npc-bakery-commute-owner.mjs';
import {address} from '../../site/city2d-jobs.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace} from './world63-workplace-space.mjs';

const integrated={skip:process.env.NATIONAL_SCHEDULER_UPSTREAM!=='1'};
test('a plain schedule, bare application or invalid owner cannot authorize check-in',()=>{
 const fake={readCommitted:async()=>({ok:true,dueWork:[{ordinal:1}]})};
 assert.equal(createNationalWorkDispatch({XILE_DB:{}},fake,{enabled:true},auth),null);
 assert.equal(createBakeryDutyOwner({batch(){}},{},auth),null);
});
async function prepared(t,extra){
 const f=await setup(t,extra),hint=(await f.scheduler.readDue()).hints[0];
 const {wave}=await f.scheduler.prepareWave(hint);
 const review=await f.advance(wave,isolatedSchedulerAuthority);assert.ok(review.ok,JSON.stringify(review));
 return {...f,wave,review};
}
function dispatcher(f,owner,options={}){
 const issued=new WeakSet();
 return createNationalWorkDispatch(f.env,f.scheduler,{enabled:true,now:()=>2000,
  readDutyApproval:q=>{
   const r={scope:q,source:'formal-work-check-in-owner-v1',ownerId:owner.ownerId,approvalId:'fixture:'+q.ordinal,
    issuedAt:1000,expiresAt:3000,revoked:false,...options.grant?.(q)};
   issued.add(r);return r;
  },
  verifyDutyApproval:(r,q)=>issued.has(r)&&r.scope===q,resolveDutyOwner:()=>owner},auth);
}
// Synthetic workplace uses the real durable appointment ledger. Test-only
// proof issuance is independent of the dispatch module.
async function simulatedCheckIn(f,q){
 const m=await readFormalPopMember(f.env.XILE_DB,q,admin),id='attendance-'+q.ordinal;
 const event={...q,populationReference:m.populationReference,type:'attendance',expectedRevision:q.memberRevision,requestId:id,proofId:id,
  data:{assignmentId:q.assignmentId,siteId:q.siteId,duty:'on-duty'}};
 const d=await formalPopEventProofDescriptor(event,admin);
 f.sql.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)').run(d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain);
 const r=await appendFormalPopEvent(f.env.XILE_DB,event,admin);assert.ok(r.ok,r.code);return r;
}
test('multiple workers: lost acknowledgment, revoked, expired, failure and unaffected next worker',integrated,async t=>{
 const f=await prepared(t,{people:5}),attempts=[];
 const service=dispatcher(f,{ownerId:'fixture',async checkIn(q){
  attempts.push(q.ordinal);
  if(q.ordinal===24999999)throw Error('unavailable');
  const r=await simulatedCheckIn(f,q);
  if(q.ordinal===24999996)throw Error('lost response');
  return r;
 }},{grant:q=>q.ordinal===24999997?{revoked:true}:q.ordinal===24999998?{expiresAt:2000}:{}});
 const result=await service.run([f.wave]);
 assert.equal(result.confirmed,2,JSON.stringify(result));assert.equal(result.ok,false);
 assert.equal(result.outcomes[0].recovered,true);
 assert.deepEqual(attempts,[24999996,24999999,25000000]);
 assert.equal((await f.scheduler.readCommitted(f.wave)).ok,false);
 const proofs=result.outcomes.filter(x=>x.ok).map(x=>x.proof);
 assert.equal((await f.scheduler.readAfterAttendance(f.wave,proofs)).ok,true);
 assert.equal((await f.scheduler.readAfterAttendance(f.wave,[proofs[0]])).ok,false);
 assert.equal((await service.run([f.wave])).confirmed,0);
 const resumed=await service.run([f.wave],result.receipts);assert.equal(resumed.ok,false);assert.equal(resumed.confirmed,0);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_pop_events WHERE event_type='attendance'").get().n,2);
});
test('revocation during dispatch never reports success, owner result alone is insufficient',integrated,async t=>{
 const f=await prepared(t),falseSuccess=dispatcher(f,{ownerId:'false',checkIn:()=>({ok:true})});
 assert.equal((await falseSuccess.run([f.wave])).confirmed,0);
 const service=dispatcher(f,{ownerId:'fixture',async checkIn(q){await simulatedCheckIn(f,q);f.revoke();return {ok:true}}});
 const r=await service.run([f.wave]);assert.equal(r.confirmed,0);
 assert.equal(r.outcomes[0].code,'recorded-revalidation-failed');
});

test('real bakery attendance owner, signed synthetic trip and SQLite station receipts',integrated,async t=>{
 const site='district-33-6:1/base-0',ownerId='fixture-bakery';
 let port,extra;
 const f=await prepared(t,{site,async beforeDue({sql,env},m){
  sql.exec(`CREATE TABLE society_npc_economic_principals(principal_key,actor_revision,actor_json);
   CREATE TABLE bank_accounts(npc_principal_key,user_id,deposit,frozen);
   CREATE TABLE world63_npc_wage_reservations(reservation_id PRIMARY KEY,epoch_id,epoch_at,ordinal,cid,generation,assignment_id,principal_key,choice_id,firm_key,site_id,shift_start,shift_end,amount);
   CREATE TABLE world63_npc_wage_reservation_releases(reservation_id);
   CREATE TABLE world63_formal_job_choice_receipts(epoch_id,epoch_at,ordinal,cid,generation,request_id,firm_key,site_id,shift_start,shift_end,wage_quote,employer_id,role_key,outcome);
   CREATE TABLE world63_formal_motion_heads(epoch_id,epoch_at,subject_kind,subject_key,cid,generation,x,y,seq,last_request,topology_hash);
   CREATE TABLE world63_npc_bakery_walks(walk_id,reservation_id,assignment_id,site_id,street_seq,street_request,topology_hash,route_json);
   CREATE TABLE world63_npc_bakery_walk_steps(walk_id,x,y,arrived);
   CREATE TABLE world63_formal_npc_retail_production_tasks(reservation_id,site_id,cid,generation);
   CREATE TABLE world63_npc_work_completion(reservation_id,clock_in_proof,clock_out_proof);`);
  for(const ddl of bakeryCommuteDDL)sql.exec(ddl);
  const insert=(name,...args)=>sql.prepare('INSERT INTO '+name+' VALUES('+args.map(()=>'?').join(',')+')').run(...args);
  const {epochId,epochAt,ordinal,registeredCid:cid,registeredGeneration:generation}=m;
  const id=[epochId,epochAt,ordinal,cid,generation],firmKey='402',choiceId='existing-choice',reservationId='existing-reservation';
  const principal='npc-economy:'+hash([epochId,epochAt,cid,generation]);
  const {assignmentId,roleKey,employerId}=role;
  insert('society_npc_economic_principals',principal,1,'{}');insert('bank_accounts',principal,null,0,0);
  insert('society_entities','firms',firmKey,4,JSON.stringify({city:33,sector:6,open:true,staff:[]}));
  insert('world63_npc_wage_reservations',reservationId,...id,assignmentId,principal,choiceId,firmKey,site,due,due+60000,12);
  insert('world63_formal_job_choice_receipts',...id,choiceId,firmKey,site,due,due+60000,12,employerId,roleKey,'candidate-selected');
  const map=expand(region(simulate(0)),0,()=>{});map.syncWorks({});map.syncSites({});
  const space=workplaceSpace(map,address(33,6).id,1),door=space.entrance.position,position=space.stations.find(x=>x.id===site).position;
  const subjectHash=hash([...id,assignmentId,choiceId,firmKey,roleKey,employerId]),topologyHash=hash('fixture-map');
  const pin=Object.freeze({epochId,epochAt,ordinal,firmKey,roleKey,siteId:site,subjectHash});
  const policy={domain:'world63-npc-bakery-commute-v1',basis:'explicit-initial-legal-placement-and-bounded-commute-attendance',
   issuerKeyId:'isolated-station',issuedAt:1000,expiresAt:3000,epochId,epochAt,ordinal,cid,generation,subjectHash,choiceId,reservationId,assignmentId,firmKey,
   siteId:site,shiftStart:due,shiftEnd:due+60000,topologyHash,originReceipt:'fixture-origin',originKind:'verified-initial-legal-scene-origin-not-prior-travel',
   path:[[door[0]-20,door[1]],door],attendanceAuthorized:true};
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const signature=Buffer.from(await crypto.subtle.sign('Ed25519',pair.privateKey,bakeryCommuteBytes(policy))).toString('hex');
  const digest=Buffer.from(await crypto.subtle.digest('SHA-256',bakeryCommuteBytes([policy,signature]))).toString('hex');
  const record={authorityVerified:true,revoked:false,policy,signature,approvalDigest:digest};
  insert('world63_npc_bakery_commute_trips','trip',reservationId,...id,assignmentId,site,topologyHash,digest,
   new TextDecoder().decode(bakeryCommuteBytes(policy)),signature,policy.originReceipt,4,start);
  // Only station prerequisites are fixtures. No attendance row or authority
  // proof is inserted here; the actual commute owner must commit them.
  insert('world63_formal_motion_heads',epochId,epochAt,'generated-npc',String(ordinal),cid,1,...door,1,'street',topologyHash);
  insert('world63_npc_bakery_walks','walk',reservationId,assignmentId,site,1,'street',topologyHash,JSON.stringify({pts:[position]}));
  insert('world63_npc_bakery_walk_steps','walk',...position,1);
  port=createBakeryDutyOwner(env.XILE_DB,{pin,ownerId,now:()=>2000,readApprovedTrip:()=>record,
   readScene:q=>({...q,map,topologyHash,source:'formal-current-workplace-scene-v1'}),
   readTrustedIssuer:(k,purpose)=>k===policy.issuerKeyId?{valid:true,purpose,publicKey:pair.publicKey}:null},auth);
  extra={subjectHash,reservationId,choiceId,tripDigest:digest};
 }});
 const service=dispatcher(f,port,{grant:()=>extra});
 const r=await service.run([f.wave]);assert.equal(r.confirmed,1,JSON.stringify(r));
 assert.equal((await service.run([f.wave])).confirmed,0);
 const resumed=await service.run([f.wave],r.receipts);assert.ok(resumed.ok);assert.equal(resumed.confirmed,0);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM world63_npc_bakery_attendance_receipts WHERE duty='on-duty'").get().n,1);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_receipts WHERE command='npc-wage'").get().n,0);
});
