import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import old from './prior.mjs';
import next from './candidate.mjs';
const dir=new URL('../../../../',import.meta.url).pathname;
const schema=p=>readFileSync(dir+'/database/'+p+'.sql','utf8');
const fixture=()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const p of ['schema','migrations/public-uid','migrations/youdan-bank','migrations/city2d-society'])db.exec(schema(p));
 db.exec('CREATE TABLE xile_player_identity_number (user_id TEXT PRIMARY KEY,number INTEGER,sequence_at_assignment INTEGER,npc_floor_at_assignment INTEGER,assigned_at TEXT)');
 const XILE_DB={prepare(sql){
  const statement=db.prepare(sql);
  return {first:()=>statement.get(),bind(...args){return {run:()=>statement.run(...args),first:()=>statement.get(...args)}}};
 },async batch(stmts){
  db.exec('BEGIN IMMEDIATE');
  try{for(const s of stmts)s.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 }};
 const XILE_WORLD_DB={prepare(sql){assert.match(sql,/xile_c38_civic_births/);return {first:()=>({births:0,ordinal:25000000})}}};
 return {db,env:{XILE_DB,XILE_WORLD_DB,XILE_CIVIC_IDENTITY_NUMBERS:'enabled',XILE_OWNER_UID:'different-synthetic-owner'}};
};
const base='https://xn--fjqs1p.shop';
const call=(app,e,username,origin=base,notBijiChu=true)=>app.fetch(new Request(base+'/api/auth/register',{
 method:'POST',headers:{origin,'content-type':'application/json'},
 body:JSON.stringify({username,password:'isolated-proof-only-strong-string',notBijiChu,
  cid:'spoofed-client-cid',generation:7,identityNumber:99999})
}),e);
globalThis.fetch=()=>assert.fail('No production or external network in registration rollback test');
const a=fixture(),b=fixture();
const get=(db,table)=>db.prepare('SELECT * FROM '+table).all();
const counts=db=>Object.fromEntries(['users','sessions','player_uids','xile_player_identity_number','wallet_ledger','bank_accounts','society_world','society_receipts','society_presence','society_entities'].map(k=>[k,get(db,k).length]));
const left=await call(old,a.env,'fixture_old_user');
const right=await call(next,b.env,'fixture_new_user');
assert.equal(left.status,201);assert.equal(right.status,201);
const prior=await left.json(),after=await right.json();
assert.equal(prior.welcomeBonus,after.welcomeBonus);
assert.equal(prior.user.balance,after.user.balance);
assert.match(right.headers.get('Set-Cookie'),/^__Host-xile_session=.*HttpOnly; Secure; SameSite=Lax/);
for(const t of ['users','sessions','player_uids','xile_player_identity_number','wallet_ledger']){
 assert.equal(get(b.db,t).length,1,t)
}
assert.equal(get(a.db,'society_entities').length,0);
const row=get(b.db,'society_entities')[0];
assert.equal(row.entity_id,after.user.id);
assert.equal(row.kind,'people');assert.equal(row.revision,0);
assert.deepEqual(JSON.parse(row.body),{bag:{},energy:70,firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[]});
for(const t of ['society_receipts','society_presence','society_world','bank_accounts'])
 assert.equal(get(b.db,t).length,0,t);
assert.equal(get(b.db,'xile_player_identity_number')[0].user_id,after.user.id);
assert.equal(get(b.db,'xile_player_identity_number')[0].number,get(a.db,'xile_player_identity_number')[0].number);
const before=counts(b.db);
assert.equal((await call(next,b.env,'origin_refused','https://external.invalid')).status,403);
assert.equal((await call(next,b.env,'checkbox_refused',base,false)).status,400);
assert.equal((await call(next,b.env,'fixture_new_user')).status,409);
assert.deepEqual(counts(b.db),before);
b.db.exec("CREATE TRIGGER simulate_entity_failure BEFORE INSERT ON society_entities BEGIN SELECT RAISE(ABORT,'fixture_actor_failure'); END;");
assert.equal((await call(next,b.env,'force_batch_rollback')).status,503);
assert.deepEqual(counts(b.db),before,'user, civic UID, wallet and session must not partially succeed');
b.db.exec('DROP TRIGGER simulate_entity_failure');
const results=await Promise.all([call(next,b.env,'fresh_parallel'),call(next,b.env,'fresh_parallel')]);
assert.deepEqual(results.map(r=>r.status).sort((a,b)=>a-b),[201,409]);
assert.equal(get(b.db,'society_entities').length,2);
assert.equal(get(b.db,'wallet_ledger').length,2);assert.equal(get(b.db,'society_world').length,0);
console.log('Original registration and civic assignment unchanged; one same-UID blank actor per successful account; failed profile rolls back signup; duplicate origin/check guards and concurrency pass');
a.db.close();b.db.close();

