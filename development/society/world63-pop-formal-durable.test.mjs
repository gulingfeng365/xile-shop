import {test} from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {mkdtempSync,rmSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority as auth,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,formalPopEventProofDescriptor,
 materializeFormalPopMember,appendFormalPopEvent,readFormalPopMember,readFormalPopDurableCounts} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,now=epochAt+10000000,worldVersion=7,stamp={epochId,epochAt};
const schema=readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8');
const digest='44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6';
const ref=ordinal=>resolveGeneratedPopulation(ordinal,stamp).populationReference;
function createFixture(t){
 const path=mkdtempSync(join(tmpdir(),'formal-pop-durable-')),file=join(path,'state.sqlite');let db=new DatabaseSync(file);
 t.after(()=>{try{db.close()}catch{}rmSync(path,{recursive:true,force:true})});
 db.exec(`PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE wallet_canary(n INTEGER);INSERT INTO wallet_canary VALUES(999);
 INSERT INTO users VALUES('existing-player');INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,${epochAt});`);
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({now,format:2}));
 const put=(kind,id,v,rev=7)=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)').run(kind,id,rev,JSON.stringify(v));
 put('npcs','11',{cid:'old-civic-cid',generation:5,activity:'待命',funds:123});put('npcs','12',{activity:'待命'});
 put('people','existing-player',{cid:'old-player-cid',generation:3,bag:{item:2}});
 db.exec(schema);
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,digest);
 let onRun=null;
 function bridge(){return {prepare(sql){return {bind(...args){return {first:()=>db.prepare(sql).get(...args),run(){const fn=onRun;onRun=null;fn?.(sql);return db.prepare(sql).run(...args)}}}}}}}
 const proof=(p)=>{assert.ok(p);db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);};
 const admit=async q=>{proof(await formalPopAdmissionProofDescriptor(q,auth));return materializeFormalPopMember(bridge(),q,auth)};
 const event=async q=>{proof(await formalPopEventProofDescriptor(q,auth));return appendFormalPopEvent(bridge(),q,auth)};
 const old={...stamp,ordinal:25000000,populationReference:ref(25000000),sourceKind:'legacy-npc',sourceKey:'11',sourceRevision:7,cid:'old-civic-cid',generation:5,worldVersion,requestId:'admit-one',proofId:'civil-proof-one'};
 const ev=(n,type,data,fields={})=>({...stamp,ordinal:old.ordinal,populationReference:old.populationReference,cid:old.cid,generation:old.generation,worldVersion,worldMs:epochAt+n,expectedRevision:n,requestId:'event-'+n,proofId:'proof-'+n,type,data,...fields});
 return {get db(){return db},bridge,proof,admit,event,old,ev,put,restart(){db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON')},beforeRun:f=>{onRun=f}};
}
test('native SQLite persistent member: old CID/generation preserved, real source proof required, no duplicate ordinals/CIDs/source rows',async t=>{
 const f=createFixture(t),q=f.old;
 assert.equal((await materializeFormalPopMember(f.bridge(),q)).ok,false);
 assert.equal((await materializeFormalPopMember(f.bridge(),q,auth)).ok,false);
 const a=await f.admit(q);assert.equal(a.ok,true,a.code);assert.equal(a.member.registeredCid,q.cid);assert.equal(a.member.registeredGeneration,5);
 assert.equal(a.member.populationReference,q.populationReference);assert.equal(a.member.current.occupation,null);assert.equal(a.member.sourceKind,'legacy-npc');
 const replay=await materializeFormalPopMember(f.bridge(),q,auth);assert.equal(replay.replayed,true);assert.equal(replay.writes,0);
 assert.equal((await materializeFormalPopMember(f.bridge(),{...q,generation:6},auth)).ok,false);
 const other={...q,ordinal:12,populationReference:ref(12),requestId:'other-admit',proofId:'other-proof'};
 assert.equal((await f.admit(other)).ok,false);
 const missing={...q,ordinal:12,populationReference:ref(12),sourceKey:'12',cid:'invented-cid',requestId:'missing',proofId:'missing-proof'};
 assert.equal((await f.admit(missing)).ok,false);
 const player={...q,ordinal:1,populationReference:ref(1),sourceKind:'player',sourceKey:'existing-player',cid:'old-player-cid',generation:3,requestId:'player-admit',proofId:'player-proof'};
 assert.equal((await f.admit(player)).ok,true);
 let generated={...q,ordinal:2,populationReference:ref(2),sourceKind:'generated-npc',sourceKey:ref(2),sourceRevision:0,generation:1,requestId:'gen-admit',proofId:'gen-proof'};
 generated.cid=await generatedFormalCidProposal(generated);assert.equal((await f.admit(generated)).ok,true);
 assert.deepEqual(await readFormalPopDurableCounts(f.bridge(),stamp,auth),{population:25000000,materialized:3,unmaterialized:24999997,generatedMaterialized:1,existingMaterialized:2,events:0,addedPopulation:0});
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_entities').get().n,3);assert.equal(f.db.prepare('SELECT n FROM wallet_canary').get().n,999);
 const old=JSON.parse(f.db.prepare("SELECT body FROM society_entities WHERE kind='npcs' AND entity_id='11'").get().body);assert.equal(old.funds,123);assert.equal(old.cid,'old-civic-cid');
 f.restart();assert.equal((await readFormalPopMember(f.bridge(),q,auth)).registeredGeneration,5);
 assert.equal((await readFormalPopMember(f.bridge(),generated,auth)).registeredCid,generated.cid);
});
test('durable events: receipt/CAS same permanent ID across household, residence, appointment and life state; replay exact; restart restores',async t=>{
 const f=createFixture(t),q=f.old;assert.ok((await f.admit(q)).ok);
 const events=[
 f.ev(1,'residence',{district:'YD-XL-XLC-YX',homeId:'actual-home-1'}),
 f.ev(2,'household',{householdId:'actual-household-1'}),
 f.ev(3,'appointment',{employerId:'municipal-unit-1',sector:0,roleKey:'base:1',assignmentId:'a-1'}),
 f.ev(4,'attendance',{assignmentId:'a-1',siteId:'formal-counter',duty:'on-duty'}),
 f.ev(5,'life-state',{lifeState:'incapacitated',age:43}),
 f.ev(6,'life-state',{lifeState:'recovering',age:43}),
 f.ev(7,'leave',{assignmentId:'a-1'}),
 f.ev(8,'appointment',{employerId:'clinic-1',sector:4,roleKey:'base:0',assignmentId:'a-2'})];
 for(const ev of events){const a=await f.event(ev);assert.equal(a.ok,true,a.code);assert.equal(a.member.populationReference,q.populationReference);assert.equal(a.member.registeredCid,q.cid);assert.equal(a.member.registeredGeneration,q.generation);
  if(ev.type==='attendance'){assert.equal(a.member.current.attendance.proofReceipt,ev.proofId);assert.equal(a.member.current.attendance.revision,5)}
  if(ev.data.lifeState==='incapacitated')assert.equal(a.member.current.attendance,null);
 }
 assert.equal((await appendFormalPopEvent(f.bridge(),events[3],auth)).replayed,true);
 assert.equal((await appendFormalPopEvent(f.bridge(),{...events[3],data:{...events[3].data,siteId:'wrong'}},auth)).ok,false);
 f.restart();const m=await readFormalPopMember(f.bridge(),q,auth);assert.equal(m.overlayRevision,9);assert.equal(m.current.district,'YD-XL-XLC-YX');assert.equal(m.current.household,'actual-household-1');assert.equal(m.current.occupation.sector,4);assert.equal(m.current.lifeState,'recovering');assert.equal(m.current.age,43);
 assert.equal((await readFormalPopDurableCounts(f.bridge(),stamp,auth)).events,8);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_authority_proofs WHERE consumed_request IS NOT NULL').get().n,9);
 assert.equal(await formalPopEventProofDescriptor(f.ev(9,'life-state',{lifeState:'deceased',age:43}),auth),null);
 assert.equal((await f.event(f.ev(9,'appointment',{employerId:'duplicate',sector:2,roleKey:'base:0',assignmentId:'duplicate'}))).ok,false);
 assert.equal((await readFormalPopMember(f.bridge(),q,auth)).overlayRevision,9);
});
test('competing/stale proof and source race fail atomically; no consumed failed proof or new event',async t=>{
 const f=createFixture(t),q=f.old;assert.ok((await f.admit(q)).ok);
 const a=f.ev(1,'residence',{district:'YD-XL-XLC-YX',homeId:'actual-home'}),b=f.ev(1,'household',{householdId:'other'},{requestId:'b',proofId:'pb'});
 f.proof(await formalPopEventProofDescriptor(a,auth));f.proof(await formalPopEventProofDescriptor(b,auth));
 assert.ok((await appendFormalPopEvent(f.bridge(),a,auth)).ok);
 assert.equal((await appendFormalPopEvent(f.bridge(),b,auth)).ok,false);
 const c=f.ev(2,'household',{householdId:'other'});f.proof(await formalPopEventProofDescriptor(c,auth));
 f.beforeRun(()=>f.db.prepare('UPDATE society_world SET version=8 WHERE singleton=1').run());
 assert.equal((await appendFormalPopEvent(f.bridge(),c,auth)).ok,false);assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_events').get().n,1);
 assert.equal(f.db.prepare("SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id='pb'").get().consumed_request,null);
 assert.equal(f.db.prepare("SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id='proof-2'").get().consumed_request,null);
 f.db.prepare('UPDATE society_world SET version=7 WHERE singleton=1').run();
 f.beforeRun(()=>f.put('npcs','11',{cid:'new-life',generation:6},7));
 assert.equal((await appendFormalPopEvent(f.bridge(),c,auth)).ok,false);assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_events').get().n,1);
 assert.equal(await readFormalPopMember(f.bridge(),q,auth),null);
});


test('lost response after transaction commit is recovered by exact durable receipt, never duplicated; materialized counters audited',async t=>{
 const f=createFixture(t),q=f.old;
 let lose=true;const bridge={prepare(sql){const base=f.bridge().prepare(sql);return {bind(...args){const b=base.bind(...args);return {first:()=>b.first(),run(){const r=b.run();if(lose&&sql.startsWith('INSERT INTO society_pop_')){lose=false;throw Error('fixture lost response after commit')}return r}}}}}};
 f.proof(await formalPopAdmissionProofDescriptor(q,auth));const a=await materializeFormalPopMember(bridge,q,auth);
 assert.equal(a.ok,true);assert.equal(a.receiptRecovered,true);assert.equal(a.writes,null);
 lose=true;const ev=f.ev(1,'residence',{district:'YD-XL-XLC-YX',homeId:'actual-home'});
 f.proof(await formalPopEventProofDescriptor(ev,auth));const b=await appendFormalPopEvent(bridge,ev,auth);
 assert.equal(b.ok,true);assert.equal(b.receiptRecovered,true);assert.equal(b.revision,2);assert.equal(b.writes,null);
 assert.equal((await appendFormalPopEvent(bridge,ev,auth)).writes,0);
 const counts=await readFormalPopDurableCounts(f.bridge(),stamp,auth);assert.equal(counts.materialized,1);assert.equal(counts.events,1);
 assert.equal(counts.events,f.db.prepare('SELECT count(*) n FROM society_pop_events').get().n);assert.equal(counts.materialized,f.db.prepare('SELECT count(*) n FROM society_pop_members').get().n);
});
