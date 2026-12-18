import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {readProtectiveKit,wearProtectiveKit} from '../development/society/protective-kit.mjs';
import {buildWorld63ProtectionAuthorization} from '../development/society/world63-protection-authorization.mjs';
import {planWorld63ProtectionCounter,readWorld63CounterProof} from '../development/society/world63-protection-counter.mjs';

const uid='native-fixture-uid',other='other-fixture-user',legacy='legacy-fixture-user',epochKey='fixture-world-epoch-1',now=11_000;
const uidScope='a'.repeat(64),otherScope='b'.repeat(64),vest='kit-1-vest-stock01',helmet='kit-1-head-stock01';
const origin={room:'district-0-1:1',x:166,y:236};
const command=(op,instance,request='request-fixture-01')=>({op,firm:1,instance,request});
const stock=(state,item=vest)=>state.privateProtectionCounters[1].stock[item];
function setup(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY, frozen INTEGER, deposit INTEGER);
  INSERT INTO bank_accounts VALUES('native-fixture-uid',0,210),('other-fixture-user',0,90);`);
 sql.exec(readFileSync(new URL('../database/migrations/city2d-society.sql',import.meta.url),'utf8'));
 const db={prepare(query){
  const stmt=sql.prepare(query);
  return {all:()=>({results:stmt.all()}),first:()=>stmt.get(),bind(...vals){
   return {first:()=>stmt.get(...vals),run:()=>stmt.run(...vals)}
  }};
 }};
 const commit=(state,receipt,previous)=>{
  sql.exec('BEGIN');
  try{
   sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(
    receipt.actor,receipt.request,receipt.command,receipt.delta,receipt.version,now);
   for(const statement of writeState(db,state,receipt.version,previous))statement.run();
   sql.exec('COMMIT');
  }catch(error){sql.exec('ROLLBACK');throw error}
 };
 commit({now,people:{[uid]:{cid:'native-fixture-cid',generation:1},[other]:{cid:'other-fixture-cid',generation:1},[legacy]:{}},
  firms:[null,{city:0,sector:1,open:true}],
  privateProtectionCounters:{1:{kind:'world63-protection-counter-v1',epochKey,enabled:true,stock:{
   [vest]:{id:'vest-grade-4',remaining:46,revision:1,holder:null},
   [helmet]:{id:'helmet-grade-3',remaining:14,revision:1,holder:null}
  }}}
 },{actor:'',request:'initial-fixture',command:'initial-fixture',delta:0,version:1});
 return {sql,db,commit};
}
function context(read,who=uid){
 return {...read,verifiedUid:who,worldScope:who===uid?uidScope:otherScope,epochKey,verifiedPresence:origin};
}
function proof(read,instance=vest,which=uid){
 const ctx=context(read,which),actor=read.state.people[which];
 return readWorld63CounterProof({...read,epochKey},{uid:which,cid:actor?.cid,generation:actor?.generation,
  worldScope:ctx.worldScope,instance,version:read.version});
}
const savePlan=(box,read,plan)=>box.commit(plan.state,plan.receipt,read.previous);
function saveActor(box,read,actor,request){
 box.commit({...read.state,people:{...read.state.people,[uid]:actor}},
  {actor:uid,request,command:'isolated-authorized-fixture',delta:0,version:read.version+1},read.previous);
}

test('unregistered and pre-CID actors cannot borrow; only a configured matching in-game cabinet item is accepted',async()=>{
 const box=setup();
 try{
  const r=await readState(box.db),b=command('borrow',vest);
  for(const u of [legacy,'no-player-yet'])assert.equal(planWorld63ProtectionCounter(context(r,u),b).reason,'native-role-required');
  assert.equal(planWorld63ProtectionCounter({...context(r),verifiedPresence:null},b).reason,'cabinet-unverified');
  assert.equal(planWorld63ProtectionCounter({...context(r),epochKey:'different-fixture-epoch'},b).reason,'no-verified-stock');
  assert.equal(planWorld63ProtectionCounter(context(r),command('borrow','kit-1-not-issued1')).reason,'no-verified-stock');
  assert.equal(planWorld63ProtectionCounter(context(r),{...b,cid:'native-fixture-cid'}).reason,'invalid-request');
  assert.equal(r.version,1);assert.equal(stock(r.state).holder,null);
  assert.equal(proof(r),null);
 }finally{box.sql.close()}
});

test('custody and stock are committed together once, away from the public firm fields',async()=>{
 const box=setup();
 try{
  const before=await readState(box.db);
  const first=planWorld63ProtectionCounter(context(before),command('borrow',vest));
  const rival=planWorld63ProtectionCounter(context(before,other),command('borrow',vest,'request-fixture-peer'));
  assert.equal(first.ok,true);assert.equal(rival.ok,true);
  assert.equal(first.receipt.delta,0);
  savePlan(box,before,first);
  assert.throws(()=>savePlan(box,before,rival),/society_conflict/);
  const saved=await readState(box.db);
  assert.equal(saved.version,2);
  assert.equal(planWorld63ProtectionCounter(context(saved,other),command('borrow',vest)).reason,'already-held');
  assert.deepEqual(saved.state.firms[1],before.state.firms[1]);
  assert.doesNotMatch(JSON.stringify(saved.state.firms[1]),/stock01|fixture-uid|privateProtection/);
  assert.equal(proof(saved).issuerRevision,2);
  assert.equal(proof(saved,vest,other),null);
  const bank=box.sql.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid);
  assert.equal(bank.deposit,210);
  assert.equal(box.sql.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(uid).n,1);
 }finally{box.sql.close()}
});

test('the same firm returns the exact worn instance, preserves the other slot, and keeps all recorded wear',async()=>{
 const box=setup();
 try{
  let r=await readState(box.db);
  for(const [item,id] of [[vest,'request-fixture-vest'],[helmet,'request-fixture-head']]){
   savePlan(box,r,planWorld63ProtectionCounter(context(r),command('borrow',item,id)));
   r=await readState(box.db);
   const authorize=buildWorld63ProtectionAuthorization({readIssuedProtection:asked=>readWorld63CounterProof({...r,epochKey},asked)});
   const equipped=await authorize({...context(r),actor:r.state.people[uid]},
    {op:'equip',slot:item===vest?'vest':'helmet',instance:item,ifVersion:r.version,request:id+'-wear'});
   assert.equal(equipped.ok,true);
   saveActor(box,r,equipped.actor,id+'-wear');
   r=await readState(box.db);
  }
  const role=r.state.people[uid],local=readProtectiveKit(role);
  const used=wearProtectiveKit(role.vitals.protectionSlots,local,46);
  saveActor(box,r,{...role,vitals:{...role.vitals,protectionSlots:used.record}},'request-fixture-neutral-contact');
  r=await readState(box.db);
  assert.equal(planWorld63ProtectionCounter(context(r,other),command('return',vest)).reason,'unverified-holder');
  const ret=planWorld63ProtectionCounter(context(r),command('return',vest,'request-fixture-return'));
  assert.equal(ret.ok,true);savePlan(box,r,ret);
  r=await readState(box.db);
  assert.deepEqual(readProtectiveKit(r.state.people[uid]).worn.map(x=>x.slot),['helmet']);
  assert.equal(proof(r),null);assert.equal(proof(r,helmet).durability,14);
  assert.equal(stock(r.state).holder,null);assert.equal(stock(r.state).remaining,0);
  assert.equal(planWorld63ProtectionCounter(context(r),command('return',vest,'request-fixture-return')).reason,'unverified-holder');
  savePlan(box,r,planWorld63ProtectionCounter(context(r),command('borrow',vest,'request-fixture-again')));
  r=await readState(box.db);assert.equal(proof(r).durability,0);
  // A grant revised by reissue can still be returned without re-equipping it.
  assert.equal(planWorld63ProtectionCounter(context(r),command('return',vest,'request-fixture-return2')).ok,true);
 }finally{box.sql.close()}
});

test('a recorded backend fault rolls back custody, stock and receipt together',async()=>{
 const box=setup();
 try{
  const r=await readState(box.db),p=planWorld63ProtectionCounter(context(r),command('borrow',vest));
  box.sql.exec(`CREATE TRIGGER injected_fixture_fault BEFORE INSERT ON society_entities
   WHEN NEW.kind='people' AND NEW.entity_id='native-fixture-uid' BEGIN SELECT RAISE(ABORT,'fixture fault'); END;`);
  assert.throws(()=>savePlan(box,r,p),/fixture fault/);
  const after=await readState(box.db);
  assert.equal(after.version,r.version);
  assert.equal(proof(after),null);
  assert.equal(stock(after.state).holder,null);
  assert.equal(box.sql.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(uid).n,0);
 }finally{box.sql.close()}
});

test('the actual map projection exposes neither the private cabinet stock nor role custody to either player',()=>{
 const world=create(1_825_000_000_000);
 world.format=2;
 world.people[uid]={cid:'native-projection-fixture',generation:1};
 world.people[other]={cid:'other-projection-fixture',generation:1};
 world.firms[1].open=true;
 world.privateProtectionCounters={1:{kind:'world63-protection-counter-v1',enabled:true,epochKey,stock:{
  [vest]:{id:'vest-grade-4',revision:1,remaining:46,holder:null},
  [helmet]:{id:'helmet-grade-3',revision:1,remaining:14,holder:null}
 }}};
 const grant=planWorld63ProtectionCounter(context({state:world,version:4}),command('borrow',vest));
 assert.equal(grant.ok,true);
 for(const actorId of [uid,other]){
  const actual=view(grant.state,actorId,[0]);
  assert.ok(actual.me);assert.ok(actual.firms[1]);
  const serialized=JSON.stringify(actual);
  for(const key of [vest,helmet,'privateProtectionCounters','privateProtectionCustody',epochKey])
   assert.equal(serialized.includes(key),false,key);
 }
});