function initializeEpoch(db,{variant='formal-v2'}={}){
 const receipt=db.prepare("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('',?,?,0,?,?)");
 const head=db.prepare('INSERT OR REPLACE INTO society_world VALUES(1,?,?)');
 receipt.run('national-initial-world.formal.v1','initial-national-world',1,1000);
 head.run(1,'{"format":2,"now":1000}');
 if(variant==='formal-v1')return;
 const marker=variant==='sandbox-v2'?'national-initial-world.fixture.v2':'national-initial-world.formal.v2';
 receipt.run(marker,'initial-national-world',2,1000);
 head.run(2,'{"format":2,"now":1000}');
}
const formal=fixture();initializeEpoch(formal.db);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const originalHead=get(formal.db,'society_world'),originalReceipts=get(formal.db,'society_receipts');
const native=await call(next,formal.env,'native_case');
assert.equal(native.status,201);
const nativeAccount=(await native.json()).user;
const nativeRow=get(formal.db,'society_entities')[0];
const nativeRecord=JSON.parse(nativeRow.body);
assert.equal(nativeRow.entity_id,nativeAccount.id);
assert.equal(nativeRow.revision,0);
assert.match(nativeRecord.cid,uuid);
assert.notEqual(nativeRecord.cid,nativeAccount.id);
assert.notEqual(nativeRecord.cid,String(get(formal.db,'xile_player_identity_number')[0].number));
assert.equal(nativeRecord.generation,1);
assert.equal(nativeAccount.cid,undefined,'existing registration response is unchanged');
const {cid,generation,...body}=nativeRecord;
assert.deepEqual(body,JSON.parse(row.body));
assert.deepEqual(get(formal.db,'society_world'),originalHead);
assert.deepEqual(get(formal.db,'society_receipts'),originalReceipts);
const nativeCount=counts(formal.db);
assert.equal((await call(next,formal.env,'native_case')).status,409);
assert.deepEqual(counts(formal.db),nativeCount);
assert.deepEqual(get(formal.db,'society_entities'),[nativeRow]);
formal.db.exec("CREATE TRIGGER force_native_rollback BEFORE INSERT ON wallet_ledger BEGIN SELECT RAISE(ABORT,'native_late_failure'); END;");
assert.equal((await call(next,formal.env,'forced_late_fail')).status,503);
assert.deepEqual(counts(formal.db),nativeCount,'failure after role insert also rolls back earlier inserts');
formal.db.exec('DROP TRIGGER force_native_rollback');
const race=await Promise.all([call(next,formal.env,'parallel_native'),call(next,formal.env,'parallel_native')]);
assert.deepEqual(race.map(r=>r.status).sort(),[201,409]);
const nativeCids=get(formal.db,'society_entities').map(r=>JSON.parse(r.body).cid);
assert.equal(nativeCids.length,2);
assert.equal(new Set(nativeCids).size,2);
assert.equal(get(formal.db,'wallet_ledger').length,2);
for(const variant of ['formal-v1','sandbox-v2']){
 const isolated=fixture();initializeEpoch(isolated.db,{variant});
 assert.equal((await call(next,isolated.env,'pre_formal_case')).status,201);
 assert.deepEqual(JSON.parse(get(isolated.db,'society_entities')[0].body),JSON.parse(row.body));
 isolated.db.close()
}
formal.db.close();
console.log('Native CID: formal v2 atomic signup, request-field exclusion, replay, late rollback, concurrent duplicate, legacy shape before admission.');
