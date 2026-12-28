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
 return createNationalWorkDispatch(f.env,f.scheduler,{enabled:true,now:()=>2000,cursorKey:options.cursorKey,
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

for(const offset of [0,15000,-1])test('real bakery owner and signed station receipts, shift offset '+offset,integrated,async t=>{
 const shiftStart=due+offset;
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
  insert('world63_npc_wage_reservations',reservationId,...id,assignmentId,principal,choiceId,firmKey,site,shiftStart,due+60000,12);
  insert('world63_formal_job_choice_receipts',...id,choiceId,firmKey,site,shiftStart,due+60000,12,employerId,roleKey,'candidate-selected');
  const map=expand(region(simulate(0)),0,()=>{});map.syncWorks({});map.syncSites({});
  const space=workplaceSpace(map,address(33,6).id,1),door=space.entrance.position,position=space.stations.find(x=>x.id===site).position;
  const subjectHash=hash([...id,assignmentId,choiceId,firmKey,roleKey,employerId]),topologyHash=hash('fixture-map');
  const pin=Object.freeze({epochId,epochAt,ordinal,firmKey,roleKey,siteId:site,subjectHash});
  const policy={domain:'world63-npc-bakery-commute-v1',basis:'explicit-initial-legal-placement-and-bounded-commute-attendance',
   issuerKeyId:'isolated-station',issuedAt:1000,expiresAt:3000,epochId,epochAt,ordinal,cid,generation,subjectHash,choiceId,reservationId,assignmentId,firmKey,
   siteId:site,shiftStart,shiftEnd:due+60000,topologyHash,originReceipt:'fixture-origin',originKind:'verified-initial-legal-scene-origin-not-prior-travel',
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
 if(offset>0){
  // The window is due but the independent pre-shift approval is missing.
  assert.equal((await service.run([f.wave])).confirmed,0);
  extra={...extra,allowEarlyCheckIn:true,shiftStart,checkInFrom:due-1};
  assert.equal((await service.run([f.wave])).confirmed,0);
  extra.checkInFrom=due;
 }
 if(offset<0){
  assert.equal((await service.run([f.wave])).confirmed,0);
  assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM world63_npc_bakery_attendance_receipts').get().n,0);
  return;
 }
 const r=await service.run([f.wave]);assert.equal(r.confirmed,1,JSON.stringify(r));
 assert.equal((await service.run([f.wave])).confirmed,0);
 const resumed=await service.run([f.wave],r.receipts);assert.ok(resumed.ok);assert.equal(resumed.confirmed,0);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM world63_npc_bakery_attendance_receipts WHERE duty='on-duty'").get().n,1);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_receipts WHERE command='npc-wage'").get().n,0);
});

test('eight approved districts share one directory, denied first page cannot starve later workers, approval recovery retains more than 16 proofs',integrated,async t=>{
 const f=await setup(t,{districtPeople:[18,1,1,1,1,1,1,1]});
 const directory=await f.scheduler.readDue();assert.equal(directory.hints.length,8);
 assert.equal(new Set(directory.hints.map(h=>h.originDistrict)).size,8);
 const waves=[],workers=[];
 for(const hint of directory.hints.sort((a,b)=>a.jobId.localeCompare(b.jobId))){
  const prepared=await f.scheduler.prepareWave(hint);
  assert.ok(prepared.ok,prepared.code);
  const review=await f.advance(prepared.wave,isolatedSchedulerAuthority);
  assert.ok(review.ok,review.code);
  waves.push(prepared.wave);workers.push(...review.dueWork.map(x=>x.ordinal));
 }
 assert.equal(new Set(workers).size,25);
 const denied=new Set(workers.slice(0,16)),calls=[];
 const service=dispatcher(f,{ownerId:'multi',async checkIn(q){calls.push(q.ordinal);return simulatedCheckIn(f,q)}},
  {grant:q=>denied.has(q.ordinal)?{expiresAt:2000}:{}});
 const first=await service.run(waves);
 assert.equal(first.outcomes.length,16);assert.equal(first.confirmed,0);assert.equal(first.hasMore,true);
 const tampered=structuredClone(first.receipts);tampered[0].cursor.ordinal=workers[17];
 const invalid=await service.run([waves[0]],tampered);
 assert.ok(invalid.failures.includes('invalid-dispatch-cursor'));assert.deepEqual(calls,[]);
 const rest=await service.run(waves,JSON.parse(JSON.stringify(first.receipts)));
 assert.equal(rest.confirmed,9,JSON.stringify(rest.failures));assert.equal(rest.hasMore,false);
 assert.equal(new Set(rest.outcomes.map(x=>x.originDistrict)).size,8);
 denied.clear();
 const recovered=await service.run(waves,rest.receipts);
 assert.equal(recovered.confirmed,16,JSON.stringify(recovered.failures));
 assert.equal(recovered.receipts[0].proofs.length,18);
 const replay=await service.run(waves,recovered.receipts);
 assert.ok(replay.ok,JSON.stringify(replay.failures));assert.equal(replay.confirmed,0);
 assert.equal(calls.length,25);assert.equal(new Set(calls).size,25);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_pop_events WHERE event_type='attendance'").get().n,25);
});

test('one approved wave retains all receipts after successive 16 and 1 check-ins',integrated,async t=>{
 const f=await prepared(t,{people:17});
 const cursorKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign']);
 const service=dispatcher(f,{ownerId:'fixture',checkIn:q=>simulatedCheckIn(f,q)},{cursorKey});
 const first=await service.run([f.wave]);
 assert.equal(first.confirmed,16);assert.equal(first.hasMore,true);
 f.breakReview(true);
 const interrupted=await service.run([f.wave],first.receipts);
 assert.equal(interrupted.ok,false);assert.equal(interrupted.receipts[0].proofs.length,16);
 f.breakReview(false);
 assert.deepEqual(interrupted.receipts[0].cursor,first.receipts[0].cursor);
 const restarted=dispatcher(f,{ownerId:'fixture',checkIn:q=>simulatedCheckIn(f,q)},{cursorKey});
 const next=await restarted.run([f.wave],interrupted.receipts);
 assert.equal(next.confirmed,1);assert.equal(next.hasMore,false);
 assert.equal(next.receipts[0].proofs.length,17);
 const last=await service.run([f.wave],next.receipts);
 assert.equal(last.ok,true);assert.equal(last.confirmed,0);
});

test('page every approved district at one committed head across industry-specific incumbent appointments',
 integrated,async t=>{
 const full=process.env.NATIONAL_ALL_DISTRICTS==='1';
 const count=full?296:9,people=full?12:1;
 const f=await setup(t,{districtPeople:Array(count).fill(people),byIndustry:true});
 const seen=new Set(),sites=new Set(),employees=new Set(),roles=new Set();
 const service=dispatcher(f,{ownerId:'synthetic-station',async checkIn(q){
  assert.equal(q.siteId,'worksite-'+q.ordinal);
  assert.equal(q.employerId,'unit-'+q.originDistrict+'-'+q.sector);
  assert.equal(q.assignmentId,'assignment-'+q.ordinal);
  assert.equal(employees.has(q.ordinal),false);
  employees.add(q.ordinal);
  sites.add(q.siteId);
  roles.add(q.sector+'/'+q.roleKey);
  return simulatedCheckIn(f,q);
 }});
 let cursor=null,pages=0,confirmed=0,claims=0;
 for(;;){
  // No claim or attendance follows from reading a directory cursor.
  const page=await f.scheduler.preparePage(cursor);
  assert.ok(page.ok,page.code);
  assert.equal(page.writes,0);
  assert.equal(page.dispatchAllowed,false);
  assert.equal(page.reset,!cursor);
  assert.deepEqual(page.blocked,[]);
  assert.ok(page.waves.length>0&&page.waves.length<=8);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_pop_activity_queue_claim_v1').get().n,claims);
  for(const wave of page.waves){
   assert.ok(!seen.has(wave.originDistrict));
   seen.add(wave.originDistrict);
   const next=await f.advance(wave,isolatedSchedulerAuthority);
   assert.ok(next.ok,next.code);
   assert.equal(next.dueWork.length,people);
   assert.ok(next.partitions[0].plans.every(p=>p.status==='already-employed'));
   claims++;
  }
  const waves=structuredClone(page.waves);
  let receipts=[],batch=0;
  for(;;){
   const result=await service.run(waves,receipts);
   assert.deepEqual(result.failures,result.hasMore?['person-limit']:[]);
   assert.ok(result.outcomes.every(o=>o.ok),JSON.stringify(result.outcomes.find(o=>!o.ok)));
   batch+=result.confirmed;
   receipts=structuredClone(result.receipts);
   if(!result.hasMore)break;
   assert.equal(result.confirmed,16);
   assert.ok(batch<people*waves.length);
  }
  assert.equal(batch,people*waves.length);
  confirmed+=batch;
  const replay=await service.run(waves,receipts);
  assert.ok(replay.ok,JSON.stringify(replay.failures));
  assert.equal(replay.confirmed,0);
  pages++;
  if(full&&pages%4===0)console.log('verified',pages,'pages,',seen.size,'districts,',confirmed,'on-duty receipts');
  if(!page.mayHaveMore)break;
  cursor=structuredClone(page.cursor);
  assert.ok(cursor&&pages<=Math.ceil(count/8));
 }
 assert.equal(pages,Math.ceil(count/8));
 assert.equal(seen.size,count);
 assert.equal(sites.size,count*people);
 assert.equal(employees.size,count*people);
 assert.equal(roles.size,people*5);
 assert.equal(confirmed,count*people);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_pop_events WHERE event_type='attendance'").get().n,confirmed);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_pop_events WHERE event_type='appointment'").get().n,confirmed);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM society_receipts WHERE command='npc-wage'").get().n,0);
 const end=await f.scheduler.preparePage();
 assert.ok(end.ok&&!end.waves.length&&!end.mayHaveMore);
 t.diagnostic(JSON.stringify({syntheticOnly:true,districts:count,pages,confirmed,roles:roles.size}));
});
