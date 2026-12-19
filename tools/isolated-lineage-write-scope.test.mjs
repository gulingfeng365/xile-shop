import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {create,act} from '../development/society/model.mjs';
import {guest} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {planIsolatedRoleLeaseBatch,proveIsolatedRoleLeaseWriteScope} from './isolated-lineage-write-scope.mjs';

const now=120*shiftMs,epoch={request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:now};
const event='fixture-only-one-direction',oldCid='registered-old-life',newCid='registered-future-life',version=3;
const unit=wards.findIndex(x=>x.city===0);
const key=(uid,cid,g,lease)=>createHash('sha256').update(JSON.stringify([uid,cid,g,epoch.request_id,now,lease.unit,lease.until])).digest('hex');
const grantOld=(s,uid)=>{
 const p=s.people[uid];p.cid=oldCid;p.generation=2;p.deceased=true;p.lifeStatus='deceased';p.health=0;
 p.bag[6]=1;
 p.leasedHomeBuild={leaseKey:key(uid,oldCid,2,p.lease),revision:2,diff:{floor:1}};
 return p;
};
function proposed(affect=null){
 const uid='safe-fixture-actor',before=create(now);
 assert.equal(act(before,uid,{type:'lease',unit}),-60);before.format=2;
 const old=grantOld(before,uid),nextState=structuredClone(before);
 const next=nextState.people[uid];next.cid=newCid;next.generation++;
 next.health=100;delete next.deceased;delete next.lifeStatus;
 next.leasedHomeBuild.leaseKey=key(uid,newCid,3,next.lease);
 const previous=new Map(['people','firms','npcs','cases','projects'].flatMap(kind=>
  Object.entries(before[kind]||{}).map(([k,v])=>[kind+'/'+k,JSON.stringify(v)])));
 const command={type:'isolatedLineageHome',event,world:'isolated-lineage-home',
  epoch:epoch.request_id,epochMs:now,fromCid:oldCid,toCid:newCid,generation:3,
  lease:[old.lease.city,old.lease.unit,old.lease.until]};
 if(affect)affect({next,nextState,command,uid});
 const batch=planIsolatedRoleLeaseBatch({nextState,previous,version,uid,event,now,command:JSON.stringify(command)});
 return {before,version,uid,event,newCid,epoch,now,batch}
}

(national?test:test.skip)('read-only proof accepts three exact bound writes and retains a frozen proof of the checked plan',()=>{
 const draft=proposed(),saved=structuredClone(draft.batch);
 const check=proveIsolatedRoleLeaseWriteScope(draft);
 assert.equal(check.ok,true);assert.equal(check.steps.length,3);
 assert.deepEqual(draft.batch,saved);assert.deepEqual(check.steps,saved);
 draft.batch[0].args[3]=-50;
 assert.equal(check.steps[0].args[3],0);
 assert.throws(()=>{check.steps[0].args[3]=1},TypeError);
});

(national?test:test.skip)('directional proof rejects wallet/company, other actor, new lease, layout edits and reversed role',async t=>{
 for(const [name,change,reason] of [
  ['add firm cash to role transaction',x=>{x.nextState.firms[6].cash+=99},'non-role-entity-write'],
  ['extra neighborhood actor',x=>{x.nextState.people['other-account']={bag:{6:99}}},'non-role-entity-write'],
  ['quietly renew the current lease',x=>{x.next.lease.until++},'unapproved-lease-change'],
  ['swap dwelling but keep same account',x=>{x.next.lease.unit++},'unapproved-lease-change'],
  ['retouch inherited decor',x=>{x.next.leasedHomeBuild.diff.floor=2},'other-character-or-layout-write'],
  ['quietly inflate personal bag',x=>{x.next.bag[6]++},'other-character-or-layout-write'],
  ['rewind the generation',x=>{x.next.generation--},'wrong-transition-direction'],
  ['embed payment instructions in the receipt',x=>{x.command.creditBalance=300},'receipt-scope-or-nonzero'],
  ['change world funds',x=>{x.nextState.treasury+=400},'other-world-write'],
 ])await t.test(name,()=>{
  assert.deepEqual(proveIsolatedRoleLeaseWriteScope(proposed(change)),{ok:false,reason});
 });
 const debit=proposed();debit.batch[0].args[3]=-1;
 assert.deepEqual(proveIsolatedRoleLeaseWriteScope(debit),{ok:false,reason:'receipt-scope-or-nonzero'});
 const hidden=proposed();
 hidden.batch.push({sql:'UPDATE bank_accounts SET deposit=deposit+1 WHERE user_id=?',args:[hidden.uid]});
 assert.deepEqual(proveIsolatedRoleLeaseWriteScope(hidden),{ok:false,reason:'extra-or-unknown-statements'});
 const swapped=proposed();swapped.batch.reverse();
 assert.deepEqual(proveIsolatedRoleLeaseWriteScope(swapped),{ok:false,reason:'extra-or-unknown-statements'});
});

(national?test:test.skip)('the isolated decision actually commits the same proved role/lease batch and no account balance posting',async t=>{
 const f=createIsolatedLineageHomeFixture(now),{env}=f,db=env.db,sql=env.XILE_DB;
 t.after(()=>db.close());const qa=await guest(db,900),state=create(now);
 const rent={type:'lease',unit},cost=act(state,qa.id,rent);assert.equal(cost,-60);
 const actor=grantOld(state,qa.id),lease=actor.lease;
 const before=()=>db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const receipt=(uid,k,command,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(uid,k,command,delta,v,now);
 await sql.batch([receipt('',epoch.request_id,epoch.command,0,2),...writeState(sql,state,2)]);
 await sql.batch([receipt(qa.id,'prior-original-rent',JSON.stringify(rent),cost,3),...writeState(sql,state,3)]);
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(event,qa.id,f.world,epoch.request_id,now,now,oldCid,2,JSON.stringify(lease),newCid);
 const money=before();
 const req=()=>new Request(f.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+qa.token},
  body:JSON.stringify({event,nextCid:newCid,world:f.world})});
 const accepted=await f.apply(req());assert.equal(accepted.status,201,await accepted.clone().text());
 const r=await readState(sql),after=r.state.people[qa.id];
 assert.equal(r.version,4);assert.equal(after.cid,newCid);assert.equal(after.generation,3);
 assert.deepEqual(after.bag,actor.bag);assert.deepEqual(after.lease,lease);
 assert.deepEqual(before(),money);
 const audit=db.prepare('SELECT actor,delta,version FROM society_receipts WHERE request_id=?').get('isolated-lineage-home:'+event);
 assert.deepEqual({...audit},{actor:qa.id,delta:0,version:4});
 assert.equal((await f.apply(req())).status,200);
 assert.equal((await readState(sql)).version,4);
});
