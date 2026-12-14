import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {NPC_PARTY_MODEL,ISSUE_AXES,PARTY_SIGNALS,npcElectionPolicyWire} from './npc-party-election-scoring.mjs';
import {approvedNpcPartyClassification,bindNpcPolicyToOfficialChoices,createNpcPartyPolicyAuthority,npcPartyApprovalBytes,readNpcPartyFacts,scoreVerifiedNpcQueueChoice} from './official-npc-party-policy.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),hex=b=>Buffer.from(b).toString('hex');
const db0=new DatabaseSync(':memory:');
db0.exec("CREATE TABLE xile_chamber_contest(contest_id TEXT,frozen_world_ms INT,polls_open_ms INT); CREATE TABLE xile_chamber_ballot_seal(contest_id TEXT); CREATE TABLE xile_chamber_release_pin(contest_id TEXT,kind TEXT,digest TEXT); CREATE TABLE xile_chamber_national_release(contest_id TEXT,poll_clock TEXT,poll_open_ms INT); CREATE TABLE xile_chamber_contest_stop(contest_id TEXT); CREATE TABLE clock(world_ms INT,server_ms INT);INSERT INTO clock VALUES(1000,1000);CREATE VIEW xile_world_now AS SELECT * FROM clock;CREATE TABLE xile_chamber_active_party_registry(party_id TEXT,registered_world_ms INT); CREATE TABLE xile_game_party_application(application_id TEXT,form_json TEXT,manifesto TEXT,intent_digest TEXT); CREATE TABLE xile_game_party_application_decision(application_id TEXT,action TEXT,owner_uid TEXT,final_tags TEXT,decided_utc_ms INT);CREATE TABLE xile_game_party_archive(party_id TEXT,removed_world_ms INT)");
db0.exec(readFileSync(new URL('official-npc-party-policy.sql',import.meta.url),'utf8'));
const adapter={prepare(sql){return {bind(...v){const numbered=sql.includes('?1');const p=numbered?v.map((x,i)=>['?'+(i+1),x]):v;const stmt=db0.prepare(sql);const bind=numbered?[Object.fromEntries(p)]:p;return {first:async()=>stmt.get(...bind)??null,all:async()=>({success:true,results:stmt.all(...bind)})};}};}};
const P='party-00000000-0000-4000-8000-000000000001', Q='party-00000000-0000-4000-8000-000000000002';
const owner='fixture-owner', kind='parliamentary', contestId='fixture-chamber', frozenWorldMs=1000, rosterDigest=sha('different-roster'),ballotDigest=sha('frozen-ballot');
db0.exec("INSERT INTO xile_chamber_contest VALUES('fixture-chamber',1000,1200);INSERT INTO xile_chamber_ballot_seal VALUES('fixture-chamber')");
db0.prepare('INSERT INTO xile_chamber_release_pin VALUES(?,?,?)').run(contestId,'eligibility',rosterDigest);
db0.prepare('INSERT INTO xile_chamber_release_pin VALUES(?,?,?)').run(contestId,'slate',ballotDigest);
for(const id of [P,Q]){
 db0.prepare('INSERT INTO xile_chamber_active_party_registry VALUES(?,?)').run(id,900);
 db0.prepare('INSERT INTO xile_game_party_application VALUES(?,?,?,?)').run(id,'["synthetic"]','虚构',sha(id));
 db0.prepare('INSERT INTO xile_game_party_application_decision VALUES(?,?,?,?,?)').run(id,id===P?'approve':'self-described',id===P?owner:null,'["讽刺型"]',700);
}
const choices=[{kind:'party-list',id:P,partyId:P},{kind:'party-list',id:Q,partyId:Q},{kind:'independent',id:'own-lane',partyId:null}];
const basis={contestId,kind,frozenWorldMs,rosterDigest,ballotDigest,choices};
const draft={model:NPC_PARTY_MODEL,scope:'fictional-npc-only',kind,contestId,frozenWorldMs,contestSeed:sha('sealed secret fixture'),
 choices:choices.map(c=>({...c,effects:[],signals:Object.fromEntries(PARTY_SIGNALS.map(k=>[k,null]))}))};
