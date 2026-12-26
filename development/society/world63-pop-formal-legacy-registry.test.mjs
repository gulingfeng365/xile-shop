import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {legacyNpcRegistryAuthority as auth,registerLegacyNpcFromFormalSource,readLegacyNpcRegistryIdentity,readLegacyNpcRegistryCounts,parseApprovedLegacyNpcScope,world63LegacyNpcRegistration} from './world63-pop-formal-legacy-registry.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {formalPopDurableAuthority,formalPopAdmissionProofDescriptor,materializeFormalPopMember,formalPopEventProofDescriptor,appendFormalPopEvent} from './world63-pop-formal-durable.mjs';
const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7,now=epochAt+100000,stamp={epochId,epochAt};
const schema=readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8');
const scope=Object.freeze({...stamp,firstIndex:0,lastIndex:4094,approvalId:'fixture-owner-approved',allowInitialGeneration:true,initialGenerationApprovalReceipt:'approved-init-only-fixture'});
const q=(index,requestId='req-'+index)=>({index,expectedWorldVersion:worldVersion,requestId});
function fixture(t,n=16){
 const dir=mkdtempSync(join(tmpdir(),'formal-legacy-')),file=join(dir,'pop.sqlite');let db=new DatabaseSync(file);
 t.after(()=>{try{db.close()}catch{}rmSync(dir,{recursive:true,force:true})});
 db.exec(`PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));INSERT INTO users VALUES('fixture-owner'),('fixture-member');
 INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,${epochAt});`);
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({now,format:2}));
 const put=(kind,id,v,rev=7)=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,?,?)').run(kind,String(id),rev,JSON.stringify(v));
 const ins=db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)');db.exec('BEGIN');
 for(let i=0;i<Math.ceil(n/5);i++)ins.run('firms',String(i),7,JSON.stringify({city:i<756?Math.floor(i/12):2,sector:i<756?i%12:4,open:true,sealed:false}));
 for(let i=0;i<n;i++)ins.run('npcs',String(i),7,JSON.stringify({funds:123,activity:'待命',...(i===1?{cid:'old-npc-cid',generation:5}:{})}));
 db.exec('COMMIT');db.exec(schema);db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 let beforeBatch=null,lose=false;
 const bridge={prepare(sql){return {bind(...a){return {first:()=>db.prepare(sql).get(...a),run:()=>db.prepare(sql).run(...a),sql,a}}}},
 batch(stmts){const fn=beforeBatch;beforeBatch=null;fn?.();db.exec('BEGIN IMMEDIATE');try{for(const s of stmts)s.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}if(lose){lose=false;throw Error('lost response after actual transaction')}return stmts.map(()=>({success:true}))}};
 const register=(x=q(0),pol=scope,actor='fixture-owner')=>registerLegacyNpcFromFormalSource(bridge,x,pol,actor,auth);
 return {get db(){return db},bridge,register,put,beforeBatch:fn=>{beforeBatch=fn},lose:()=>{lose=true},restart(){db.close();db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON')}};
}
test('formal-shape legacy mapping: official immutable row key, existing CID/gen preserved, missing gen requires explicit approval, source JSON never touched',async t=>{
 const f=fixture(t),before=f.db.prepare('SELECT sum(length(body)) n FROM society_entities').get().n;
 assert.equal((await f.register(q(0),{...scope,allowInitialGeneration:false})).ok,false);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs').get().n,0);
 const old=await f.register(q(1));assert.equal(old.ok,true,old.code);assert.equal(old.identity.registeredCid,'old-npc-cid');assert.equal(old.identity.registeredGeneration,5);
 const a=await f.register(q(0));assert.equal(a.ok,true,a.code);assert.equal(a.identity.registeredGeneration,1);assert.equal(a.identity.membershipOrdinal,null);
 assert.equal((await f.register(q(0))).replayed,true);assert.equal((await f.register(q(0,'different-request'))).alreadyRegistered,true);
 assert.equal((await f.register(q(2,'req-0'))).ok,false);
 assert.equal((await f.register(q(32))).ok,false);
 assert.equal((await f.register(q(4094))).ok,false);
 assert.equal(f.db.prepare('SELECT sum(length(body)) n FROM society_entities').get().n,before);
 assert.deepEqual(JSON.parse(f.db.prepare("SELECT body FROM society_entities WHERE kind='npcs' AND entity_id='0'").get().body),{funds:123,activity:'待命'});
 f.restart();const r=await readLegacyNpcRegistryIdentity(f.bridge,{...stamp,index:0},auth);assert.equal(r.registeredCid,a.identity.registeredCid);assert.equal(r.registeredGeneration,1);
 f.put('npcs',0,{funds:999,activity:'走路'},8);assert.equal((await readLegacyNpcRegistryIdentity(f.bridge,{...stamp,index:0},auth)).registeredCid,a.identity.registeredCid);
 const counts=await readLegacyNpcRegistryCounts(f.bridge,stamp,auth);assert.equal(counts.mapped,2);assert.equal(counts.currentlyVerified,2);assert.equal(counts.unverifiedSourceRecords,14);assert.equal(counts.addedPopulation,0);
});
test('same row concurrency, source revision race, duplicate CID and ambiguous commit rollback/recovery',async t=>{
 const f=fixture(t);f.beforeBatch(()=>f.put('npcs',0,{funds:123},8));
 assert.equal((await f.register(q(0))).ok,false);assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs').get().n,0);
 f.lose();const a=await f.register(q(2));assert.equal(a.ok,true);assert.equal(a.receiptRecovered,true);assert.equal(a.writes,null);
 const both=await Promise.all([f.register(q(3,'concurrent-a')),f.register(q(3,'concurrent-b'))]);assert.equal(both.filter(x=>x.ok).length,2);
 assert.equal(both[0].identity.registeredCid,both[1].identity.registeredCid);assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_legacy_identity').get().n,2);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs').get().n,2);
 f.put('npcs',4,{cid:'duplicate-cid',generation:1});f.put('npcs',5,{cid:'duplicate-cid',generation:1});assert.equal((await f.register(q(4))).ok,false);
 f.put('npcs',2,{cid:'different-life-cid',generation:2});assert.equal(await readLegacyNpcRegistryIdentity(f.bridge,{...stamp,index:2},auth),null);
 assert.equal((await f.register(q(2,'dont-overwrite'))).ok,false);
});
test('actual owner-gated selection and proof issuer: no client CID/gen, exact scope, original source records unchanged',async t=>{
 const f=fixture(t),env={XILE_DB:f.bridge,XILE_OWNER_UID:'fixture-owner',WORLD63_POP_LEGACY_ROLLOUT:'owner-approved-legacy-source-v1',WORLD63_POP_LEGACY_SCOPE:JSON.stringify({...scope,lastIndex:5})};
 const authorize=async req=>req.headers.get('x-fixture-owner')==='yes'?'fixture-owner':'fixture-member';const path='https://fixture.invalid/api/world/world63/pop-legacy-register';
 const req=(body,owner=true,origin='https://fixture.invalid',customEnv=env)=>world63LegacyNpcRegistration(new Request(path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63','Origin':origin,'content-type':'application/json',...(owner?{'x-fixture-owner':'yes'}:{})},...(body?{body:JSON.stringify(body)}:{})}),customEnv,authorize);
 const payload={requestId:'batch-one',firstIndex:0,lastIndex:2,expectedWorldVersion:7};
 assert.equal((await req(payload,false)).status,403);assert.equal((await req(payload,true,'https://evil.invalid')).status,403);
 assert.equal((await req({...payload,cid:'client-injected'})).status,400);assert.equal((await req({...payload,lastIndex:6})).status,400);
 assert.equal((await req(payload,true,'https://fixture.invalid',{...env,WORLD63_POP_LEGACY_ROLLOUT:null})).status,404);
 const r=await req(payload);assert.equal(r.status,200);const out=await r.json();assert.equal(out.successful,3);assert.equal(out.addedPopulation,0);assert.equal(out.coverage.currentlyVerified,3);
 const retry=await (await req(payload)).json();assert.equal(retry.items.every(x=>x.replayed),true);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs').get().n,3);assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs WHERE operator_uid=?').get('fixture-owner').n,3);
 assert.equal((await req(null,false)).status,403);
});
test('separate real ordinal-membership proof connects mapped NPC to formal sparse durable event ledger, no source JSON change',async t=>{
 const f=fixture(t),a=await f.register(q(2));assert.ok(a.ok);
 const ordinal=25000000,base=resolveGeneratedPopulation(ordinal,stamp),identity=a.identity;
 const req={...stamp,ordinal,populationReference:base.populationReference,sourceKind:'legacy-npc',sourceKey:'2',sourceRevision:7,cid:identity.registeredCid,generation:identity.registeredGeneration,worldVersion,requestId:'separate-ordinal-claim',proofId:'membership-proof'};
 const writeProof=p=>f.db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain);
 assert.equal((await materializeFormalPopMember(f.bridge,req,formalPopDurableAuthority)).ok,false);
 writeProof(await formalPopAdmissionProofDescriptor(req,formalPopDurableAuthority));
 const out=await materializeFormalPopMember(f.bridge,req,formalPopDurableAuthority);assert.equal(out.ok,true,out.code);assert.equal(out.member.registeredCid,identity.registeredCid);assert.equal(out.member.ordinal,ordinal);
 const ev={...stamp,ordinal,populationReference:base.populationReference,cid:identity.registeredCid,generation:1,worldVersion,worldMs:epochAt+1,expectedRevision:1,requestId:'event-1',proofId:'employment-proof',type:'appointment',data:{employerId:'actual-employer',sector:0,roleKey:'base:1',assignmentId:'a1'}};
 writeProof(await formalPopEventProofDescriptor(ev,formalPopDurableAuthority));assert.equal((await appendFormalPopEvent(f.bridge,ev,formalPopDurableAuthority)).ok,true);
 assert.equal(f.db.prepare("SELECT json_extract(body,'$.cid') cid FROM society_entities WHERE kind='npcs' AND entity_id='2'").get().cid,null);
});


