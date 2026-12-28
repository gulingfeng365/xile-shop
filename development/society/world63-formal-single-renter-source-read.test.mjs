import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {formalSingleRenterSourceAuthority as A,readFormalSingleRenterReadiness as readiness,
 createFormalSingleRenterSourceGate as create} from './world63-formal-single-renter-source-read.mjs';

// Isolated real SQLite corresponding to relevant existing column names. The
// hypothetical split/lease rows intentionally do not have legal retained
// rights or voluntary consent closure. They are counterexamples, not a new
// formal owner, production fixture or evidence of a real resident's lease.
const H=n=>n.toString(16).padStart(64,'0'),CID=n=>'npc-cid-'+H(n),B=CID(2),C=CID(3);
const epoch='national-initial-world.formal.v2',at=1,old='old-household',next='solo-household',oldhome='road-11#101',home='road-20#101';
const look={epochId:epoch,epochAt:at,worldVersion:14,worldMs:114,tick:110,cid:B,generation:1,ordinal:2,
 sourceHouseholdId:old,sourceHomeId:oldhome,sourceAssignmentId:'old-assign',sourceInitialReceiptId:'initial-registered',
 targetHouseholdId:next,targetHomeId:home,householdRequestId:'house-split',residenceRequestId:'residence-destination',
 leaseRequestId:'journal-rent',leaseProofDigest:H(39),priorHash:H(3),currentHash:H(5)};