const facts=async (ids,t)=>readNpcPartyFacts(adapter,ids,t);
assert.equal((await facts([P,Q],frozenWorldMs)).length,2);
const [a,b]=await facts([P,Q],frozenWorldMs);
assert.equal((await approvedNpcPartyClassification(a,owner))?.kind,'satire');
assert.equal(await approvedNpcPartyClassification(b,owner),null);
assert.equal(await approvedNpcPartyClassification(a,'unknown-owner'),null);
const policy=await bindNpcPolicyToOfficialChoices({policy:draft,basis,readPartyFacts:facts,ownerUid:owner}),json=npcElectionPolicyWire(policy),policyDigest=sha(json);
assert.equal(policy.choices.find(c=>c.id===P).classification.kind,'satire');
assert.equal(policy.choices.find(c=>c.id===Q).classification,null);
db0.prepare('INSERT INTO xile_game_party_archive VALUES(?,?)').run(Q,1050);
assert.equal((await facts([P,Q],1100)).length,1);
assert.equal((await facts([P,Q],1000)).length,2);
const pin=db0.prepare('INSERT INTO xile_npc_party_policy_pin VALUES(?,?,?,?,?,?,?)');
assert.throws(()=>pin.run(contestId,kind,1000,sha('forged-roster'),ballotDigest,policyDigest,9000),/needs_unopened/);
pin.run(contestId,kind,1000,rosterDigest,ballotDigest,policyDigest,9000);
assert.throws(()=>pin.run(contestId,kind,1000,rosterDigest,ballotDigest,policyDigest,9000),/immutable/);
const signing=[];
for(const role of ['auditor','custodian']){
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const keyId='key-'+role, publicKey=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
 const signature=hex(await crypto.subtle.sign('Ed25519',pair.privateKey,npcPartyApprovalBytes({...basis,policyDigest,role,keyId})));
 signing.push({role,keyId,officialId:'official-'+role,publicKey,notBeforeUtcMs:0,notAfterUtcMs:10000,signature});
}
const signatures=signing.map(({keyId,signature})=>({keyId,signature}));
const cfg={db:adapter,keys:signing,ownerUid:owner,readCurrentUtcMs:async()=>2500,
 readFrozenBasis:async()=>basis,readPrivatePackage:async()=>({json,signatures})};
const auth=createNpcPartyPolicyAuthority(cfg);assert.equal(await auth.read('no-such-legacy-contest'),null);
const active=await auth.read(contestId);assert.ok(active?.scorer);
await assert.rejects(createNpcPartyPolicyAuthority({...cfg,readFrozenBasis:async()=>({...basis,ballotDigest:sha('altered')})}).read(contestId),/pinned-contest/);
await assert.rejects(createNpcPartyPolicyAuthority({...cfg,readPrivatePackage:async()=>({json,signatures:[{...signatures[0],signature:'a'.repeat(128)},signatures[1]]})}).read(contestId),/signature/);
const profile={scope:'fictional-npc-only',turnoutBaseBp:6300,
 stance:Object.fromEntries(ISSUE_AXES.map(a=>[a,0])),salience:Object.fromEntries(ISSUE_AXES.map(a=>[a,5000]))};
const job={jobId:'fictional-queue',requestId:'00000000-0000-4000-8000-0000000000a3'};
const input={authority:active,job,session:{fixture:true},readFrozenProfile:async()=>({contestId,kind,frozenWorldMs,rosterDigest,ordinal:103,profile})};
const picked=await scoreVerifiedNpcQueueChoice(input);
assert.equal(picked.ballot.requestId,job.requestId);assert.equal(Object.keys(picked.ballot).length,2);assert.ok(picked.turnoutBp>0);
await assert.rejects(scoreVerifiedNpcQueueChoice({...input,readFrozenProfile:async()=>({contestId:'other',kind,frozenWorldMs,rosterDigest,ordinal:103,profile})}),/profile-scope/);
db0.prepare("INSERT INTO xile_npc_party_policy_revocation VALUES(?,?,?)").run(contestId,kind,2500);
await assert.rejects(scoreVerifiedNpcQueueChoice(input),/revoked/);
console.log('Signed integration PASS: SQLite freeze/digest/immutable pin, two actual Ed25519 signatures, owner approval vs self-described, archive chronology, scoped NPC profile, legacy null, revocation');
