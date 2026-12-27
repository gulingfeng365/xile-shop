import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sandbox} from './preview.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {principalMigrationDDL,formalNpcEconomyPrincipalAuthority as owner,
 openFormalNpcPrincipal,commitFormalNpcEconomicReceipt} from './world63-formal-npc-economy-principal.mjs';
import {readFormalNpcHouseholdDeposits as read} from './world63-household-deposits.mjs';
import tables from './evidence/appointment-r602-actual-ddl.json' with {type:'json'};

const stable=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(stable).join(',')+']':
 '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=x=>createHash('sha256').update(stable(x)).digest('hex');
const epochId='national-initial-world.formal.v1',epochAt=1800000000000,worldMs=epochAt+1000;
const household='c38-initial-household-'+hash('two-member-family'),manifest=hash('fixture-allocation');
const query=ordinal=>({epochId,epochAt,ordinal});

async function prepare(ctx){
 const {db,XILE_DB}=sandbox();ctx.after(()=>db.close());
 for(const x of tables.filter(x=>['table','view'].includes(x.type))){
  if(!db.prepare('SELECT 1 FROM sqlite_master WHERE name=?').get(x.name))db.exec(x.sql)
 }
 db.exec(`CREATE TABLE world63_c38_initial_household_receipt_v1(epoch_id TEXT,epoch_at INTEGER,household_id TEXT,
  manifest_id TEXT,source_digest TEXT,cohort TEXT,member_count INTEGER,members_json TEXT,world_version INTEGER,world_ms INTEGER);
 CREATE TABLE world63_c38_allocation_manifest(manifest_id TEXT,epoch_id TEXT,epoch_at INTEGER);
 CREATE TABLE world63_c38_alias_index(manifest_id TEXT,formal_ordinal INTEGER,formal_cid TEXT,generation INTEGER);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);`);
 db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,1,?)").run(epochId,epochAt);
 db.prepare('INSERT INTO society_world VALUES(1,30,?)').run(JSON.stringify({format:2,now:worldMs,tick:12}));
 db.prepare("INSERT INTO society_entities VALUES('firms','0',30,?)").run(JSON.stringify({cash:200,open:true}));
 db.prepare("INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)").run(manifest,epochId,epochAt);
 db.prepare("INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,2,2,2)").run(
  epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000);
 // Only the isolated database receives the repository's existing test DDL.
 for(const sql of principalMigrationDDL)db.exec(sql);
 const expected=[];
 for(const ordinal of [46,47]){
  const q=query(ordinal),cid=await generatedFormalCidProposal(q);
  const {populationReference}=resolveGeneratedPopulation(ordinal,q);
  const assignmentId='job-'+ordinal,proofReceipt='attendance-'+ordinal;
  const current={lifeState:'active',household,age:30,district:null,ownership:null,reason:'formal-materialized-event-overlay',
   occupation:{assignmentId,employerId:'formal-unit:'+hash([epochId,epochAt,'0']),sector:6,roleKey:'base:0'},
   attendance:{assignmentId,siteId:'local-site',duty:'off-duty',worldMs:worldMs-1,proofReceipt,revision:2}};
  const state=stable(current),digest=hash(current);
  db.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(epochId,epochAt,ordinal,populationReference,'generated-npc',populationReference,0,cid,1,'member-'+ordinal,
    'admission-'+ordinal,hash(ordinal),28,2,state,digest,worldMs-1,'event-'+ordinal);
  db.prepare('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(epochId,epochAt,ordinal,cid,1,'event-'+ordinal,proofReceipt,'attendance',29,worldMs-1,1,2,'{}',hash('event-'+ordinal),hash('prior'),state,digest);
  db.prepare('INSERT INTO world63_c38_alias_index VALUES(?,?,?,1)').run(manifest,ordinal,cid);
  expected.push({ordinal,cid,generation:1})
 }
 db.prepare('INSERT INTO world63_c38_initial_household_receipt_v1 VALUES(?,?,?,?,?,?,?,?,?,?)').run(
  epochId,epochAt,household,manifest,hash('closed'), 'first',expected.length,stable(expected),28,worldMs-1);
 return {db,XILE_DB,expected}
}
test('canonical NPC savings count original wage deposits, never a generated household budget or a login',async ctx=>{
 const {db,XILE_DB}=await prepare(ctx);
 const q=query(46);
 assert.equal((await read(XILE_DB,q,Symbol())).ok,false);
 const empty=await read(XILE_DB,q,owner);
 assert.equal(empty.members,2,empty.code);assert.equal(empty.accounts,0);assert.equal(empty.deposit,null);
 const actor=await openFormalNpcPrincipal(XILE_DB,q,owner);
 assert.equal(actor.ok,true,actor.code);
 const partial=await read(XILE_DB,q,owner);
 assert.equal(partial.complete,false);assert.equal(partial.accounts,1);assert.equal(partial.deposit,null);
 const b=await openFormalNpcPrincipal(XILE_DB,query(47),owner);
 assert.ok(b.ok,b.code);
 assert.equal((await read(XILE_DB,q,owner)).deposit,0);
 const wage=await commitFormalNpcEconomicReceipt(XILE_DB,{...q,kind:'npc-wage',requestId:'wage-first'},
  {verifyOwner:async()=>({verified:true,principalKey:actor.principalKey,memberRevision:actor.memberRevision,
   proofId:'completed-shift-46',firmKey:'0',firmRevision:30,amount:27,completedWork:true,
   assignmentId:'job-46',attendanceReceipt:'attendance-46',escrowReservedNotDebited:true})},owner);
 assert.equal(wage.ok,true,wage.code);
 const mutations=()=>db.prepare('SELECT total_changes() n').get().n,before=mutations();
 const a=await read(XILE_DB,q,owner);
 assert.equal(a.deposit,27);assert.equal(a.accounts,2);assert.ok(a.complete);assert.equal(a.authorizesPayment,false);
 assert.deepEqual(await read(XILE_DB,query(47),owner),a);
 assert.ok(!JSON.stringify(a).includes(actor.principalKey));
 assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,0);
 assert.equal(JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='firms'").get().body).cash,173);
 assert.equal(mutations(),before)
});

