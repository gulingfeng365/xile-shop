import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sandbox,guest} from './preview.mjs';
import {localFamily,familyWorldMs} from './world63-family-mobility-fixture.mjs';
import {principalMigrationDDL,openFormalNpcPrincipal,commitFormalNpcEconomicReceipt,readFormalNpcPrincipal,formalNpcEconomyPrincipalAuthority as E} from './world63-formal-npc-economy-principal.mjs';
import {formalNpcWorkCompletionDDL,reserveFormalNpcWage,formalNpcWorkCompletionAuthority as W,readFormalNpcScheduledReservations,formalNpcScheduledReadAuthority as S} from './world63-formal-npc-work-completion-owner.mjs';
import {readFamilyFutureCommuteEvidence,familyFutureCommuteEvidenceAuthority as F,createFamilyPlannedCommuteReader,familyPlannedCommuteAuthority as R} from './world63-family-future-commute-evidence.mjs';
import {readFormalSceneTopology,formalMotionContextAuthority} from './world63-pop-formal-local-scene-feed.mjs';
import {readState,writeState} from './storage.mjs';
import {homeInventory,homeQuote} from './home-market.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
const H=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('actual isolated native source: formal appointment, actual paid rental, original approved future reservation; no inferred future trip',async t=>{
 const e=sandbox(),{db,XILE_DB:store}=e;t.after(()=>db.close());
 const owner=await guest(db,100);
 const b=await localFamily(e,{members:[],initialize:s=>{s.firms[6].cash=10000}});
 const {epochId,epochAt,manifestId,householdId}=b.head(),ordinal=1;
 db.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,JSON.stringify([[ordinal,ordinal]]));
 const m=await b.addGenerated(ordinal);
 db.exec(readFileSync(new URL('./world63-residential-unit-registration-candidate.sql',import.meta.url),'utf8'));
 for(const sql of principalMigrationDDL)db.exec(sql);
 const employerId='formal-unit:'+H([epochId,epochAt,'6']),assignmentId='fixture-future-shift';
 const loc=await readFormalSceneTopology(e,b.head(),formalMotionContextAuthority);
 assert.ok(loc);
 const space=workplaceSpace(loc.map,'district-0-6',1),station=space?.stations.find(x=>x.roles.includes('base:0'));assert.ok(station);
 const siteId=station.id;
 await b.event(m,'appointment',{employerId,assignmentId,roleKey:'base:0',sector:6});
 await b.event(m,'attendance',{assignmentId,duty:'off-duty',siteId});
 const q0={epochId,epochAt,ordinal};
 const principal=await openFormalNpcPrincipal(store,q0,E);assert.equal(principal.ok,true);
 // Original isolated wage owner with actual committed prior attendance.
 const firmRevision=db.prepare("SELECT revision FROM society_entities WHERE kind='firms' AND entity_id='6'").get().revision;
 const wage=await commitFormalNpcEconomicReceipt(store,{...q0,kind:'npc-wage',requestId:'fixture-old-wage'},{verifyOwner:()=>({
  verified:true,principalKey:principal.principalKey,memberRevision:principal.memberRevision,proofId:'fixture-previous-wage',
  firmKey:'6',firmRevision,amount:3000,completedWork:true,assignmentId,escrowReservedNotDebited:true,attendanceReceipt:principal.current.attendance.proofReceipt})},E);
 assert.ok(wage.ok,wage.code);
 const prior=await readFormalNpcPrincipal(store,q0,E),{state}=await readState(store);
 const unit=0,price=homeQuote(unit,homeInventory(state).demand).rent;
 const rent=await commitFormalNpcEconomicReceipt(store,{...q0,kind:'npc-rent',requestId:'fixture-real-rent'},{
  verifyOwner:()=>({verified:true,principalKey:prior.principalKey,memberRevision:prior.memberRevision,proofId:'fixture-native-rent-proof',
   firmKey:'9',firmRevision:db.prepare("SELECT revision FROM society_entities WHERE kind='firms' AND entity_id='9'").get().revision,
   amount:price,consent:true,actorRevision:prior.actorRevision,unit,worldState:state})},E);
 assert.ok(rent.ok,rent.code);
 const afterRent=await readFormalNpcPrincipal(store,q0,E);assert.equal(afterRent.deposit,3000-price);assert.ok(afterRent.actor.lease);
 // Match original job-choice fixture upstream approval; original selected()
 // and original reservation writer must still validate the actual post,
 // current appointment, exact bank/cash reservation and source receipts.
 db.exec(readFileSync(new URL('./world63-formal-job-choice-candidate.sql',import.meta.url),'utf8').match(/CREATE TABLE[\s\S]+?\n\);/)[0]);
 for(const sql of formalNpcWorkCompletionDDL)db.exec(sql);
 const tick=await readState(store),now=afterRent.worldMs,next=tick.version+1;
 const shiftStart=now+60000,shiftEnd=shiftStart+14400000,post={requestId:'fixture-future-post',employerUid:owner.id,ordinal,roleKey:'base:0',siteId,shiftStart,shiftEnd,issuedAt:now,budgetPlan:{amount:12,kind:'conditional-entry-earmark-no-wage-claim'}};
 tick.state.firms[6].formalPopPosts=[post];
 await store.batch([store.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(owner.id,post.requestId,JSON.stringify({type:'works',request:post.requestId,ordinal,siteId}),0,next,now),...writeState(store,tick.state,next,tick.previous)]);
 const selected=await readFormalNpcPrincipal(store,q0,E);
 const fields=[epochId,epochAt,'fixture-future-choice',ordinal,selected.cid,selected.generation,selected.memberRevision,'first-batch-range-v1','fixture-range',next,now,'6',next,0,6,0,'base:0',employerId,post.requestId,siteId,shiftStart,shiftEnd,'fixture-voluntary-choice','apply','candidate-selected',12,7000,'fixture-qualified','fixture-worksite','fixture-budget','a'.repeat(64)];
 db.prepare('INSERT INTO world63_formal_job_choice_receipts VALUES('+fields.map(()=>'?').join(',')+')').run(...fields);
 const pin={epochId,epochAt,ordinal,cid:selected.cid,generation:selected.generation,memberRevision:selected.memberRevision,stateHash:selected.memberHash,
   householdId,manifestId,worldVersion:next,worldMs:now,sourceKind:'generated-npc'};
 const topology=await readFormalSceneTopology(e,pin,formalMotionContextAuthority);assert.ok(topology);pin.topologyHash=topology.topologyHash;
 const absent=await readFormalNpcScheduledReservations(store,pin,S);assert.equal(absent.shifts.length,0);assert.equal(absent.completeSchedule,false);
 const approved=await reserveFormalNpcWage(store,{...q0,choiceId:'fixture-future-choice'},{
  readApprovedBudget:async x=>({...x,approved:true,source:'formal-employer-cash-reservation-grant-v1',approvalId:'fixture-future-budget'})},W);
 assert.equal(approved.ok,true,approved.code);
 const scheduled=await readFormalNpcScheduledReservations(store,pin,S);
 assert.equal(scheduled.verified,true);assert.equal(scheduled.shifts.length,1);assert.equal(scheduled.shifts[0].reservationId,approved.reservationId);
 assert.equal(scheduled.shifts[0].shiftStart,shiftStart);assert.equal(scheduled.authorizesPay,false);
 const ledger=db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 const observed=await readFamilyFutureCommuteEvidence(e,pin,F);
 assert.equal(observed.verifiedScheduledShifts,1,JSON.stringify(observed));assert.equal(observed.verifiedHolderRight,true,JSON.stringify(observed));
 assert.equal(observed.verifiedHomeDoor,true,JSON.stringify(observed));assert.equal(observed.verifiedHomeWorkPairs,1,JSON.stringify(observed));
 assert.equal(observed.verifiedIndoorApproaches,1,JSON.stringify(observed));assert.equal(observed.verifiedPlannedRoutes,0);
 assert.equal(createFamilyPlannedCommuteReader(null,R),null);
 assert.equal(createFamilyPlannedCommuteReader({readApprovedHomeWorkRoute:async()=>null},Symbol()),null);
 let ownerSaw=0;
 const historical=createFamilyPlannedCommuteReader({readApprovedHomeWorkRoute:async(_env,scope)=>{
  assert.equal(scope.reservationId,approved.reservationId);
  assert.equal(scope.shiftStart,shiftStart);
  assert.equal(scope.workStation,siteId);
  assert.ok(Object.isFrozen(scope));
  ownerSaw++;return {source:'verified-initial-legal-scene-origin-not-prior-travel',verified:true}}},R);
 assert.equal((await historical(e,pin)).verifiedPlannedRoutes,0);
 assert.equal(ownerSaw,1);
 const changing={...pin};
 const changedWhileReading=createFamilyPlannedCommuteReader({readApprovedHomeWorkRoute:async()=>{
  changing.sourceKind='player';
  return null;
 }},R);
 const stale=await changedWhileReading(e,changing);
 assert.equal(stale.reason,'future-commute-evidence-changed');
 assert.equal(stale.verifiedHomeWorkPairs,undefined);
 assert.equal(stale.requiredTrips,null);
 const invalid=createFamilyPlannedCommuteReader({readApprovedHomeWorkRoute:async(_env,scope)=>({source:'original-approved-home-work-route-v1',verified:true,approved:true,revoked:false,mode:'walk',purpose:'work',scope:{...scope,shiftStart:scope.shiftStart+1},receipt:'fixture-not-valid',departWorldMs:now,arriveWorldMs:shiftStart,path:[[0,0],[1,0]]})},R);
 assert.equal((await invalid(e,pin)).verifiedPlannedRoutes,0);
 assert.equal(observed.ready,false);assert.equal(observed.requiredTrips,null);assert.equal(observed.actualTripsVerified,false);
 assert.equal(await readFamilyFutureCommuteEvidence(e,pin,Symbol()),null);
 assert.equal((await readFamilyFutureCommuteEvidence(e,{...pin,householdId:'wrong'},F)).verifiedScheduledShifts,undefined);
 assert.equal(await readFormalNpcScheduledReservations(store,{...pin,cid:'wrong'},S),null);
 const oldFirm=db.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='6'").get().body;
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.open',0) WHERE kind='firms' AND entity_id='6'").run();
 assert.equal(await readFormalNpcScheduledReservations(store,pin,S),null);
 db.prepare("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id='6'").run(oldFirm);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,ledger);
 assert.equal((await readFormalNpcPrincipal(store,q0,E)).deposit,3000-price);
});
