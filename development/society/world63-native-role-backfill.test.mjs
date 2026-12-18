import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {backfillOrdinaryRoleCid,roleBodyProof} from './world63-native-role-backfill.mjs';
const names=['schema','migrations/account-tools','migrations/youdan-bank','migrations/city2d-society'];
const schema=Object.fromEntries(names.map(n=>[n,readFileSync(new URL('../../database/'+n+'.sql',import.meta.url),'utf8')]));
const epochId='national-initial-world.formal.v2',epochMs=1000;
function fixture(roles){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const sql of Object.values(schema))db.exec(sql);
 const receipt=db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,?,1000)");
 receipt.run('national-initial-world.formal.v1',1);
 db.prepare("INSERT INTO society_world VALUES(1,1,?)").run('{"format":2,"now":1000,"unchanged":"yes"}');
 receipt.run(epochId,2);db.exec("UPDATE society_world SET version=2");
 for(const [id,body] of Object.entries(roles)){
  db.prepare("INSERT INTO users VALUES(?,?,'','',123,'')").run(id,id);
  if(body!==null)db.prepare("INSERT INTO society_entities VALUES('people',?,1,?)").run(id,JSON.stringify(body));
 }
 let beforeBatch=null,writes=0;
 const XILE_DB={prepare(sql){
  const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>stmt.run(...args)}}};
 },async batch(stmts){
  if(beforeBatch)beforeBatch();
  db.exec('BEGIN IMMEDIATE');writes++;
  try{const result=stmts.map(s=>({success:true,meta:{changes:s.run().changes}}));db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }};
 const env={XILE_DB,WORLD63_ROLE_CID_BACKFILL:'offline-precheck-v1',XILE_OWNER_UID:'owner'};
 const row=uid=>db.prepare("SELECT revision,body FROM society_entities WHERE entity_id=?").get(uid);
 const approval=async(uid,generation=1)=>({uid,generation,epochId,epochMs,roleProof:await roleBodyProof(uid,epochMs,generation,row(uid)?.revision??null,row(uid)?.body??'absent')});
 const run=plan=>backfillOrdinaryRoleCid(env,plan);
 const table=name=>db.prepare('SELECT * FROM '+name).all();
 return {db,row,table,approval,run,env,writes:()=>writes,hook:fn=>{beforeBatch=fn}};
}
test('retains existing generation and playable data; same-epoch replay has no writes',async()=>{
 const f=fixture({older:{generation:3,history:['保留'],lease:{unit:3}},other:{}}); const world=f.table('society_world')[0];
 const approval=await f.approval('older',3),money=f.table('users'),other=f.row('other');
 const r=await f.run(approval);
 assert.equal(r.status,'assigned');assert.equal(r.generation,3);
 assert.match(r.cid,/^[a-f0-9-]{36}$/);assert.equal(f.writes(),1);
 assert.deepEqual(JSON.parse(f.row('older').body),{generation:3,history:['保留'],lease:{unit:3},cid:r.cid});
 assert.deepEqual(f.row('other'),other);
 assert.deepEqual(f.table('users'),money);
 assert.equal(f.table('society_world')[0].body,world.body);
 assert.equal(f.table('society_world')[0].version,3);
 assert.equal(f.table('society_receipts').at(-1).delta,0);
 assert.deepEqual(await f.run(approval),{...r,status:'replayed'});assert.equal(f.writes(),1);
 f.db.close()
});
test('concurrent identical approval gets one CID; old transaction cannot overwrite receipt winner',async()=>{
 const f=fixture({older:{inventory:['保留']}}),plan=await f.approval('older');
 const result=await Promise.all([f.run(plan),f.run(plan)]);
 const assigned=result.filter(x=>x.status==='assigned');assert.equal(assigned.length,1);
 const winner=assigned[0];
 assert.ok(result.every(x=>x.status==='assigned'||x.status==='replayed'||x.reason==='compare-and-swap-conflict'||x.reason==='receipt-conflict'));
 assert.equal(JSON.parse(f.row('older').body).cid,winner.cid);
 assert.equal(JSON.parse(f.row('older').body).generation,1);
 assert.equal(f.table('society_receipts').length,3);
 assert.equal(f.table('society_world')[0].version,3);
 assert.deepEqual(await f.run(plan),{...winner,status:'replayed'});
 f.db.close()
});
test('rejects existing/malformed identity, cross-role approval and ineligible ordinary/privileged boundaries',async()=>{
 const f=fixture({older:{},other:{},native:{cid:'existing',generation:1},malformed:{cid:null},
  inherited:{generation:2},rental:{leasedHomeBuild:{diff:[],revision:9}},train:{railJourney:{generation:0}},
  metro:{metro2Journey:{generation:0}},bus:{busRide:{}},owner:{},admin:{},noRole:null});
 f.db.prepare('INSERT INTO shop_admins VALUES (?)').run('admin');
 const base=await f.approval('older');
 for(const [p,reason] of [
  [{...base,uid:'other'},'role-changed'],[{...base,epochMs:999},'wrong-world-or-role'],
  [await f.approval('native'),'existing-cid'],[await f.approval('malformed'),'existing-cid'],
  [await f.approval('inherited'),'generation-mismatch'],[await f.approval('rental'),'dependent-state'],
  [await f.approval('train'),'dependent-state'],[await f.approval('metro'),'dependent-state'],
  [await f.approval('bus'),'dependent-state'],[await f.approval('owner'),'privileged-role'],
  [await f.approval('admin'),'privileged-role'],[await f.approval('noRole'),'wrong-world-or-role']
 ])assert.deepEqual(await f.run(p),{ok:false,reason});
 assert.equal(f.writes(),0);assert.equal(f.table('society_receipts').length,2);f.db.close()
});
test('a change after the inspected row and a late write failure leave no CID or receipt',async()=>{
 const f=fixture({older:{history:['before']}}),stale=await f.approval('older');
 f.hook(()=>f.db.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run('{"history":["raced"]}','older'));
 assert.deepEqual(await f.run(stale),{ok:false,reason:'compare-and-swap-conflict'});
 f.hook(null);assert.equal(f.table('society_receipts').length,2);
 assert.deepEqual(JSON.parse(f.row('older').body),{history:['raced']});
 const latest=await f.approval('older');
 f.db.exec("CREATE TRIGGER fail_role_write BEFORE UPDATE ON society_entities BEGIN SELECT RAISE(ABORT,'fixture'); END");
 assert.deepEqual(await f.run(latest),{ok:false,reason:'batch-unavailable'});
 assert.equal(f.table('society_receipts').length,2);assert.equal(f.table('society_world')[0].version,2);
 assert.deepEqual(JSON.parse(f.row('older').body),{history:['raced']});f.db.close()
});
