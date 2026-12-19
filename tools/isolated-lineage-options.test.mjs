import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {delta,generate} from '../site/city2d-build-model.js';
import {create,act} from '../development/society/model.mjs';
import {guest} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {apartment,wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';

const now=120*shiftMs,epoch={request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:now};
const event='fixture-only-one-direction',oldCid='registered-old-life',newCid='registered-future-life',version=3;
const unit=wards.findIndex(x=>x.city===0);
const key=(uid,cid,g,lease)=>createHash('sha256').update(JSON.stringify([uid,cid,g,epoch.request_id,now,lease.unit,lease.until])).digest('hex');
const grantOld=(s,uid)=>{
 const p=s.people[uid];p.cid=oldCid;p.generation=2;p.deceased=true;p.lifeStatus='deceased';p.health=0;
 p.bag[6]=1;
 p.leasedHomeBuild={leaseKey:key(uid,oldCid,2,p.lease),revision:2,diff:(()=>{const plan=generate(apartment(unit).id+':1');plan.floor=1;return delta(apartment(unit).id+':1',plan)})()};
 return p;
};
const mode='isolated-own-lineage-joined-v1',intent='fixture-consent',expires=now+10000;
async function setup(t,enabled){
 const f=makeIsolatedLineageOptions({initial:now,...enabled&&{mode}}),{db,env}=f,sql=env.XILE_DB;
 t.after(()=>db.close());const qa=await guest(db,900),other=await guest(db,800),state=create(now);
 const rent={type:'lease',unit},cost=act(state,qa.id,rent);assert.equal(cost,-60);
 const model=fleet.findIndex(x=>x[4]==='sedan'),price=quoteCar(model).total;
 const car={type:'registerCar',city:0,model,price};
 db.prepare('UPDATE bank_accounts SET deposit=? WHERE user_id=?').run(500000,qa.id);
 db.prepare('UPDATE users SET balance=? WHERE id=?').run(14,qa.id);
 const actor=state.people[qa.id],lease=actor.lease;
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const receipt=(uid,k,cmd,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(uid,k,cmd,delta,v,now);
 await sql.batch([receipt('',epoch.request_id,epoch.command,0,2),...writeState(sql,state,2)]);
 await sql.batch([receipt(qa.id,'original-rent',JSON.stringify(rent),cost,3),...writeState(sql,state,3)]);
 assert.equal(act(state,qa.id,car),-price);
 grantOld(state,qa.id);
 await sql.batch([receipt(qa.id,'original-car-invoice',JSON.stringify(car),-price,4),...writeState(sql,state,4)]);
 const uid=qa.id,w=f.world,e=epoch.request_id;
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(event,uid,w,e,now,now,oldCid,2,JSON.stringify(lease),newCid);
 db.prepare('INSERT INTO shared_canonical_role VALUES(?,?,?,?,?,?)').run(w,e,oldCid,uid,'human',2);
 db.prepare('INSERT INTO shared_terminal_read VALUES(?,?,?,?,?,?,?,1)').run(event,w,e,oldCid,uid,2,'terminal-proof');
 db.prepare("INSERT INTO human_terminal_read VALUES(?,?,?,?,?,?,?,?,'life.ended',1,'confirmed-death')")
  .run(event,w,e,uid,oldCid,2,now,'terminal-proof');
 db.prepare('INSERT INTO human_world_read VALUES(?,?,4)').run(w,e);
 db.prepare("INSERT INTO human_consent_read VALUES(?,?,?,?,?,?,?,?, 'create-own','consent-proof',1,1,?)")
  .run(intent,event,w,e,uid,oldCid,2,newCid,expires);
 db.prepare("INSERT INTO human_avatar_read VALUES(?,?,?,'own',?,NULL,'owned','available',0,?,?,'reservation-proof',5,?,?,2)")
  .run(newCid,w,e,uid,event,uid,expires+10,oldCid);
 const req=(p,body,as=qa,accept='application/json')=>new Request('http://127.0.0.1/__lineage_qa/'+p,
  {method:body?'POST':'GET',headers:{Cookie:'__Host-xile_session='+as.token,Accept:accept},body:body&&JSON.stringify(body)});
 const status=await f.fetch(req('preview?'+new URLSearchParams({terminal:event,intent})));
 assert.equal(status.status,200,await status.clone().text());assert.equal(status.headers.get('Cache-Control'),'private, no-store');
 const z=await status.json();assert.equal(z.status,'preview-only');assert.equal(z.actorKind,'human');
 assert.deepEqual(z.basis,{worldId:w,epochId:e,worldVersion:4,terminalEvent:event,terminalReceipt:'terminal-proof',
  consentReceipt:'consent-proof',fromCid:oldCid,fromGeneration:2,nextCid:newCid,reservationReceipt:'reservation-proof',
  reservationRevision:5,validUntil:expires});
 const execute=(as=qa,basis=z.basis)=>f.fetch(req('execute',{terminal:event,intent,basis},as));
 const read=()=>({
  person:db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid),
  head:db.prepare('SELECT * FROM society_world').get(),
  bank:db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all(),
  receipts:db.prepare('SELECT * FROM society_receipts ORDER BY version,actor').all()
 });
 const result=(as=qa,accept,extra='')=>f.fetch(req('options?terminal='+event+extra,null,as,accept));
 return {db,sql,f,z,execute,result,read,qa,other,plate:actor.caravan.plate,price};
}
(national?test:test.skip)('only the authenticated original owner sees currently confirmed role choice and coarse categories, with original return still active',async t=>{
 const q=await setup(t,false),prior=q.read();
 assert.equal((await q.result(q.other)).status,404);
 assert.equal((await q.result(q.qa,'application/json','&uid='+q.qa.id)).status,400);
 assert.equal((await q.f.fetch(new Request('http://127.0.0.1/__lineage_qa/options?terminal='+event))).status,401);
 const r=await q.result(),j=await r.json();
 assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 assert.deepEqual(j,{status:'preview-only',returnTo:'/open-world',readOnly:true,
  options:[{label:'本人新角色',generation:3}],personalCategories:['apartment','vehicle','wallet','backpack']});
 for(const forbidden of [q.plate,q.qa.id,oldCid,newCid,'terminal-proof','consent-proof','reservation-proof','validUntil','basis','deposit','balance','vehicleInstanceId','parking','leaseKey'])
  assert.ok(!JSON.stringify(j).includes(forbidden),forbidden);
 const html=await (await q.result(q.qa,'text/html')).text();
 assert.match(html,/本人新角色（第 3 代）/);assert.match(html,/原租约与装修/);assert.match(html,/href="[/]open-world"/);
 assert.doesNotMatch(html,/联邦币|<form|<button|<script|\/execute/);
 assert.ok(!html.includes(q.plate));assert.equal((await q.execute()).status,404);
 assert.deepEqual(q.read(),prior);
 q.db.prepare('UPDATE human_consent_read SET active=0 WHERE intent=?').run(intent);
 assert.deepEqual(await (await q.result()).json(),{...j,status:'waiting',options:[]});
 q.db.prepare('UPDATE human_consent_read SET active=1 WHERE intent=?').run(intent);
 q.f.clock(expires);
 assert.deepEqual(await (await q.result()).json(),{...j,status:'waiting',options:[]});
 assert.deepEqual(q.read(),prior);
 const x=await setup(t,true);
 assert.equal((await x.execute()).status,201);
 const done=await (await x.result()).json();
 assert.deepEqual(done,{status:'completed',readOnly:true,options:[],personalCategories:[],returnTo:'/open-world',
  resultPath:'/__lineage_qa/result?terminal='+event});
});
