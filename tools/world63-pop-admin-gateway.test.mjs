// Exercise the current source session reader with two independent in-memory
// databases. No Worker snapshots, operator bindings or production cookies.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {national} from '../site/city2d-grid.js';
import {guest,sandbox} from '../development/society/preview.mjs';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {adminCounter,adminSchema,realm} from '../development/society/world63-pop-admin-counter.mjs';
import {multiServiceGateway} from '../development/society/world63-pop-multi-service-gateway.mjs';
import {services,flagKey,uidKey,multiServiceMode} from '../development/society/world63-pop-multi-service-registry.mjs';

test('municipal pilot uses the signed session, isolates storage and cannot issue a formal permit',async t=>{
 const {db,XILE_DB,WORLD_CLOCK}=sandbox(),isolated=new DatabaseSync(':memory:');
 t.after(()=>{db.close();isolated.close()});
 const accounts={};
 for(const role of ['clerk','resident','other','expired'])accounts[role]=await guest(db);
 db.prepare("UPDATE sessions SET expires_at='2000-01-01' WHERE user_id=?").run(accounts.expired.id);
 db.exec('PRAGMA query_only=ON');
 const changes=()=>db.prepare('SELECT total_changes() AS n').get().n,before=changes();

 isolated.exec(adminSchema);
 isolated.prepare('INSERT INTO admin_pilot_marker VALUES(?,?)').run(realm,'isolated-nonplayer');
 const pilot={
  prepare:sql=>({bind:(...args)=>({
   first:async()=>isolated.prepare(sql).get(...args)??null,
   run:async()=>({meta:isolated.prepare(sql).run(...args)})
  })}),
  batch(){assert.fail('unexpected pilot batch')}
 };
 const admin=services.admin,origin='https://municipal-test.invalid';
 const env={XILE_DB,WORLD_CLOCK,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  [admin.db]:pilot,[flagKey(admin)]:multiServiceMode,
  [uidKey(admin,'clerk')]:accounts.clerk.id,[uidKey(admin,'resident')]:accounts.resident.id};
 const gateway=multiServiceGateway({authorize:authorizeWorld63,owners:{admin:adminCounter}});
 function request(role,{body,bindings=env,path=admin.path}={}){
  const headers={Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'};
  if(role)headers.Cookie='__Host-xile_session='+accounts[role].token;
  return gateway(new Request(origin+path,{method:body?'POST':'GET',headers,
   ...(body?{body:JSON.stringify(body)}:{})}),bindings);
 }
 const rows=()=>isolated.prepare('SELECT count(*) n FROM admin_pilot_session').get().n;
 for(const path of [admin.path,admin.path+'/ui']){
  for(const role of [null,'expired','other'])assert.equal((await request(role,{path})).status,404);
  for(const overrides of [
   {[flagKey(admin)]:undefined},{[admin.db]:XILE_DB},{[services.media.db]:pilot},
   {[uidKey(admin,'resident')]:accounts.clerk.id}
  ])assert.equal((await request('clerk',{path,bindings:{...env,...overrides}})).status,404);
  if(!national)assert.equal((await request('clerk',{path})).status,404);
 }
 for(const m of Object.values(services).filter(m=>m!==admin)){
  for(const path of [m.path,m.path+'/ui'])assert.equal((await request('clerk',{path})).status,404);
 }
 assert.equal(rows(),0);
 assert.equal(changes(),before);
 if(!national)return;

 assert.equal((await adminCounter(pilot).initialize()).ok,true);
 for(const role of admin.roles){
  const page=await request(role,{path:admin.path+'/ui'});
  assert.equal(page.status,200);assert.match(page.headers.get('cache-control'),/no-store/);
  assert.match(await page.text(),/政务窗口/);
 }
 const snapshot=async()=>{const response=await request('resident');assert.equal(response.status,200);return (await response.json()).view};
 let view=await snapshot();
 assert.equal((await request('resident',{body:{action:'review',revision:view.seq,choice:'register'}})).status,403);
 async function go(role,action,choice){
  const response=await request(role,{body:{action,revision:view.seq,...(choice?{choice}:{})}});
  assert.equal(response.status,200);
  const data=await response.json();assert.equal(data.formal,false);assert.equal(data.synthetic,true);
  assert.equal(data.role,role);assert.equal(data.view.seq,view.seq+1);view=data.view;
 }
 for(const role of admin.roles){
  for(let i=0;i<140&&view.people[role].phase!=='arrived';i++)await go(role,'walk-'+role);
  assert.equal(view.people[role].phase,'arrived');assert.equal(view.people[role].doors,2);
 }
 await go('clerk','check-in');
 for(const choice of ['register','amend'])await go('resident','submit',choice);
 for(const choice of ['register','amend'])await go('clerk','review',choice);
 const saved=await snapshot();
 assert.equal(saved.seq,view.seq);assert.equal(saved.seq,19);assert.equal(saved.supplies,0);
 assert.deepEqual(saved.receipts.map(x=>x.decision),['accepted-for-review','returned-incomplete']);
 for(const receipt of saved.receipts){
  assert.equal(receipt.grantsPermit,false);assert.equal(receipt.payable,false);
 }
 assert.equal(rows(),1);assert.equal(changes(),before);
 t.diagnostic(JSON.stringify({revision:saved.seq,receipts:saved.receipts.length,formalChanges:changes()-before}));
});
