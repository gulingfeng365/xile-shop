import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority as A,generatedFormalCidProposal,formalPopEventProofDescriptor,appendFormalPopEvent,readFormalPopMember,prepareFormalPopEventCommit} from './world63-pop-formal-durable.mjs';
import {issueFormalEntryEvent,formalEntryEmployerAuthority as E} from './world63-formal-entry-employer-owner.mjs';
const actual=JSON.parse(readFileSync(new URL('./evidence/appointment-r602-actual-ddl.json',import.meta.url),'utf8'));
const actorDDL=JSON.parse(readFileSync(new URL('./evidence/appointment-r602-actor-ddl.json',import.meta.url),'utf8'));
const epochId='national-initial-world.formal.v2',epochAt=1800000000000,ordinal=46,worldMs=epochAt+1000,version=4681;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=x=>createHash('sha256').update(canonical(x)).digest('hex');
async function fixture(t){
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:"export default {fetch(){return new Response('isolated appointment fixture only')}}",d1Databases:{DB:'formal-appointment-r602-fixture'}});t.after(()=>mf.dispose());const db=await mf.getD1Database('DB'),run=(sql,...a)=>db.prepare(sql).bind(...a).run(),get=(sql,...a)=>db.prepare(sql).bind(...a).first();
 // Exact real table/view definitions from sqlite_master, no production records.
 for(const x of [...actual.filter(x=>x.type==='table'||x.type==='view'),...actorDDL])await run(x.sql);
 const scope={epochId,epochAt,ordinal},base=resolveGeneratedPopulation(ordinal,scope),cid=await generatedFormalCidProposal(scope),current={district:null,occupation:null,household:null,age:30,attendance:null,ownership:null,lifeState:'active',reason:'formal-materialized-event-overlay'},stateHash=hash(current);
 const addEvent=(args)=>run('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',...args);
 await run('INSERT INTO society_world VALUES(1,?,?)',version,JSON.stringify({format:2,now:worldMs}));
 await run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epochId,'initial-national-world',0,2,epochAt);
 await run('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)',epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,1,1,1);
 await run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',epochId,epochAt,ordinal,base.populationReference,'generated-npc',base.populationReference,0,cid,1,'fixture-admission','fixture-admission-proof','1'.repeat(64),version-1,2,canonical(current),stateHash,worldMs-1,'fixture-life-event');
 await addEvent([epochId,epochAt,ordinal,cid,1,'fixture-life-event','fixture-life-proof','life-state',version-1,worldMs-1,1,2,'{}','2'.repeat(64),'3'.repeat(64),canonical(current),stateHash]);
 // Actual existing BEFORE/AFTER event and current_json/identity update guards,
 // including the newer housing guard; insert-only admission guards are not
 // invoked by an event update, so fixture seed is deliberately pre-installed.
 for(const x of actual.filter(x=>['society_pop_event_guard','society_pop_event_commit','society_pop_generated_member_identity_immutable','world63_residential_pop_address_update_guard_v1'].includes(x.name)))await run(x.sql);
 const q={...scope,populationReference:base.populationReference,cid,generation:1,requestId:'fixture-appointment',proofId:'fixture-appointment-proof',expectedRevision:2,worldVersion:version,worldMs,type:'appointment',data:{employerId:'fixture-firm',sector:6,roleKey:'base:0',assignmentId:'fixture-assignment'}};
 const d=await formalPopEventProofDescriptor(q,A);assert.ok(d);
 await run('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)',d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain);
 assert.equal((await readFormalPopMember(db,q,A)).overlayRevision,2);
 const firmKey='402',firmBody=JSON.stringify({name:'fixture-shop',cash:100,stock:5,staff:[]}),scopeHash='7'.repeat(64),postId='fixture-post',actorId='fixture-actor',selected='fixture-selected',start=worldMs+100,end=start+14400000,employerId='fixture-firm',siteId='fixture-site',assignmentId='fixture-assignment';
 await run("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('firms',?,?,?)",firmKey,version,firmBody);
 await run('INSERT INTO world63_formal_entry_actor_decisions VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',scopeHash,epochId,epochAt,ordinal,cid,1,postId,version-1,worldMs-1,30,'fixture-manifest',12,actorId);
 await run(`INSERT INTO world63_formal_job_choice_receipts(epoch_id,epoch_at,request_id,ordinal,cid,generation,member_revision,admission_source,admission_approval,world_version,world_ms,firm_key,firm_revision,city,sector,role_index,role_key,employer_id,post_receipt,site_id,shift_start,shift_end,choice_receipt,choice,outcome,wage_quote,observed_cash,qualification_receipt,worksite_receipt,budget_receipt,payload_hash)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,epochId,epochAt,selected,ordinal,cid,1,2,'first-batch-range-v1','fixture-approved',version-1,worldMs-1,firmKey,version-1,33,6,0,'base:0',employerId,postId,siteId,start,end,'fixture-choice-proof','apply','candidate-selected',12,100,'fixture-qual','fixture-worksite','fixture-budget','8'.repeat(64));
 const p={x:{epochId,epochAt},j:{ordinal,firmKey,shiftStart:start,shiftEnd:end},scopeHash},c={actorId,postId,h:{version},w:{now:worldMs},frow:{revision:version,body:firmBody},job:{pay:12},employerId,station:{id:siteId},assignmentId},m=await readFormalPopMember(db,q,A),data={employerId,sector:6,roleKey:'base:0',assignmentId};
 const errors=[];const wrapped={prepare(sql){const p=db.prepare(sql);return {bind(...a){const z=p.bind(...a);return {first:()=>z.first(),all:()=>z.all(),run:async()=>{try{return await z.run()}catch(e){errors.push({sql:sql.includes('INSERT INTO society_pop_events')?'event-insert':'other',message:String(e?.message),cause:String(e?.cause?.message??'')});throw e}}}}}},batch:a=>db.batch(a)};
 return {db,run,get,q,d,wrapped,errors,stateHash,p,c,m,data,selected,firmKey,firmBody}
}
test('actual Workerd R602 appointment same world version with housing guard',async t=>{
 const f=await fixture(t);const r=await appendFormalPopEvent(f.wrapped,f.q,A),m=await f.get('SELECT revision, json_extract(current_json,\'$.occupation.roleKey\') role FROM society_pop_members WHERE ordinal=46'),count=await f.get("SELECT count(*) n FROM society_pop_events WHERE event_type='appointment'");t.diagnostic(JSON.stringify({sameWorldVersion:true,result:r.ok,code:r.code??null,errors:f.errors,memberRevision:m.revision,occupation:m.role,appointmentRows:count.n}));
 assert.equal(r.ok,true,JSON.stringify(f.errors));assert.equal(m.revision,3);assert.equal(m.role,'base:0');assert.equal(count.n,1)
});
test('actual Workerd R602 appointment with real world version advanced after proof rejects',async t=>{
 const f=await fixture(t);await f.run('UPDATE society_world SET version=? WHERE singleton=1',version+1);const r=await appendFormalPopEvent(f.wrapped,f.q,A),m=await f.get('SELECT revision FROM society_pop_members WHERE ordinal=46'),count=await f.get("SELECT count(*) n FROM society_pop_events WHERE event_type='appointment'");t.diagnostic(JSON.stringify({worldVersionAdvanced:true,result:r.ok,code:r.code??null,errors:f.errors,memberRevision:m.revision,appointmentRows:count.n}));
 assert.equal(r.ok,false);assert.equal(m.revision,2);assert.equal(count.n,0)
});

const H=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
async function seedOldProof(f,oldVersion){
 const ev={...f.q,requestId:'appointment:'+H([f.c.actorId,f.selected]),worldVersion:oldVersion};ev.proofId='entry-proof:'+H([ev.requestId,oldVersion,2]);const d=await formalPopEventProofDescriptor(ev,A);assert.ok(d);await f.run('INSERT INTO society_pop_authority_proofs VALUES(?,?,?,?,?,?,?,?,?,?,?,NULL)',d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain);return d
}
const count=async(f,sql,...a)=>(await f.get(sql,...a)).n;
const appointmentCount=f=>count(f,"SELECT count(*) n FROM society_pop_events WHERE event_type='appointment'");
const proofCount=f=>count(f,"SELECT count(*) n FROM society_pop_authority_proofs WHERE proof_id LIKE 'entry-proof:%'");
const runAtomic=(f,db=f.db,authority=E)=>issueFormalEntryEvent({XILE_DB:db},f.p,f.c,f.m,'appointment',f.data,f.selected,authority);
test('actual Workerd atomic proof + canonical event succeeds, old proof stays unconsumed, replay unique',async t=>{
 const f=await fixture(t),old=await seedOldProof(f,version-1);const p=await prepareFormalPopEventCommit({...f.q},f.m,A);assert.ok(p);assert.equal(await prepareFormalPopEventCommit({...f.q},f.m,Symbol()),null);assert.equal(await prepareFormalPopEventCommit({...f.q},{...f.m,overlayRevision:3},A),null);
 assert.equal((await runAtomic(f,f.db,Symbol())).ok,false);assert.equal(await appointmentCount(f),0);
 const r=await runAtomic(f);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(await appointmentCount(f),1);assert.equal((await f.get('SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id=?',old.proofId)).consumed_request,null);assert.equal(await proofCount(f),2);
 const replay=await runAtomic(f);assert.equal(replay.ok,true);assert.equal(await appointmentCount(f),1);assert.equal(await proofCount(f),2);t.diagnostic(JSON.stringify({atomicSuccess:true,oldProofUnconsumed:true,replayUnique:true,authorityDenied:true}))
});
test('actual Workerd atomic world advance rolls back proof and event',async t=>{
 const f=await fixture(t),old=await seedOldProof(f,version-1);let calls=0;const raced={prepare:f.db.prepare.bind(f.db),batch:async stmts=>{calls++;await f.run('UPDATE society_world SET version=? WHERE singleton=1',version+1);return f.db.batch(stmts)}};
 const r=await runAtomic(f,raced);assert.equal(r.ok,false);assert.equal(calls,1);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);assert.equal((await f.get('SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id=?',old.proofId)).consumed_request,null);t.diagnostic(JSON.stringify({atomicWorldRace:true,newProofRows:0,appointmentRows:0,oldProofRetained:true}))
});
test('actual Workerd current proof cannot bypass changed firm body or missing selected contract',async t=>{
 const f=await fixture(t),prior=await seedOldProof(f,version);
 await f.run("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id=?",JSON.stringify({cash:1}),f.firmKey);
 const denied=await runAtomic(f);assert.equal(denied.ok,false);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);assert.equal((await f.get('SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id=?',prior.proofId)).consumed_request,null);
 await f.run("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id=?",f.firmBody,f.firmKey);
 await f.run('DELETE FROM world63_formal_job_choice_receipts WHERE request_id=?',f.selected);const noSelection=await runAtomic(f);assert.equal(noSelection.ok,false);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);t.diagnostic(JSON.stringify({storedCurrentProofCannotBypassFirm:true,selectionRequired:true,appointmentRows:0}))
});

test('actual Workerd selected stable identity/alias scope CAS and atomic appointment',async t=>{
 const f=await fixture(t),shape=JSON.parse(readFileSync(new URL('./evidence/selected-stable-r607-actual-ddl.json',import.meta.url),'utf8')),approval='fixture-approved',plan='a'.repeat(64),manifest='b'.repeat(64),district=f.m.baselineDistrict;
 const approvalDDL=readFileSync(new URL('./world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8').match(/CREATE TABLE IF NOT EXISTS society_pop_generated_approvals\([\s\S]*?\n\);/)[0];await f.run(approvalDDL);
 for(const name of ['society_pop_generated_policy','society_pop_generated_ranges','world63_c38_allocation_manifest','world63_c38_alias_index','world63_c38_allocation_revocations'])await f.run(shape.find(x=>x.name===name).sql);
 await f.run('INSERT INTO society_pop_generated_approvals VALUES(?,?,?,?,?,?,?,?,?)',epochId,epochAt,approval,'fixture',version-2,'{}',plan,'c'.repeat(64),1);
 await f.run('INSERT INTO society_pop_generated_policy VALUES(?,?,?,?,?,?,?,?,?)',epochId,epochAt,approval,'fixture',version-2,'{}',plan,600000,0);
 await f.run('INSERT INTO society_pop_generated_ranges VALUES(?,?,?,?,?,?)',epochId,epochAt,district,1,100,JSON.stringify([[1,100]]));
 await f.run('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',manifest,epochId,epochAt,'fixture-manifest-approval','fixture',version-2,'fixture-key','d'.repeat(64),'e'.repeat(128),plan,'f'.repeat(64),'1'.repeat(64),'{}','{}','{}',1);
 await f.run('INSERT INTO world63_c38_alias_index VALUES(?,?,?,?,?,?,?)',manifest,'PN000000046',46,f.m.registeredCid,46,1,district);
 f.c.selectedIdentityArgs=[district,epochId,epochAt,ordinal,f.m.registeredCid,f.m.overlayRevision,f.stateHash,approval,plan,manifest];
 await f.run("INSERT INTO society_entities VALUES('npcs','2010',?,?)",version,JSON.stringify({coverUntil:0}));f.c.selectedMapArgs=['2010',null,null,'$.routines.civic-2010',null,0];
 const old=await seedOldProof(f,version-1);await f.run('UPDATE society_world SET version=? WHERE singleton=1',version+1);f.c.h.version=version+1;
 // Revocation, current first-range membership and concrete identity collision
 // must deny despite immutable choice and a newer legitimate world version.
 await f.run('INSERT INTO world63_c38_allocation_revocations VALUES(?,?,?,?,?)',manifest,'fixture-revocation','fixture','fixture test',2);
 assert.equal((await runAtomic(f)).ok,false);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);
 await f.run('DELETE FROM world63_c38_allocation_revocations');
 await f.run('UPDATE society_pop_generated_ranges SET ranges_json=?',JSON.stringify([[1,45],[47,100]]));
 assert.equal((await runAtomic(f)).ok,false);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);
 await f.run('UPDATE society_pop_generated_ranges SET ranges_json=?',JSON.stringify([[1,100]]));
 await f.run("INSERT INTO society_entities VALUES('people','fixture-collision',?,?)",version,JSON.stringify({cid:f.m.registeredCid}));
 assert.equal((await runAtomic(f)).ok,false);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);
 await f.run("DELETE FROM society_entities WHERE kind='people' AND entity_id='fixture-collision'");
 await f.run("UPDATE society_world SET body=json_set(body,'$.works',json_object('changed',1)) WHERE singleton=1");assert.equal((await runAtomic(f)).ok,false);assert.equal(await appointmentCount(f),0);assert.equal(await proofCount(f),1);await f.run("UPDATE society_world SET body=json_remove(body,'$.works') WHERE singleton=1");
 assert.equal((await runAtomic(f)).ok,true);assert.equal(await appointmentCount(f),1);assert.equal(await proofCount(f),2);assert.equal((await f.get('SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id=?',old.proofId)).consumed_request,null);
 t.diagnostic(JSON.stringify({actualWorkerdStableSelected:true,advancedVersionUsed:true,revokedManifestDenied:true,actualRangeChangeDenied:true,cidCollisionDenied:true,mapChangedDenied:true,actualAppointment:1,oldProofUnconsumed:true,productionWrites:0}))
});

test('actual Workerd restored packed helper prepares canonical event and appends exact atomic rows',{skip:!process.env.ENTRY_PACKED_FIXTURE_DIR},async t=>{
 const f=await fixture(t),dir=process.env.ENTRY_PACKED_FIXTURE_DIR,loaded=await import(pathToFileURL(dir+'/generated-after.mjs').href),base=await import('./world63-pop-generated-index.mjs'),packed=loaded.createFormalGeneratedRangeRuntime(base);
 assert.equal(typeof packed.prepareFormalPopEventCommit,'function');
 const packedMember=await packed.readFormalPopMember(f.db,f.q,packed.formalPopDurableAuthority),q={...f.q,requestId:'packed-atomic-appointment',proofId:'packed-atomic-proof'};
 const actual=await packed.prepareFormalPopEventCommit(q,packedMember,packed.formalPopDurableAuthority),canonical=await prepareFormalPopEventCommit(q,f.m,A);assert.deepEqual(actual,canonical);assert.ok(actual);
 const d=actual.descriptor;await f.db.batch([f.db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(d.epochId,d.epochAt,d.proofId,d.kind,d.ordinal,d.cid,d.generation,d.expectedRevision,d.worldVersion,d.payloadHash,d.authorityDomain),f.db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(...actual.eventArgs)]);
 assert.equal(await appointmentCount(f),1);assert.equal((await packed.readFormalPopMember(f.db,q,packed.formalPopDurableAuthority)).current.occupation.roleKey,'base:0');assert.equal((await f.get('SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id=?',f.q.proofId)).consumed_request,null);assert.equal((await f.get('SELECT consumed_request FROM society_pop_authority_proofs WHERE proof_id=?',q.proofId)).consumed_request,'event:'+q.requestId);t.diagnostic(JSON.stringify({actualPackedHelperWorkerd:true,canonicalByteArgsEqual:true,actualAtomicAppointment:1,oldProofRetained:true,productionWrites:0}));
});
