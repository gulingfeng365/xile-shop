import {installReview,holdReview} from './world63-national-employment-review-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolveGeneratedPopulation,populationIndexInfo} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal,formalPopDurableAuthority as owner,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 materializeFormalPopMember,appendFormalPopEvent,readFormalPopMember} from './world63-pop-formal-durable.mjs';
import {nationalEmploymentAuthority as auth,nationalEmploymentReaders,readNationalEmployment,readEmploymentForWorkday} from './world63-national-employment.mjs';

const epochId='national-initial-world.formal.v2',epochAt=1800000000000,worldMs=epochAt+10000;
const scope={epochId,epochAt,worldMs,worldVersion:7,manifestId:'a'.repeat(64),sourceIdentityRoot:'b'.repeat(64),
 allocationHash:'c'.repeat(64),baseRangePlanHash:'d'.repeat(64),appendTrancheId:'e'.repeat(64)};
const query=(firstOrdinal=1,count=1)=>{
 const r=resolveGeneratedPopulation(firstOrdinal,scope);
 return {...scope,firstOrdinal,count,city:r.baselineCity,originDistrict:r.baselineDistrict};
};
const appointment={assignmentId:'real-assignment',employerId:'unit-one',roleKey:'base:2',sector:8};
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(`PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 INSERT INTO society_world VALUES(1,7,'{"format":2,"now":${worldMs}}');
 INSERT INTO society_receipts VALUES('','${epochId}','initial-national-world',0,2,${epochAt});
 CREATE TABLE world63_formal_job_choice_receipts(epoch_id,epoch_at,ordinal,cid,generation,post_receipt,outcome,shift_end);
 CREATE TABLE world63_formal_entry_actor_decisions(epoch_id,epoch_at,ordinal,cid,generation,post_receipt);`);
 sql.exec(readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8'));
 installReview(sql);
 sql.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const db={prepare:s=>({bind:(...a)=>({first:()=>sql.prepare(s).get(...a),all:()=>({results:sql.prepare(s).all(...a)}),run:()=>sql.prepare(s).run(...a)})})};
 function proof(p){
  sql.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
   .run(epochId,epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);
 }
 const get=ordinal=>readFormalPopMember(db,{...scope,ordinal},owner);
 async function event(ordinal,type,data){
  const m=await get(ordinal),id=ordinal+'-'+m.overlayRevision;
  const q={...scope,ordinal,worldMs:epochAt+m.overlayRevision,expectedRevision:m.overlayRevision,requestId:'event-'+id,proofId:'proof-'+id,
   cid:m.registeredCid,generation:m.registeredGeneration,populationReference:m.populationReference,type,data};
  proof(await formalPopEventProofDescriptor(q,owner));
  const v=await appendFormalPopEvent(db,q,owner);assert.ok(v.ok,v.code);return v.member;
 }
 async function member(ordinal,legacy=false,age=34){
  const populationReference=resolveGeneratedPopulation(ordinal,scope).populationReference;
  if(legacy)sql.exec(`INSERT INTO society_entities VALUES('npcs','11',7,'{"cid":"existing-civic","generation":4}')`);
  const q={...scope,ordinal,populationReference,sourceKind:legacy?'legacy-npc':'generated-npc',sourceKey:legacy?'11':populationReference,
   sourceRevision:legacy?7:0,generation:legacy?4:1,cid:legacy?'existing-civic':await generatedFormalCidProposal({...scope,ordinal}),
   requestId:'admit-'+ordinal,proofId:'admit-proof-'+ordinal};
  proof(await formalPopAdmissionProofDescriptor(q,owner));
  const a=await materializeFormalPopMember(db,q,owner);assert.ok(a.ok,a.code);
  return event(ordinal,'life-state',{lifeState:'active',age});
 }
 // Stand-ins for the private archive and consent owners. Real SQLite durable
 // owner checks remain enabled for every admission, event and member read.
 const issued=new WeakSet(),called=[];
 const deps={
  async readIdentityBatch({firstOrdinal,count,originDistrict}){
   const rows=[];
   for(let ordinal=firstOrdinal;ordinal<firstOrdinal+count;ordinal++){
    const m=await get(ordinal);
    rows.push({ordinal,registeredCid:await generatedFormalCidProposal({...scope,ordinal}),generation:1,admissionSource:'first-batch-range-v1',
     materialized:!!m,lifeState:m?.current.lifeState??'unknown',currentOccupation:m?.current.occupation??null,
     adultQualification:{source:'verified-c38-current-birth',adult:(m?.current.age??35)>=18,worldMs}});
   }
   const batch={ok:true,contract:'formal-pop-identity-batch-v1',scope,originDistrict,firstOrdinal,count,rows,writes:0,actualEmploymentAdded:0,batchReceipt:'f'.repeat(64)};
   issued.add(batch);return batch;
  },
  verifyIdentityBatch:v=>issued.has(v)?{ok:true,batchReceipt:v.batchReceipt}:null,
  readHistory:()=> 'archive-only',
  readApplicantState:p=>{
   called.push(p.ordinal);
   return {...p,source:'formal-npc-applicant-state-owner',committed:true,receiptId:'intent-'+p.ordinal,age:34,active:true,currentOccupation:null,
    available:true,seekingEmployment:true,minimumPay:1,preferredSectors:[3]};
  }
 };
 const read=(q=query(),options={})=>readNationalEmployment(db,q,{...deps,...options},auth);
 return {db,sql,event,member,read,deps,called};
}

