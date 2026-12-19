import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLineageRecoveryFixture} from './isolated-lineage-recovery.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act,quote} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

const initial=120*shiftMs,epoch='national-initial-world.formal.v2',event='terminal-with-scoped-backup';
const oldCid='old-retained-registry-cid',nextCid='new-auditable-registry-cid';

async function project(t){
 const d=createIsolatedLineageRecoveryFixture(initial),{env}=d,sql=env.XILE_DB,db=env.db;
 t.after(()=>db.close());
 const a=await guest(db,1500),b=await guest(db,850),base=create(initial);
 const unit=wards.findIndex(w=>w.city===0),rent={type:'lease',unit};
 const rentDelta=act(base,a.id,rent);assert.equal(rentDelta,-60);
 const before=base.people[a.id],lease=before.lease;
 Object.assign(before,{cid:oldCid,generation:2});
 const key=createHash('sha256').update(JSON.stringify([a.id,oldCid,2,epoch,initial,lease.unit,lease.until])).digest('hex');
 before.leasedHomeBuild={leaseKey:key,diff:{floor:1},revision:2};
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(base));
 const rc=(by,id,cmd,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(by,id,typeof cmd==='string'?cmd:JSON.stringify(cmd),delta,v,initial);
 await sql.batch([rc('',epoch,'initial-national-world',0,2),...writeState(sql,base,2)]);
 await sql.batch([rc(a.id,'original-paid-rent',rent,rentDelta,3),...writeState(sql,base,3)]);
 const purchase=async (who,id)=>{
  const r=await readState(sql),firm=6,price=quote(r.state.firms[firm]);
  const cmd={type:'shop',firm,price},delta=act(r.state,who.id,cmd);
  assert.equal(delta,-price);
  await sql.batch([rc(who.id,id,cmd,delta,r.version+1),...writeState(sql,r.state,r.version+1,r.previous)]);
  return {price,delta}
 };
 // Existing legal personal ledger evidence survives independently of rollback.
 await purchase(a,'old-paid-carry-bag');
 const r=await readState(sql),p=r.state.people[a.id];p.deceased=true;p.lifeStatus='deceased';p.health=0;
 await sql.batch(writeState(sql,r.state,r.version+1,r.previous));
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(event,a.id,d.world,epoch,initial,initial,oldCid,2,JSON.stringify(lease),nextCid);
 const evidence=await d.capture(a.id);assert.equal(evidence.status,'scoped-backup-restored');
 const auth=()=>new Request(d.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+a.token},
  body:JSON.stringify({event,nextCid,world:d.world})});
 assert.equal((await d.apply(auth())).status,201);
 assert.deepEqual(await d.seal(a.id,evidence.token,event),{status:'sealed'});
 const query=key=>db.prepare('SELECT * FROM '+key+' ORDER BY rowid').all();
 const snapshot=()=>Object.fromEntries(['society_world','society_entities','society_receipts',
  'users','bank_accounts','bank_events','wallet_ledger','orders'].map(name=>[name,query(name)]));
 const undo=(scope='role-only',uid=a.id)=>d.undo({uid,token:evidence.token,scope});
 return {d,sql,db,a,b,purchase,undo,snapshot,priorBody:r.state.people[a.id],evidence};
}

(national?test:test.skip)('legitimate new game commerce blocks the affected UID inverse and a whole-world reset',async t=>{
 const q=await project(t),order=await q.purchase(q.a,'post-forward-legitimate-food');
 const stable=q.snapshot(),r=await readState(q.sql);
 assert.equal(r.state.people[q.a.id].bag[6],2);
 assert.equal(r.state.people[q.a.id].cid,nextCid);
 assert.equal(stable.society_receipts.find(x=>x.request_id==='post-forward-legitimate-food').delta,order.delta);
 assert.deepEqual(await q.undo('whole-world'),{status:'held',reason:'global-rollback-not-supported'});
 assert.deepEqual(await q.undo(),{status:'held',reason:'new-personal-activity'});
 assert.deepEqual(q.snapshot(),stable);
});

(national?test:test.skip)('new account-bank event holds even if the world version did not advance',async t=>{
 const q=await project(t),head=(await readState(q.sql)).version;
 // Existing account bank schema applies the original withdrawal trigger;
 // no D1/production account is present in this rehearsal.
 q.db.prepare("INSERT INTO bank_events VALUES(?,?, 'withdraw',1,'2000-01-01T00:00:00Z')").run(q.a.id,'later-normal-bank-withdraw');
 assert.equal((await readState(q.sql)).version,head);
 const after=q.snapshot();
 assert.equal(after.bank_events.find(e=>e.request_id==='later-normal-bank-withdraw').amount,1);
 assert.deepEqual(await q.undo(),{status:'held',reason:'new-personal-activity'});
 assert.deepEqual(q.snapshot(),after);
});

(national?test:test.skip)('only the historical role is restored; unrelated live purchase, wallets and both CID receipts are retained',async t=>{
 const q=await project(t);await q.purchase(q.b,'unrelated-new-purchase');
 const afterPurchase=q.snapshot(),head=(await readState(q.sql)).version;
 assert.deepEqual(await q.undo('role-only',q.b.id),{status:'held',reason:'backup-scope'});
 // Prove a rejected storage commit doesn't leave an inverse receipt behind.
 q.db.exec(`CREATE TRIGGER fixture_undo_abort BEFORE UPDATE ON society_entities
  WHEN NEW.kind='people' AND json_extract(NEW.body,'$.generation')=2
  BEGIN SELECT RAISE(ABORT,'fixture_undo_write_failed'); END;`);
 assert.deepEqual(await q.undo(),{status:'held',reason:'inverse-transaction-rolled-back'});
 assert.deepEqual(q.snapshot(),afterPurchase);
 q.db.exec('DROP TRIGGER fixture_undo_abort');
 assert.deepEqual(await q.undo(),{status:'scoped-restore-committed'});
 const restored=await readState(q.sql),old=restored.state.people[q.a.id];
 assert.equal(restored.version,head+1);assert.equal(old.cid,oldCid);assert.equal(old.generation,2);
 assert.equal(old.deceased,true);assert.deepEqual(old,q.priorBody);
 assert.equal(restored.state.people[q.b.id].bag[6],1);
 const after=q.snapshot();
 for(const key of ['users','bank_accounts','bank_events','wallet_ledger','orders'])
  assert.deepEqual(after[key],afterPurchase[key]);
 assert.equal(after.society_world[0].body,afterPurchase.society_world[0].body);
 assert.deepEqual(after.society_receipts.slice(0,-1),afterPurchase.society_receipts);
 const forward=after.society_receipts.find(r=>r.request_id==='isolated-lineage-home:'+event);
 assert.equal(JSON.parse(forward.command).toCid,nextCid);assert.equal(JSON.parse(forward.command).fromCid,oldCid);
 const inverse=after.society_receipts.find(r=>r.request_id==='isolated-lineage-undo:'+event);
 assert.equal(inverse.delta,0);assert.equal(JSON.parse(inverse.command).forwardVersion,forward.version);
 assert.deepEqual(await q.undo(),{status:'already-restored'});
 assert.deepEqual(q.snapshot(),after);
});
