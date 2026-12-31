// Exact real signup Worker; wholly synthetic native SQLite, no external calls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import next from './candidate.mjs';
const dir=new URL('../../../../',import.meta.url).pathname;
const schema=p=>readFileSync(dir+'/database/'+p+'.sql','utf8');
const blueprint={bag:{},energy:70,firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[]};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const epoch=1700000000000;
const fixture=t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON');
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
const call=(e,username,origin=base,notBijiChu=true)=>next.fetch(new Request(base+'/api/auth/register',{
 method:'POST',headers:{origin,'content-type':'application/json'},
 body:JSON.stringify({username,password:'isolated-proof-only-strong-string',notBijiChu})
}),e);
globalThis.fetch=()=>assert.fail('No production or external network in registration regression');
const get=(db,table)=>db.prepare('SELECT * FROM '+table+' ORDER BY 1').all();
const role=(db,id)=>db.prepare("SELECT * FROM society_entities WHERE kind='people' AND entity_id=?").get(id);
const tables=['users','sessions','player_uids','xile_player_identity_number','wallet_ledger','bank_accounts','society_world','society_receipts','society_presence','society_entities'];
const snapshot=db=>Object.fromEntries(tables.map(k=>[k,get(db,k)]));
const seedWorld=(db,{kind='formal',format=2,now=epoch+1}={})=>{
 const head=JSON.stringify({format,now,tick:1});
 db.prepare("INSERT INTO society_world VALUES(1,1,?)").run(head);
 if(kind!=='no-receipt'){
  db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)").run(kind==='formal'?'national-initial-world.formal.v2':'national-initial-world',epoch);
  db.exec('UPDATE society_world SET version=2 WHERE singleton=1');
 }
};
async function register(f,name){
 const response=await call(f.env,name);assert.equal(response.status,201,await response.clone().text());
 const payload=await response.json(),id=payload.user.id;
 assert.match(id,uuid);assert.equal(payload.welcomeBonus,100);assert.equal(payload.user.balance,100);
 assert.match(response.headers.get('Set-Cookie'),/^__Host-xile_session=.*HttpOnly; Secure; SameSite=Lax/);
 const row=role(f.db,id);assert.equal(row.revision,0);
 assert.equal(f.db.prepare('SELECT balance FROM users WHERE id=?').get(id).balance,100);
 assert.equal(f.db.prepare('SELECT amount FROM wallet_ledger WHERE user_id=?').get(id).amount,100);
 assert.equal(f.db.prepare('SELECT count(*) n FROM sessions WHERE user_id=?').get(id).n,1);
 assert.equal(f.db.prepare('SELECT count(*) n FROM player_uids WHERE user_id=?').get(id).n,1);
 assert.equal(f.db.prepare('SELECT count(*) n FROM xile_player_identity_number WHERE user_id=?').get(id).n,1);
 return {id,row,actor:JSON.parse(row.body)};
}
test('real formal V2 signup writes health=100 once, separate UUIDv4 CID and generation1, leaves existing role and authoritative world untouched',async t=>{
 const f=fixture(t);
 const legacy=await register(f,'legacy_fixture');assert.equal(legacy.row.body,JSON.stringify(blueprint));
 const injury={...blueprint,cid:'00000000-0000-4000-8000-000000000200',generation:2,health:17,vitals:{natural:4},bag:{bread:5},history:['existing care']};
 f.db.prepare("UPDATE society_entities SET revision=1,body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(injury),legacy.id);
 seedWorld(f.db);
 const preHead=get(f.db,'society_world'),preReceipts=get(f.db,'society_receipts'),preRow=role(f.db,legacy.id);
 const player=await register(f,'formal_fixture_a'),peer=await register(f,'formal_fixture_b');
 for(const p of [player,peer]){
  assert.match(p.actor.cid,uuid);assert.notEqual(p.actor.cid,p.id);assert.equal(p.actor.generation,1);
  assert.deepEqual(p.actor,{...blueprint,cid:p.actor.cid,generation:1,health:100});
  assert.equal(Object.hasOwn(p.actor,'vitals'),false);assert.equal(Object.hasOwn(p.actor,'fitness'),false);
 }
 assert.notEqual(player.actor.cid,peer.actor.cid);assert.deepEqual(role(f.db,legacy.id),preRow);
 assert.deepEqual(get(f.db,'society_world'),preHead);assert.deepEqual(get(f.db,'society_receipts'),preReceipts);
 assert.equal(get(f.db,'bank_accounts').length,0);
 const before=snapshot(f.db);
 assert.equal((await call(f.env,'formal_fixture_a')).status,409);
 assert.equal((await call(f.env,'bad_origin','https://external.invalid')).status,403);
 assert.equal((await call(f.env,'bad_checkbox',base,false)).status,400);
 assert.deepEqual(snapshot(f.db),before);
 f.db.exec("CREATE TRIGGER simulate_entity_failure BEFORE INSERT ON society_entities BEGIN SELECT RAISE(ABORT,'fixture_actor_failure'); END;");
 assert.equal((await call(f.env,'forced_rollback')).status,503);
 assert.deepEqual(snapshot(f.db),before);
 f.db.exec('DROP TRIGGER simulate_entity_failure');
 const replies=await Promise.all([call(f.env,'formal_race'),call(f.env,'formal_race')]);
 assert.deepEqual(replies.map(r=>r.status).sort((a,b)=>a-b),[201,409]);
 const fresh=replies.find(r=>r.status===201),id=(await fresh.json()).user.id;
 const actor=JSON.parse(role(f.db,id).body);
 assert.equal(actor.health,100);assert.match(actor.cid,uuid);assert.equal(actor.generation,1);
 assert.equal(get(f.db,'wallet_ledger').length,before.wallet_ledger.length+1);
 assert.deepEqual(get(f.db,'society_world'),preHead);assert.deepEqual(get(f.db,'society_receipts'),preReceipts);
});
for(const [name,setup] of [
 ['empty world',()=>{}],
 ['V1 epoch',db=>seedWorld(db,{kind:'legacy',format:1})],
 ['V2 no epoch receipt',db=>seedWorld(db,{kind:'no-receipt'})],
 ['V2 epoch receipt with invalid format',db=>seedWorld(db,{format:1})],
 ['V2 epoch receipt after world clock',db=>seedWorld(db,{now:epoch-1})]
]){
 test(name+' keeps exact original rev-0 canonical blank shape without CID/health',async t=>{
  const f=fixture(t);setup(f.db);const preHead=get(f.db,'society_world'),preReceipts=get(f.db,'society_receipts');
  const p=await register(f,'fixture_ordinary');
  assert.equal(p.row.body,JSON.stringify(blueprint));assert.deepEqual(p.actor,blueprint);
  assert.deepEqual(get(f.db,'society_world'),preHead);assert.deepEqual(get(f.db,'society_receipts'),preReceipts);
 });
}
