import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {create,act} from '../development/society/model.mjs';
import {guest} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';
import {makeIsolatedJoinedLineage} from './isolated-lineage-preview-execution.mjs';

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
const mode='isolated-own-lineage-joined-v1',intent='fixture-consent',expires=now+10000;
async function setup(t,enabled){
 const f=makeIsolatedJoinedLineage({initial:now,...enabled&&{mode}}),{db,env}=f,sql=env.XILE_DB;
 t.after(()=>db.close());const qa=await guest(db,900),other=await guest(db,800),state=create(now);
 const rent={type:'lease',unit},cost=act(state,qa.id,rent);assert.equal(cost,-60);
 const actor=grantOld(state,qa.id),lease=actor.lease;
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const receipt=(uid,k,cmd,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(uid,k,cmd,delta,v,now);
 await sql.batch([receipt('',epoch.request_id,epoch.command,0,2),...writeState(sql,state,2)]);
 await sql.batch([receipt(qa.id,'original-rent',JSON.stringify(rent),cost,3),...writeState(sql,state,3)]);
 const uid=qa.id,w=f.world,e=epoch.request_id;
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(event,uid,w,e,now,now,oldCid,2,JSON.stringify(lease),newCid);
 db.prepare('INSERT INTO shared_canonical_role VALUES(?,?,?,?,?,?)').run(w,e,oldCid,uid,'human',2);
 db.prepare('INSERT INTO shared_terminal_read VALUES(?,?,?,?,?,?,?,1)').run(event,w,e,oldCid,uid,2,'terminal-proof');
 db.prepare("INSERT INTO human_terminal_read VALUES(?,?,?,?,?,?,?,?,'life.ended',1,'confirmed-death')")
  .run(event,w,e,uid,oldCid,2,now,'terminal-proof');
 db.prepare('INSERT INTO human_world_read VALUES(?,?,3)').run(w,e);
 db.prepare("INSERT INTO human_consent_read VALUES(?,?,?,?,?,?,?,?, 'create-own','consent-proof',1,1,?)")
  .run(intent,event,w,e,uid,oldCid,2,newCid,expires);
 db.prepare("INSERT INTO human_avatar_read VALUES(?,?,?,'own',?,NULL,'owned','available',0,?,?,'reservation-proof',5,?,?,2)")
  .run(newCid,w,e,uid,event,uid,expires+10,oldCid);
 const req=(p,body,as=qa)=>new Request('http://127.0.0.1/__lineage_qa/'+p,
  {method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+as.token},body:body&&JSON.stringify(body)});
 const status=await f.fetch(req('preview?'+new URLSearchParams({terminal:event,intent})));
 assert.equal(status.status,200,await status.clone().text());assert.equal(status.headers.get('Cache-Control'),'private, no-store');
 const z=await status.json();assert.equal(z.status,'preview-only');assert.equal(z.actorKind,'human');
 assert.deepEqual(z.basis,{worldId:w,epochId:e,worldVersion:3,terminalEvent:event,terminalReceipt:'terminal-proof',
  consentReceipt:'consent-proof',fromCid:oldCid,fromGeneration:2,nextCid:newCid,reservationReceipt:'reservation-proof',
  reservationRevision:5,validUntil:expires});
 const execute=(as=qa,basis=z.basis)=>f.fetch(req('execute',{terminal:event,intent,basis},as));
 const read=()=>({
  person:db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid),
  head:db.prepare('SELECT * FROM society_world').get(),
  bank:db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),
  receipts:db.prepare('SELECT * FROM society_receipts ORDER BY version,actor').all()
 });
 return {db,sql,f,z,execute,read,qa,other};
}
(national?test:test.skip)('709a read evidence is not execution permission and cannot outlive c822 current authority',async t=>{
 await t.test('original joint positive, same-owner-only and clock-bound',async t=>{
  const a=await setup(t,true),before=a.read();
  assert.equal((await a.execute(a.other)).status,409);
  assert.equal((await a.execute(a.qa,{...a.z.basis,epochId:'wrong-epoch'})).status,409);
  assert.equal((await a.execute(a.qa,{...a.z.basis,fromGeneration:1})).status,409);
  assert.deepEqual(a.read(),before);
  const r=await a.execute();assert.equal(r.status,201,await r.clone().text());
  const after=a.read(),role=JSON.parse(after.person.body);
  assert.equal(role.cid,newCid);assert.equal(role.generation,3);
  assert.deepEqual(after.bank,before.bank);assert.deepEqual(role.lease,JSON.parse(before.person.body).lease);
  assert.deepEqual(after.receipts.slice(0,-1),before.receipts);assert.equal(after.receipts.at(-1).delta,0);
  assert.equal((await a.execute()).status,409,'old preview version is no longer executable');
  assert.deepEqual(a.read(),after);
 });
 await t.test('no mode grants preview only; exact consent expiration also closes execution',async t=>{
  const a=await setup(t,false),before=a.read();
  assert.equal((await a.execute()).status,404);assert.deepEqual(a.read(),before);
  const b=await setup(t,true),pre=b.read();b.f.clock(expires);
  const r=await b.execute();assert.equal(r.status,409);assert.equal((await r.json()).code,'preview-stale');
  assert.deepEqual(b.read(),pre);
 });
 for(const expiryInstead of [false,true])await t.test((expiryInstead?'expiration':'revocation')+' immediately before the batch aborts the original CAS',async t=>{
  const a=await setup(t,true),before=a.read(),batch=a.sql.batch;let checked=false;
  a.sql.batch=steps=>{
   checked=true;a.sql.batch=batch;
   assert.equal(steps.length,3);
   if(expiryInstead)a.f.clock(expires);
   else a.db.prepare('UPDATE human_consent_read SET active=0 WHERE intent=?').run(intent);
   return batch(steps);
  };
  const r=await a.execute();assert.equal(r.status,409,await r.clone().text());assert.equal((await r.json()).code,'race-retry');
  assert.equal(checked,true);assert.deepEqual(a.read(),before);
  assert.equal(a.db.prepare('SELECT active FROM human_consent_read WHERE intent=?').get(intent).active,expiryInstead?1:0);
 });
});