test('changed, incomplete, duplicate, unmaterialized and revoked families cannot disclose a total',async ctx=>{
 const {db,XILE_DB,expected}=await prepare(ctx);
 for(const i of [46,47])assert.equal((await openFormalNpcPrincipal(XILE_DB,query(i),owner)).ok,true);
 assert.equal((await read(XILE_DB,query(46),owner)).deposit,0);
 const mutations=[
  ['INSERT INTO world63_c38_allocation_revocations VALUES(?)',manifest],
  ["DELETE FROM world63_c38_alias_index WHERE formal_ordinal=47"],
  ["UPDATE world63_c38_initial_household_receipt_v1 SET members_json=?",stable([expected[0],expected[0]])],
  ["UPDATE world63_c38_initial_household_receipt_v1 SET members_json=?",stable([expected[0],{...expected[1],generation:2}])],
  ["UPDATE society_pop_members SET state_hash=? WHERE ordinal=47",hash('stale')],
  ["UPDATE society_pop_members SET current_json=json_set(current_json,'$.household','another') WHERE ordinal=47"]
 ];
 for(const [sql,...args] of mutations){
  db.exec('SAVEPOINT badData');db.prepare(sql).run(...args);
  const result=await read(XILE_DB,query(46),owner);
  assert.equal(result.ok,false,sql);assert.equal(result.deposit,undefined);assert.equal(result.writes,0);
  db.exec('ROLLBACK TO badData; RELEASE badData')
 }
 assert.equal((await read(XILE_DB,query(93),owner)).ok,false)
});