test('appointment and attendance win over model, archive and recruitment, stale revision and released work fail',async t=>{
 const f=fixture(t);await f.member(1);await f.event(1,'appointment',appointment);
 const first=await f.read();assert.ok(first.ok,first.code);const [worker]=first.workers;
 assert.equal((await readEmploymentForWorkday(f.db,worker,auth)).ok,true);
 await f.event(1,'attendance',{assignmentId:appointment.assignmentId,siteId:'site-one',duty:'on-duty'});
 assert.equal((await readEmploymentForWorkday(f.db,worker,auth)).ok,false);
 f.sql.exec('PRAGMA query_only=ON');
 const v=await f.read(query(1,2));assert.ok(v.ok,v.code);assert.deepEqual(f.called,[]);
 assert.deepEqual(v.rows.map(r=>r.status),['already-employed','unmaterialized']);
 assert.equal(v.rows[0].initialOccupation.actualAssignment,false);assert.equal(v.rows[0].historicalOccupationBaseline,'archive-only');
 assert.deepEqual(v.rows[0].currentOccupation,appointment);assert.equal(v.rows[0].attendance.duty,'on-duty');
 assert.equal(v.seekers.length,0);assert.equal(v.writes,0);assert.equal(v.authorizesPay,false);
 f.sql.exec('PRAGMA query_only=OFF');
 await f.event(1,'leave',{assignmentId:appointment.assignmentId});
 assert.equal((await readEmploymentForWorkday(f.db,v.workers[0],auth)).ok,false);
 assert.deepEqual((await f.read()).seekers.map(p=>p.ordinal),[1]);
});

test('pending entry, selected offer, underage, refusal and missing selection source never become seekers',async t=>{
 const f=fixture(t);for(let i=1;i<=5;i++)await f.member(i,false,i===3?17:34);
 f.sql.prepare("INSERT INTO world63_formal_job_choice_receipts VALUES(?,?,1,?,1,'a','candidate-selected',?)").run(epochId,epochAt,await generatedFormalCidProposal({...scope,ordinal:1}),worldMs+1);
 f.sql.prepare("INSERT INTO world63_formal_entry_actor_decisions VALUES(?,?,2,?,1,'b')").run(epochId,epochAt,await generatedFormalCidProposal({...scope,ordinal:2}));
 const v=await f.read(query(1,5),{readApplicantState:p=>({...f.deps.readApplicantState(p),seekingEmployment:p.ordinal!==4})});
 assert.deepEqual(v.rows.map(r=>r.status),['selection-pending','selection-pending','life-or-age-unverified','intent-unverified','seeking']);
 assert.deepEqual(v.seekers.map(x=>x.ordinal),[5]);assert.deepEqual(f.called,[1,2,4,5]);
 f.sql.exec('DROP TABLE world63_formal_entry_actor_decisions');
 assert.equal((await f.read(query(5))).rows[0].status,'selection-unverified');
});