const schema=`
CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
CREATE TABLE society_receipts(actor TEXT,request_id TEXT,world_ms INTEGER,command TEXT,delta INTEGER,version INTEGER,PRIMARY KEY(actor,request_id));
CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,revision INTEGER,state_hash TEXT,current_json TEXT,last_request TEXT,source_kind TEXT,world_version INTEGER,last_world_ms INTEGER,PRIMARY KEY(epoch_id,epoch_at,ordinal));
CREATE TABLE society_pop_authority_proofs(epoch_id TEXT,epoch_at INTEGER,proof_id TEXT,kind TEXT,ordinal INTEGER,cid TEXT,generation INTEGER,expected_revision INTEGER,world_version INTEGER,payload_hash TEXT,authority_domain TEXT,consumed_request TEXT,PRIMARY KEY(epoch_id,epoch_at,proof_id));
CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,request_id TEXT,proof_id TEXT,event_type TEXT,world_version INTEGER,world_ms INTEGER,expected_revision INTEGER,revision INTEGER,payload_json TEXT,payload_hash TEXT,prior_state_hash TEXT,next_state_json TEXT,next_state_hash TEXT,PRIMARY KEY(epoch_id,epoch_at,request_id));
CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,decision_receipt TEXT,members_json TEXT,member_count INTEGER,world_version INTEGER,world_ms INTEGER,PRIMARY KEY(epoch_id,epoch_at,household_id));
CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,verified_sleeping_places INTEGER,PRIMARY KEY(epoch_id,epoch_at,home_id));
CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,assignment_id TEXT,home_id TEXT,household_id TEXT,members_json TEXT,member_count INTEGER,world_version INTEGER,world_ms INTEGER,PRIMARY KEY(epoch_id,epoch_at,assignment_id));
CREATE TABLE society_npc_economic_principals(principal_key TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,actor_revision INTEGER,actor_json TEXT);
CREATE TABLE society_npc_economic_authorizations(principal_key TEXT,request_id TEXT,proof_id TEXT,kind TEXT,delta INTEGER,world_version INTEGER,world_ms INTEGER,member_revision INTEGER,member_hash TEXT,actor_revision INTEGER,actor_old TEXT,actor_next TEXT,firm_old TEXT,firm_next TEXT,PRIMARY KEY(principal_key,request_id));
CREATE TABLE society_entities(kind TEXT,body TEXT);
CREATE TRIGGER world63_residential_family_assignment_immutable_update_v1 BEFORE UPDATE ON world63_residential_family_assignment_v1 BEGIN SELECT RAISE(ABORT,'immutable family assignment'); END;
CREATE TRIGGER world63_c38_initial_household_immutable_update_v1 BEFORE UPDATE ON world63_c38_initial_household_receipt_v1 BEGIN SELECT RAISE(ABORT,'immutable initial household'); END;
`;
const j=JSON.stringify;
function fx(){
 const sql=new DatabaseSync(':memory:');sql.exec(schema);
 sql.prepare('INSERT INTO society_world VALUES(1,?,?)').run(14,j({format:2,now:114,tick:110}));
 sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,at,'initial-national-world',0,2);
 const roster=j([{ordinal:2,cid:B,generation:1,revision:1,stateHash:H(1)},{ordinal:3,cid:C,generation:1,revision:1,stateHash:H(11)}]);
 sql.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?)').run(epoch,at,old,'initial-registered',roster,2,8,108);
 sql.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?)').run(epoch,at,oldhome,2);
 sql.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,?,?,?,?,?,?)').run(epoch,at,'old-assign',oldhome,old,roster,2,9,109);
 const before={household:old,homeId:oldhome,lifeState:'active'},mid={household:next,homeId:oldhome,lifeState:'active'},after={household:next,homeId:home,lifeState:'active'};
 function ev(type,id,expected,version,prior,state,data){
   const proof='proof:'+id,ms=100+version,rev=expected+1,payload=j({epochId:epoch,epochAt:at,ordinal:2,cid:B,generation:1,populationReference:'fixture-pop',requestId:id,proofId:proof,type,expectedRevision:expected,worldVersion:version,worldMs:ms,data}),payloadHash=H(version+40);
   sql.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
     .run(epoch,at,2,B,1,id,proof,type,version,ms,expected,rev,payload,payloadHash,H(prior),j(state),H(rev));
   sql.prepare('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
     .run(epoch,at,proof,'event',2,B,1,expected,version,payloadHash,type==='household'?'formal-household':'formal-residence','event:'+id);
 }
 ev('residence','old-house-residence',2,9,2,before,{homeId:oldhome});
 ev('household','house-split',3,12,3,mid,{householdId:next});
 ev('residence','residence-destination',4,14,4,after,{homeId:home});
 sql.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,2,B,1,5,H(5),j(after),'residence-destination','generated-npc',14,114);
 sql.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(epoch,at,3,C,1,3,H(13),j(before),'old-remaining','generated-npc',9,109);
 const actorOld=j({homeRevision:1}),actorNext=j({homeRevision:2,lease:{unit:0,door:'road-20',floor:1,home:home,until:200}});
 sql.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?)').run('fixture-principal',epoch,at,2,B,1,4,actorNext);
 sql.prepare('INSERT INTO society_npc_economic_authorizations VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run('fixture-principal','journal-rent',H(39),'npc-rent',-12,12,112,4,H(4),3,actorOld,actorNext,j({cash:10}),j({cash:22}));
 sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('fixture-principal','journal-rent',112,'npc-rent',-12,13);
 let queries=0;const db={prepare(query){assert.match(query,/^WITH\b/);queries++;const stmt=sql.prepare(query);return {first:async()=>stmt.get(),bind:(...v)=>({first:async()=>stmt.get(...v)})};}};
 const scoped=async({eventRef})=>({verified:true,scopeKind:'internal-formal-single-renter-source-evidence-v1',eventRef,scope:structuredClone(look)});
 const gate=create({db,readVerifiedScopedLookup:scoped},A);
 return {sql,db,gate,queries:()=>queries};
}
test('same-snapshot real SQLite aggregates return source counts only, no owner bundle or identifiers',async()=>{
 const x=fx(),v=await readiness(x.db,A);assert.equal(v.reason,'existing-formal-owner-closure-missing',JSON.stringify(v));
 assert.equal(v.worldVersion,14);assert.deepEqual(v.observed,{initial_households:1,initial_multi_households:1,public_assignments:1,public_multi_assignments:1,
 household_events:1,exact_household_proofs:1,residence_events:2,exact_residence_proofs:2,typed_principals:1,active_typed_leases:1,
 rent_authorizations:1,exact_rent_commits:1});assert.equal(v.ownerBundle,null);assert.equal(v.writes,0);
 assert.equal(JSON.stringify(v).includes(B),false);x.sql.close();
});
test('even exact original roster/consumed event proof/active original typed lease and destination address never create missing legal consent/retained rights/occupancy or formal bundle',async()=>{
 const x=fx(),before=x.sql.prepare('SELECT total_changes() n').get().n;
 assert.equal(x.gate.available,false);assert.equal(x.gate.inspectionAvailable,true);
 const v=await x.gate.inspect('trusted-event-ref');assert.equal(v.reason,'existing-formal-owner-closure-missing',JSON.stringify(v));
 assert.deepEqual(v.observed,{historicSourceRoster:true,remainingRosterStillAtOldAddress:true,exactHouseholdEvent:true,
 exactResidenceEvent:true,currentCanonicalMemberAddress:true,activeTypedLeaseAndJournal:true,exclusiveCurrentCanonicalAddressReference:true});
 assert.equal(v.ownerBundle,null);assert.equal(v.authorizesMove,false);assert.equal(v.authorizesLease,false);
 assert.equal(v.missingSources.includes('committed-personal-consent-and-lawful-source-departure'),true);
 assert.equal(v.missingSources.includes('committed-retained-household-and-renewed-existing-occupancy'),true);
 assert.equal(await x.gate.readCommittedRenterSeparation(),null);
 assert.equal(x.sql.prepare('SELECT total_changes() n').get().n,before);
 assert.equal(JSON.stringify(v).includes(B),false);
 assert.throws(()=>x.sql.prepare("UPDATE world63_residential_family_assignment_v1 SET member_count=1").run(),/immutable/);
 x.sql.close();
});
test('missing or mismatched source, consumed proof, actor/member chain, receipt, lease expiry and address collisions all refuse exact facts',async()=>{
 const cases=[
 ["DELETE FROM world63_c38_initial_household_receipt_v1",'historicSourceRoster'],
 ["DELETE FROM world63_residential_family_assignment_v1",'historicSourceRoster'],
 ["DELETE FROM society_pop_members WHERE ordinal=3",'remainingRosterStillAtOldAddress'],
 ["UPDATE society_pop_authority_proofs SET consumed_request=NULL WHERE proof_id='proof:house-split'",'exactHouseholdEvent'],
 ["UPDATE society_pop_authority_proofs SET consumed_request=NULL WHERE proof_id='proof:old-house-residence'",'exactHouseholdEvent'],
 ["UPDATE society_pop_events SET prior_state_hash='"+H(27)+"' WHERE request_id='residence-destination'",'exactResidenceEvent'],
 ["UPDATE society_pop_members SET generation=2 WHERE ordinal=2",'currentCanonicalMemberAddress'],
 ["UPDATE society_pop_members SET current_json=json_set(current_json,'$.other','unbound') WHERE ordinal=2",'currentCanonicalMemberAddress'],
 ["UPDATE society_pop_events SET payload_json=json_set(payload_json,'$.generation',2) WHERE request_id='house-split'",'exactHouseholdEvent'],
 ["DELETE FROM society_receipts WHERE command='npc-rent'",'activeTypedLeaseAndJournal'],
 ["UPDATE society_npc_economic_authorizations SET proof_id='"+H(77)+"'",'activeTypedLeaseAndJournal'],
 ["UPDATE society_npc_economic_authorizations SET member_revision=8",'activeTypedLeaseAndJournal'],
 ["UPDATE society_npc_economic_principals SET actor_json=json_set(actor_json,'$.lease.until',110)",'activeTypedLeaseAndJournal'],
 ["UPDATE society_npc_economic_principals SET actor_json=json_remove(actor_json,'$.lease.until')",'activeTypedLeaseAndJournal'],
 ["INSERT INTO society_entities VALUES('people','{\"lease\":{\"home\":\"road-20#103\",\"until\":200}}')",'exclusiveCurrentCanonicalAddressReference'],
 ["INSERT INTO society_pop_members VALUES('"+epoch+"',1,99,'"+CID(99)+"',1,1,'"+H(99)+"','{\"homeId\":\"road-20#102\",\"household\":\"other\"}',NULL,'generated-npc',14,114)",'exclusiveCurrentCanonicalAddressReference']
 ];
 for(const [sql,flag] of cases){const x=fx();x.sql.exec(sql);const n=x.sql.prepare('SELECT total_changes() n').get().n;
  const v=await x.gate.inspect('verified-test-ref');assert.equal(v.reason,'existing-formal-owner-closure-missing',JSON.stringify(v));
  assert.equal(v.observed[flag],false,sql);assert.equal(v.ownerBundle,null);assert.equal(x.sql.prepare('SELECT total_changes() n').get().n,n);x.sql.close();}
});
test('unauthorized arbitrary lookups or incorrect world/epoch cannot query selected source or leak identity',async()=>{
 const x=fx(),bad=create({db:x.db,readVerifiedScopedLookup:async()=>({verified:false})},A);
 assert.equal((await create({db:x.db},A).inspect('any')).reason,'scoped-owner-lookup-unavailable');
 assert.equal((await create({db:x.db,readVerifiedScopedLookup:async()=>look},Symbol()).inspect('any')).reason,'scoped-owner-lookup-unavailable');
 assert.equal((await bad.inspect('any')).reason,'scoped-owner-lookup-unverified');
 assert.equal((await readiness(x.db,Symbol())).reason,'scope-required');
 assert.equal(x.queries(),0);
 const stale=create({db:x.db,readVerifiedScopedLookup:async()=>({verified:true,scopeKind:'internal-formal-single-renter-source-evidence-v1',eventRef:'x',scope:{...look,worldVersion:13}})},A);
 assert.equal((await stale.inspect('x')).reason,'world-or-canonical-evidence-unverified');
 assert.equal(await stale.readCommittedRenterSeparation(),null);assert.equal(x.queries(),1);
 x.sql.close();
});
