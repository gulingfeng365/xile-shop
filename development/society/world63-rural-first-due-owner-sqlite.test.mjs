import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ruralFirstDueAuthority as A,ruralFirstDueBytes,createRuralFirstDueOwner,ruralFirstDueDDL} from './world63-rural-first-due-owner.mjs';
const principalSource=readFileSync(new URL('./world63-formal-npc-economy-principal.mjs',import.meta.url),'utf8');
const ruralTypedSource=readFileSync(new URL('./world63-rural-initial-tenure-typed-guards-candidate.sql',import.meta.url),'utf8');
const ruralSource=readFileSync(new URL('./world63-rural-initial-tenure-candidate.sql',import.meta.url),'utf8');
const source=principalSource.split('export async function installPrincipalCandidateMigration')[0].replace(/^import .*$/gm,'').replaceAll('export ','');
const principalDDL=Function(source+';return principalMigrationDDL;')();
assert.equal(createHash('sha256').update(JSON.stringify(principalDDL)).digest('hex'),'143423e43d7f47dc02d9cde640c38775fec6466654e27ee320e8c2ba728515e3');
const sha=x=>createHash('sha256').update(x).digest('hex'),canon=x=>new TextDecoder().decode(ruralFirstDueBytes(x));
const epoch='national-initial-world.formal.v2',contract=sha('synthetic-contract'),approval=sha('synthetic-program'),ownerKey='synthetic-public-owner',household='synthetic-household',cid='synthetic-cid';
const key='npc-economy:'+sha(canon([epoch,11,cid,1])),policy={domain:'world63-rural-first-due-v1',basis:'explicit-first-due-only-no-renewal-or-arrears',issuerKeyId:'synthetic-issuer',contractDigest:contract,epochId:epoch,epochAt:11,homeId:'road-123#101',householdId:household,payerOrdinal:1,payerCid:cid,payerGeneration:1,publicOwnerKey:ownerKey,providerFirmKey:'7',tariffReference:'synthetic-tariff',payerConsentDigest:sha('synthetic payer consent'),ownerMandateDigest:sha('synthetic owner mandate'),providerMappingDigest:sha('synthetic legal provider mapping'),programApprovalDigest:approval,dueTick:542,amount:10,currency:'联邦币',consentRevision:1,issuedAt:9000,expiresAt:11000};
const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),sig=Buffer.from(await crypto.subtle.sign('Ed25519',kp.privateKey,ruralFirstDueBytes(policy))).toString('hex'),record={policy,signature:sig,approvalDigest:sha(canon([policy,sig])),authorityVerified:true,revoked:false};
function setup({deposit=12,tick=542,mandate=true,wrong=false,race=false}={}){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 const run=(q,...a)=>db.prepare(q).run(...a),get=(q,...a)=>db.prepare(q).get(...a);
 db.exec("CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,deposit INTEGER,card_token TEXT,frozen INTEGER,created_at TEXT);CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER UNIQUE,world_ms INTEGER,UNIQUE(actor,request_id));CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,cid TEXT,generation INTEGER,revision INTEGER,state_hash TEXT,source_kind TEXT,current_json TEXT,source_key TEXT);CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,door_id TEXT,floor INTEGER);CREATE TABLE world63_residential_family_assignment_v1(epoch_id TEXT,epoch_at INTEGER,home_id TEXT,household_id TEXT,member_count INTEGER);CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,source_digest TEXT,district TEXT,cohort TEXT,member_count INTEGER,members_json TEXT);CREATE TABLE world63_residential_urban_quota_use_v1(epoch_id TEXT,epoch_at INTEGER,district TEXT,settlement_class TEXT,cohort TEXT,household_size INTEGER);CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT 1; END;CREATE TRIGGER society_post AFTER INSERT ON society_receipts BEGIN SELECT 1; END;INSERT INTO users VALUES('old-player');INSERT INTO bank_accounts VALUES('old-player',99,'old-test-card',0,'1');");
 run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','',epoch,'initial-national-world',0,2,11);run('INSERT INTO society_world VALUES(1,100,?)',JSON.stringify({tick,now:600}));
 const current=JSON.stringify({household,lifeState:'active'}),stateHash=sha(current);
 run('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?)',epoch,11,1,cid,1,3,stateHash,'generated-npc',current,'synthetic-source');
 run("INSERT INTO society_entities VALUES('firms','7',99,?)",JSON.stringify({open:1,cash:20,other:'preserve'}));
 // Actual #929 exact DDL, not a mocked economic receipt implementation.
 for(const x of principalDDL)db.exec(x);
 run('INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?,?,?)',key,epoch,11,1,cid,1,3,100,0,'{"homeRevision":0}');
 run('INSERT INTO bank_accounts VALUES(NULL,0,?,0,?,?)','disabled:'+key,'100',key);
 // Explicit isolated prior earned balance, credited by the existing receipt
 // ledger. Never bypass a balance guard, never represent real wages.
 if(deposit>0){const f=get("SELECT body FROM society_entities WHERE entity_id='7'");run('INSERT INTO society_npc_economic_authorizations VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',key,'synthetic-earlier-wage','synthetic-work-proof','npc-wage',deposit,100,600,3,stateHash,0,'{"homeRevision":0}','{"homeRevision":0}','7',99,f.body,JSON.stringify({open:1,cash:20-deposit,other:'preserve'}));run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',key,'synthetic-earlier-wage','npc-wage',deposit,101,600);run('UPDATE society_world SET version=101');}
 // Use exact #936 original immutable table definitions. Synthetic completed
 // seed is a fixture; the seed owner's independent Workerd proof is separate.
 for(const x of ruralSource.match(/CREATE TABLE[\s\S]*?\n\);/g))db.exec(x);
 run('INSERT INTO world63_rural_registered_unit_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',epoch,11,'road-123#101','road-123','road-123:1','synthetic-district','village',sha('geo'),sha('physical'),2,90,sha('reg'),'synthetic-reg');
 run('INSERT INTO world63_rural_initial_tenancy_v1 VALUES('+Array(33).fill('?').join(',')+')',epoch,11,'road-123#101','road-123',household,sha('household'),1,JSON.stringify([{ordinal:1,cid,generation:1,revision:3,stateHash}]),'synthetic-district','village','append',sha('base'),sha('class'),1,sha('geo'),'synthetic-program',approval,ownerKey,'synthetic-tariff',10,42,'联邦币',500,542,542,90,0,0,0,0,'synthetic-seed',sha('seed'),contract);
 for(const x of [...ruralSource.match(/CREATE TRIGGER[\s\S]*?\bEND;/g),...ruralTypedSource.match(/CREATE TRIGGER[\s\S]*?\bEND;/g)])db.exec(x);
 for(const x of ruralFirstDueDDL)db.exec(x);
 if(mandate)run('INSERT INTO world63_rural_first_due_mandate_v1 VALUES(?,?,?,?,0)',contract,record.approvalDigest,canon(policy),1);
 let racePending=race;
 const d1={prepare(sql){return {bind(...args){return {sql,args,async first(){return get(sql,...args)??null}}}}},async batch(stmts){if(racePending){racePending=false;run('UPDATE world63_rural_first_due_mandate_v1 SET revoked=1,consent_revision=2 WHERE contract_digest=?',contract)}db.exec('BEGIN');try{for(const st of stmts)run(st.sql,...st.args);db.exec('COMMIT');return stmts.map(()=>({success:true}))}catch(e){db.exec('ROLLBACK');throw e}}};
 const worker=createRuralFirstDueOwner({db:d1,readSignedMandate:async()=>wrong?{...record,signature:'0'.repeat(128)}:record,readTrustedIssuer:async()=>({valid:true,purpose:'rural-first-due',publicKey:kp.publicKey}),now:()=>10000});
 const snapshot=()=>({payer:get('SELECT deposit FROM bank_accounts WHERE npc_principal_key=?',key).deposit,player:get('SELECT deposit FROM bank_accounts WHERE user_id=?','old-player').deposit,firm:JSON.parse(get("SELECT body FROM society_entities WHERE entity_id='7'").body).cash,receipts:get("SELECT count(*) n FROM society_receipts WHERE request_id LIKE 'rural-first-due:%'").n,paid:get('SELECT count(*) n FROM world63_rural_first_due_payment_v1').n,world:get('SELECT version FROM society_world').version,actor:JSON.parse(get('SELECT actor_json FROM society_npc_economic_principals').actor_json)});
 return{db,worker,run,get,snapshot};
}
const call=f=>f.worker.settle({contractDigest:contract},A);
for(const opts of [{deposit:0},{tick:541},{tick:543},{mandate:false},{wrong:true},{race:true}]){
 const f=setup(opts),before=f.snapshot();assert.equal((await call(f)).ok,false,JSON.stringify(opts));assert.deepEqual(f.snapshot(),before);f.db.close();
}
const f=setup();const before=f.snapshot();assert.equal((await f.worker.settle({contractDigest:contract},Symbol())).ok,false);
const concurrent=await Promise.all([call(f),call(f)]);assert.equal(concurrent.filter(x=>x.actualCharge===10).length,1,JSON.stringify(concurrent));assert.equal(concurrent.filter(x=>x.replayed===true).length,1,JSON.stringify(concurrent));
const after=f.snapshot();assert.deepEqual(after,{payer:before.payer-10,player:99,firm:before.firm+10,receipts:1,paid:1,world:before.world+1,actor:before.actor});
assert.equal((await call(f)).replayed,true);assert.deepEqual(f.snapshot(),after);
assert.throws(()=>f.run('UPDATE world63_rural_first_due_payment_v1 SET amount=20'));
assert.throws(()=>f.run('DELETE FROM world63_rural_first_due_mandate_v1'));
assert.equal(f.get('SELECT initial_term_until_tick FROM world63_rural_initial_tenancy_v1').initial_term_until_tick,542);
f.run('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','old-player','normal-old-debit','normal-old-op',-5,after.world+1,600);f.run('UPDATE society_world SET version=version+1');assert.equal(f.get('SELECT deposit FROM bank_accounts WHERE user_id=?','old-player').deposit,94);assert.equal(f.get('SELECT deposit FROM bank_accounts WHERE npc_principal_key=?',key).deposit,after.payer);f.db.close();console.log(JSON.stringify({nativeSQLite:true,exact929DDL:true,syntheticOnly:true,noFundsNoCharge:true,earlyLateNoCharge:true,missingAndTamperedMandateNoCharge:true,revocationRaceNoCharge:true,concurrentOneReceipt:true,replayNoCharge:true,actualDebit10Credit10:true,existingPlayerBalance99Unchanged:true,noLeaseRenewed:true,productionWrites:0}));