test('old civic identity remains distinct and cannot be adopted by generated recruitment',async t=>{
 const f=fixture(t);await f.member(1,true);const m=await f.event(1,'appointment',appointment);
 const q={...scope,ordinal:1,cid:m.registeredCid,generation:4,memberRevision:m.overlayRevision,assignmentId:appointment.assignmentId};
 assert.equal((await readEmploymentForWorkday(f.db,q,auth)).sourceKind,'legacy-npc');
 assert.equal((await readEmploymentForWorkday(f.db,{...q,generation:1},auth)).ok,false);
 assert.equal((await f.read()).ok,false);
});
test('appointment or clock movement during applicant read invalidates whole slice',async t=>{
 const f=fixture(t);await f.member(1);
 const r=await f.read(query(),{readApplicantState:async p=>{await f.event(1,'appointment',appointment);return f.deps.readApplicantState(p)}});
 assert.equal(r.code,'employment-snapshot-changed');assert.equal(r.seekers,undefined);
 await f.event(1,'life-state',{lifeState:'injured',age:34});
 const v=await f.read();assert.equal(v.rows[0].status,'already-employed');assert.equal(v.workers.length,0);
 f.sql.exec('UPDATE society_world SET version=8');assert.equal((await f.read()).ok,false);
});
test('all district boundaries, forged scope, missing private owner and oversize fail closed',async t=>{
 const f=fixture(t);f.sql.exec('PRAGMA query_only=ON');
 for(const d of populationIndexInfo().districts){
  const v=await f.read(query(d.ordinalLast));assert.ok(v.ok,v.code);assert.equal(v.rows[0].status,'unmaterialized');
  assert.equal((await f.read(query(d.ordinalLast,2))).ok,false);
 }
 assert.equal((await f.read(query(1,513))).ok,false);
 assert.equal((await f.read({...query(),manifestId:'0'.repeat(64)})).ok,false);
 assert.equal((await f.read(query(),{verifyIdentityBatch:()=>null})).ok,false);
 assert.equal((await readNationalEmployment(f.db,query(),nationalEmploymentReaders({}),auth)).ok,false);
 assert.equal((await readNationalEmployment(f.db,query(),f.deps)).ok,false);
});
test('full read-only 512-person slice never manufactures an initial job or a seeker',async t=>{
 const f=fixture(t);f.sql.exec('PRAGMA query_only=ON');
 const r=await f.read(query(1,512));assert.ok(r.ok,r.code);
 assert.equal(r.rows.length,512);assert.ok(r.rows.some(x=>x.initialOccupation.status==='model-employed'));
 assert.ok(r.rows.every(x=>x.currentOccupation===null));assert.deepEqual(r.workers,[]);assert.deepEqual(r.seekers,[]);
});

test('a model role alone allows a verified applicant, never an unversioned or stale intent',async t=>{
 const f=fixture(t);await f.member(1);
 const r=await f.read();
 assert.equal(r.rows[0].initialOccupation.status,'model-employed');assert.equal(r.rows[0].initialOccupation.actualAssignment,false);
 assert.deepEqual(r.seekers.map(x=>x.ordinal),[1]);
 for(const revision of [undefined,r.rows[0].memberRevision-1]){
  const v=await f.read(query(),{readApplicantState:p=>({...f.deps.readApplicantState(p),memberRevision:revision})});
  assert.equal(v.rows[0].status,'intent-unverified');assert.deepEqual(v.seekers,[]);
 }
});

test('expired selection is for owner recovery, and never replaces an appointment',async t=>{
 const f=fixture(t);await f.member(1);
 f.sql.prepare("INSERT INTO world63_formal_job_choice_receipts VALUES(?,?,1,?,1,'old','candidate-selected',?)")
  .run(epochId,epochAt,await generatedFormalCidProposal({...scope,ordinal:1}),worldMs-1);
 assert.equal((await f.read()).rows[0].status,'selection-recovery-required');
 await f.event(1,'appointment',appointment);
 const r=await f.read();assert.equal(r.rows[0].status,'already-employed');assert.equal(r.workers.length,1);
 await f.event(1,'leave',{assignmentId:appointment.assignmentId});
 const v=await f.read();assert.equal(v.rows[0].status,'selection-recovery-required');assert.deepEqual(v.seekers,[]);
});

test('review exclusivity follows both unique keys across campaigns and missing ledger only blocks hiring',async t=>{
 const f=fixture(t);for(let i=1;i<=3;i++)await f.member(i);
 // A conflicting ordinal/CID pair must quarantine both keys, not every neighbour.
 holdReview(f.sql,scope,{ordinal:1,cid:await generatedFormalCidProposal({...scope,ordinal:2})});
 f.sql.exec('PRAGMA query_only=ON');
 const r=await f.read(query(1,3));assert.deepEqual(r.rows.map(x=>x.status),['review-pending','review-pending','seeking']);
 assert.deepEqual(r.seekers.map(x=>x.ordinal),[3]);assert.deepEqual(r.workers,[]);
 f.sql.exec('PRAGMA query_only=OFF');await f.event(1,'appointment',appointment);
 assert.equal((await f.read()).rows[0].status,'already-employed');
 f.sql.exec('DROP TABLE formal_employment_review_proposal');
 const v=await f.read(query(1,3));assert.deepEqual(v.rows.map(x=>x.status),['already-employed','selection-unverified','selection-unverified']);
 assert.equal(v.workers.length,1);assert.deepEqual(v.seekers,[]);
});
