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
(national?test:test.skip)('the real isolated lineage batch revalidates same-UID portal activity after planning',async t=>{
 for(const own of [true,false])await t.test(own?'interleaved own banking aborts all lineage writes':'another account banking does not obstruct lawful succession',async t=>{
  const f=createIsolatedLineageHomeFixture(now),{env}=f,db=env.db,sql=env.XILE_DB;
  t.after(()=>db.close());const qa=await guest(db,900),other=await guest(db,800),state=create(now);
  const rent={type:'lease',unit},cost=act(state,qa.id,rent);assert.equal(cost,-60);
  const actor=grantOld(state,qa.id),lease=actor.lease;
  db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
  const receipt=(uid,k,command,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(uid,k,command,delta,v,now);
  const applyBatch=sql.batch;
  await applyBatch([receipt('',epoch.request_id,epoch.command,0,2),...writeState(sql,state,2)]);
  await applyBatch([receipt(qa.id,'original-rent',JSON.stringify(rent),cost,3),...writeState(sql,state,3)]);
  const oldView=await readState(sql);
  db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)')
   .run(event,qa.id,f.world,epoch.request_id,now,now,oldCid,2,JSON.stringify(lease),newCid);
  let injected=0;
  sql.batch=stmts=>{
   sql.batch=applyBatch;
   assert.equal(stmts.length,3);injected++;
   const uid=own?qa.id:other.id,bank=db.prepare("INSERT INTO bank_events VALUES(?,?,?,?,?)");
   db.exec('BEGIN IMMEDIATE');
   bank.run(uid,'ordinary-bank-withdraw','withdraw',1,'2000-01-01T00:00:00Z');
   bank.run(uid,'ordinary-bank-redeposit','deposit',1,'2000-01-01T00:00:01Z');
   db.exec('COMMIT');
   assert.equal(db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version,3);
   return applyBatch(stmts);
  };
  const req=()=>new Request(f.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+qa.token},
   body:JSON.stringify({event,nextCid:newCid,world:f.world})});
  const result=await f.apply(req()),r=await readState(sql);
  assert.equal(injected,1);assert.equal(result.status,own?409:201,await result.clone().text());
  assert.equal(r.version,own?3:4);assert.equal(r.state.people[qa.id].cid,own?oldCid:newCid);
  if(own){
   assert.equal((await result.json()).code,'race-retry');
   assert.equal(r.previous.get('people/'+qa.id),oldView.previous.get('people/'+qa.id));
  }
  const rows=db.prepare('SELECT delta FROM society_receipts WHERE request_id=?').all('isolated-lineage-home:'+event);
  assert.deepEqual(rows.map(r=>r.delta),own?[]:[0]);
  assert.equal(db.prepare('SELECT count(*) n FROM bank_events').get().n,2);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(qa.id).deposit,900+cost);
  if(own)assert.equal((await f.apply(req())).status,201,'retry on a fresh snapshot must succeed');
 });
});