// Real repository owner entry and signed session fixture, not the injectable
// callback alone. Both actor permissions and scope are server-controlled.
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
test('actual owner entry signed session + server XILE_OWNER_UID, exact source selector, original NPC row immutable',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const db=env.db,owner=await guest(db),member=await guest(db);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 const state=create(now);state.labour={};state.seeking={};act(state,owner.id,{type:'shop',firm:6,price:18});Object.assign(state.people[owner.id],{cid:'owner-fixture-cid',generation:2});env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 db.exec(schema);db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const normalBatch=env.XILE_DB.batch;env.XILE_DB.batch=stmts=>{normalBatch(stmts);return stmts.map(()=>({success:true}))};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:owner.id,
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1,rate:50,revision:2})},WORLD63_POP_LEGACY_ROLLOUT:'owner-approved-legacy-source-v1',WORLD63_POP_LEGACY_SCOPE:JSON.stringify({...scope,lastIndex:5})});
 const app=world63OwnerEntry({}),url='https://fixture.invalid/api/world/world63/pop-legacy-register',p={requestId:'signed-batch',firstIndex:0,lastIndex:5,expectedWorldVersion:7};
 const req=(body,token)=>app.fetch(new Request(url,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63','Origin':'https://fixture.invalid','content-type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
 const before=db.prepare("SELECT body FROM society_entities WHERE kind='npcs' AND entity_id='0'").get().body;
 assert.equal((await req(p,member.token)).status,403);assert.equal((await req(p,null)).status,401);
 const getPage=token=>app.fetch(new Request(url,{headers:{Accept:'text/html',...(token?{Cookie:'__Host-xile_session='+token}:{})}}),env);
 assert.equal((await getPage(member.token)).status,403);assert.equal((await getPage(null)).status,401);
 const page=await getPage(owner.token);assert.equal(page.status,200);assert.match(page.headers.get('content-type'),/text\/html/);
 assert.match(page.headers.get('content-security-policy'),/script-src 'nonce-/);const html=await page.text();
 assert.match(html,/登记批准范围内的现有NPC/);assert.match(html,/来源编号 0–5/);assert.match(html,/当前版本：<\/strong>7/);assert.match(html,/method:'POST'/);
 assert.equal(db.prepare('SELECT count(*) n FROM society_pop_legacy_identity').get().n,0);
 
 const r=await req(p,owner.token);assert.equal(r.status,200);const data=await r.json();assert.equal(data.successful,6,JSON.stringify(data));assert.equal(data.coverage.sourceRecords,3780);assert.equal(data.coverage.currentlyVerified,6);assert.ok(data.items.every(x=>!Object.hasOwn(x,'identity')));assert.doesNotMatch(JSON.stringify(data),/npc-cid-/);
 assert.equal(db.prepare("SELECT body FROM society_entities WHERE kind='npcs' AND entity_id='0'").get().body,before);
 assert.equal(db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs WHERE operator_uid=?').get(owner.id).n,6);
 assert.equal((await (await req(p,owner.token)).json()).items.every(x=>x.replayed),true);
 const read=await app.fetch(new Request('https://fixture.invalid/api/world/world63/society?feed=occupation-formal',{headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+owner.token}}),env);
 assert.equal(read.status,200);const formal=(await read.json()).formalPopulationRegistry.formal;
 assert.equal(formal.legacyRegistry.currentlyVerified,6);assert.equal(formal.knownUniqueCivilIdentity,1);assert.equal(formal.npcs.verifiedCivilIdentity,0);assert.equal(formal.legacyRegistry.addedPopulation,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_pop_legacy_identity WHERE approval_id=?').get(scope.approvalId).n,6);

});
test('819-unit/4095 NPC-shaped fixture: small batch from far ends and city boundaries, original source count 4095; no array population expansion',async t=>{
 const f=fixture(t,4095), before=f.db.prepare("SELECT sum(length(body)) n FROM society_entities WHERE kind='npcs'").get().n;
 const ids=[0,1,31,33,59,60,3779,3780,4093,4094],results=[];
 for(const i of ids){const r=await f.register(q(i));assert.equal(r.ok,true,r.code);results.push(r.identity.registeredCid)}
 assert.equal(new Set(results).size,ids.length);const counts=await readLegacyNpcRegistryCounts(f.bridge,stamp,auth);
 assert.deepEqual(counts,{sourceRecords:4095,mapped:10,currentlyVerified:10,unverifiedSourceRecords:4085,registeredPopulationTotal:null,addedPopulation:0});
 assert.equal(f.db.prepare("SELECT sum(length(body)) n FROM society_entities WHERE kind='npcs'").get().n,before);
 assert.equal(f.db.prepare('SELECT count(*) n FROM society_pop_members').get().n,0);
});

