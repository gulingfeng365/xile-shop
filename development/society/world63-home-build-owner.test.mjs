// Actual composed Worker Request and persistent SQLite with D1-style prepared
// statements/batches. These accounts, rentals, and event IDs exist only here.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {generate,validate} from '../../site/city2d-build-model.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63CutoverRouter} from './world63-cutover-router.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const base='https://world63-build-test.invalid',path='/api/world/world63/home-build';
const app=world63CutoverRouter(world63OwnerEntry({}));
const initial=shiftMs*120;
const room=index=>apartment(index).id+':1';
const firstUnit=wards.findIndex(w=>w.city===0);
const secondUnit=wards.findIndex(w=>w.city===1);
const sameCityAlternative=wards.findIndex((w,i)=>w.city===0&&room(i)!==room(firstUnit));
const table=(db,name)=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
const economy=db=>Object.fromEntries([
 'users','sessions','bank_accounts','bank_events','wallet_ledger','orders','order_items','society_presence'
].map(name=>[name,table(db,name)]));
const world=db=>Object.fromEntries(['society_world','society_entities','society_receipts']
 .map(name=>[name,table(db,name)]));
const homeReceipts=db=>db.prepare("SELECT actor,request_id,delta FROM society_receipts WHERE request_id LIKE 'world63-home-build:%' ORDER BY version").all();
const modify=(view,fields)=>({...structuredClone(view.plan),...fields});
const relocate=view=>modify(view,{items:view.plan.items.map(i=>i.id==='sofa'?{...i,x:i.x+20}:i)});
const command=(eventId,revision,plan,layoutScope)=>({eventId,revision,plan,layoutScope});
const withoutScope=({layoutScope,...view})=>view;
const payload=async(res,status)=>{
 const result=await res.json();assert.equal(res.status,status,JSON.stringify(result));return result
};

async function project(t,{leaseUnit=firstUnit,legacyTenant=false}={}){
 const dir=mkdtempSync(join(tmpdir(),'xile-home-build-')),file=join(dir,'world.db');
 const pending=new Set();
 t.after(()=>{for(const h of pending)h.db.close();rmSync(dir,{recursive:true,force:true})});
 let worldMs=initial,paused=false;
 function connect(){
  const h=sandbox(file);
  Object.assign(h,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
   WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs,
    motionMs:worldMs-initial,revision:11,rate:paused?0:1.5,paused})}});
  pending.add(h);return h
 }
 const h=connect(),a=await guest(h.db,1530),b=await guest(h.db,530),noHome=await guest(h.db,40);
 const actors=create(initial);
 for(const [user,index] of [[a,leaseUnit],[b,secondUnit]]){
  // Use the existing society lease action to seed two legitimate prior leases.
  // The HTTP operations being tested never buy/extend a lease or adjust funds.
  act(actors,user.id,{type:'lease',unit:index});
  if(!legacyTenant||user!==a)Object.assign(actors.people[user.id],{cid:'fixture-life-'+user.id,generation:1})
 }
 act(actors,noHome.id,{type:'shop',firm:6,price:18});
 Object.assign(actors.people[noHome.id],{cid:'fixture-life-'+noHome.id,generation:1});
 h.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(actors));
 h.XILE_DB.batch([h.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,initial),
  ...writeState(h.XILE_DB,actors,2)]);
 async function req(env,user,body,{cookie,origin=base,mode='national-63',query='',method=body?'POST':'GET'}={}){
  const headers={'X-Xile-Map-Mode':mode,Origin:origin,'Content-Type':'application/json'};
  if(cookie!==undefined)headers.Cookie=cookie;
  else if(user)headers.Cookie='__Host-xile_session='+user.token;
  return app.fetch(new Request(base+path+query,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),env)
 }
 async function editLeaseFixture(account,index,until){
  const {state,version,previous}=await readState(h.XILE_DB);
  state.people[account.id].lease={city:apartment(index).city,unit:index,until};
  h.XILE_DB.batch(writeState(h.XILE_DB,state,version+1,previous))
 }
 return {h,a,b,noHome,connect,req,editLeaseFixture,clock(ms){worldMs=ms},pause(v){paused=v},
  close(env){env.db.close();pending.delete(env)}}
}

test('official residential Worker isolates accounts, units, and consecutive leases without touching funds or inventory',async t=>{
 const {h,a,b,noHome,connect,req,editLeaseFixture,clock,close}=await project(t);
 const beforeMoney=economy(h.db),beforeWorld=world(h.db);
 assert.equal((await req(h,a,undefined,{cookie:'trial_id='+a.token})).status,401);
 assert.equal((await req(h,null)).status,401);
 assert.equal((await req(h,noHome)).status,403);
 assert.equal((await req(h,b,undefined,{query:'?unit='+encodeURIComponent(room(firstUnit))})).status,400);
 assert.equal((await req(h,a,undefined,{mode:'legacy-3'})).status,403);
 assert.equal((await req({...h,WORLD63_OWNER_ROLLOUT:undefined},a)).status,404);
 const fetchA=await req(h,a);
 assert.match(fetchA.headers.get('Cache-Control'),/private.*no-store/);
 assert.equal(fetchA.headers.get('Vary'),'Cookie');
 const original=await payload(fetchA,200),neighbor=await payload(await req(h,b),200);
 assert.match(original.layoutScope,/^[a-f0-9]{64}$/);
 assert.match(neighbor.layoutScope,/^[a-f0-9]{64}$/);
 assert.notEqual(neighbor.layoutScope,original.layoutScope);
 assert.deepEqual(withoutScope(original),{unit:room(firstUnit),city:0,revision:0,plan:generate(room(firstUnit)),canEdit:true});
 assert.deepEqual(withoutScope(neighbor),{unit:room(secondUnit),city:1,revision:0,plan:generate(room(secondUnit)),canEdit:true});
 const active=command('build-event-one',original.revision,relocate(original),original.layoutScope);
 assert.equal((await req(h,a,active,{cookie:'trial_id='+a.token})).status,401);
 assert.equal((await req(h,a,active,{origin:'https://elsewhere.invalid'})).status,403);
 assert.equal((await req(h,b,{...active,unit:original.unit})).status,400);
 assert.equal((await payload(await req(h,b,active),409)).code,'layout-scope');
 const moreFurniture=modify(original,{items:[...original.plan.items,{id:'fake-extra',kind:'lamp',x:520,y:240,r:0,stored:false}]});
 assert.equal((await req(h,a,command('add-bought-item-denied',0,moreFurniture,original.layoutScope))).status,400);
 assert.equal((await req(h,a,command('wall-edit-denied',0,modify(original,{walls:[]}),original.layoutScope))).status,400);
 assert.deepEqual(world(h.db),beforeWorld);
 const saved=await payload(await req(h,a,active),200);
 assert.deepEqual(saved,{...original,revision:1,plan:active.plan});
 const persistedWorld=world(h.db);
 // No localStorage or retained Request state. Reconnect via a fresh SQLite
 // connection, then verify explicit replay and changed-event conflict.
 const reopened=connect();
 assert.deepEqual(await payload(await req(reopened,a),200),saved);
 assert.deepEqual(await payload(await req(reopened,a,active),200),saved);
 await payload(await req(reopened,a,command(active.eventId,0,modify(original,{floor:2}),original.layoutScope)),409);
 await payload(await req(reopened,a,command('new-id-stale-revision',0,active.plan,original.layoutScope)),409);
 assert.deepEqual(world(h.db),persistedWorld);
 assert.deepEqual(await payload(await req(reopened,b),200),neighbor);
 const bSave=await payload(await req(reopened,b,command(active.eventId,0,modify(neighbor,{floor:1}),neighbor.layoutScope)),200);
 assert.equal(bSave.revision,1);assert.equal(bSave.plan.floor,1);
 assert.deepEqual(await payload(await req(h,a),200),saved);
 const second=command('build-event-two',1,modify(saved,{paper:1}),saved.layoutScope);
 const latest=await payload(await req(h,a,second),200);
 assert.equal(latest.revision,2);
 const beforeStaleReplay=world(h.db);
 await payload(await req(reopened,a,active),409);
 assert.deepEqual(world(h.db),beforeStaleReplay);

 clock(initial+42*shiftMs); // Exact prior rental expiry, even if world head did not yet advance.
 await payload(await req(reopened,a),403);
 await payload(await req(reopened,a,second),403);
 assert.deepEqual(world(h.db),beforeStaleReplay);
 await editLeaseFixture(a,firstUnit,1000);
 const renewed=await payload(await req(reopened,a),200);
 assert.notEqual(renewed.layoutScope,original.layoutScope);
 assert.deepEqual(withoutScope(renewed),withoutScope(original));
 await payload(await req(h,a,active),409); // same old event ID cannot cross the new lease
 assert.deepEqual(await payload(await req(reopened,a),200),renewed);
 // Former unit handed to the other licensed tenant; layout history remains
 // scoped to the rightful holder/life/world/lease. No draft follows a move.
 await editLeaseFixture(a,sameCityAlternative,1001);
 await editLeaseFixture(b,firstUnit,1001);
 const moved=await payload(await req(reopened,a),200),reassigned=await payload(await req(reopened,b),200);
 assert.notEqual(moved.layoutScope,renewed.layoutScope);
 assert.notEqual(reassigned.layoutScope,renewed.layoutScope);
 assert.deepEqual(withoutScope(moved),{...withoutScope(original),unit:room(sameCityAlternative),plan:generate(room(sameCityAlternative))});
 assert.deepEqual(withoutScope(reassigned),withoutScope(original));
 assert.deepEqual(economy(h.db),beforeMoney);
 assert.equal(homeReceipts(h.db).length,3);
 assert.ok(homeReceipts(h.db).every(r=>r.delta===0));
 close(reopened)
});

test('concurrent layout saves commit only once and a failed final write rolls back all staged rows',async t=>{
 const {h,a,connect,req,pause}=await project(t);
 const other=connect(),beforeMoney=economy(h.db),original=await payload(await req(h,a),200);
 let arrived=0,release,hold=new Promise(r=>{release=r});
 for(const h2 of [h,other]){
  const prepare=h2.XILE_DB.prepare;
  h2.XILE_DB.prepare=sql=>{
   const prepared=prepare(sql);
   if(!sql.includes('SELECT command,version FROM society_receipts'))return prepared;
   return {...prepared,bind(...args){
    const bound=prepared.bind(...args);
    return {...bound,async first(){
     const row=bound.first();
     if(++arrived===2)release();
     if(arrived<=2)await hold;
     return row
    }}
   }}
  };
 }
 const packets=[command('layout-race-tab-one',0,modify(original,{floor:1}),original.layoutScope),
  command('layout-race-tab-two',0,modify(original,{ceiling:2}),original.layoutScope)];
 const responses=await Promise.all([req(h,a,packets[0]),req(other,a,packets[1])]);
 assert.deepEqual(responses.map(res=>res.status).sort(),[200,409]);
 assert.ok(arrived>=2);
 const winning=responses.findIndex(res=>res.status===200);
 const saved=await payload(responses[winning],200);
 assert.equal(saved.revision,1);assert.deepEqual(saved.plan,packets[winning].plan);
 assert.deepEqual(await payload(await req(other,a),200),saved);
 assert.equal(homeReceipts(h.db).length,1);
 const beforeFailure=world(h.db);
 const retry=command('build-retry-after-rollback',1,modify(saved,{paper:2}),saved.layoutScope);
 pause(true);await payload(await req(other,a,retry),409);pause(false);
 assert.deepEqual(world(h.db),beforeFailure);
 h.db.exec("CREATE TRIGGER fixture_reject_home_head BEFORE UPDATE ON society_world BEGIN SELECT RAISE(ABORT,'fixture home head failure'); END");
 await payload(await req(other,a,retry),503);
 assert.deepEqual(world(h.db),beforeFailure);
 assert.deepEqual(await payload(await req(other,a),200),saved);
 h.db.exec('DROP TRIGGER fixture_reject_home_head');
 const complete=await payload(await req(other,a,retry),200);
 assert.equal(complete.revision,2);assert.deepEqual(complete.plan,retry.plan);
 assert.equal(homeReceipts(h.db).length,2);
 assert.ok(homeReceipts(h.db).every(r=>r.delta===0));
 assert.deepEqual(economy(h.db),beforeMoney)
});

test('legacy nested actor cannot receive a successful but nonpersistent save',async t=>{
 const {h,a,req}=await project(t);
 const {state}=await readState(h.XILE_DB);
 delete state.format;
 h.db.prepare('UPDATE society_world SET body=? WHERE singleton=1').run(JSON.stringify(state));
 h.db.prepare('DELETE FROM society_entities').run();
 const beforeWorld=world(h.db),beforeMoney=economy(h.db);
 await payload(await req(h,a,command('unsupported-legacy-actor',0,{...generate(room(firstUnit)),floor:1},'a'.repeat(64))),503);
 assert.deepEqual(world(h.db),beforeWorld);
 assert.deepEqual(economy(h.db),beforeMoney)
});

test('an undelivered revision-zero save cannot follow an account into a new lease of the same unit',async t=>{
 const {h,a,connect,req,editLeaseFixture,clock}=await project(t);
 const old=await payload(await req(h,a),200);
 const oldRequest=command('old-tab-queued-not-yet-sent',old.revision,relocate(old),old.layoutScope);
 clock(initial+42*shiftMs);
 await payload(await req(h,a),403);
 await editLeaseFixture(a,firstUnit,1000);
 const second=connect(),renewed=await payload(await req(second,a),200);
 assert.equal(renewed.unit,old.unit);
 assert.equal(renewed.revision,0);
 const before=world(h.db);
 assert.notEqual(renewed.layoutScope,old.layoutScope);
 assert.equal((await payload(await req(h,a,oldRequest),409)).code,'layout-scope');
 await payload(await req(h,a,{...oldRequest,layoutScope:undefined}),400);
 assert.deepEqual(world(h.db),before);
 assert.deepEqual(await payload(await req(second,a),200),renewed);
 const freshRequest=command('new-lease-panel-save',0,relocate(renewed),renewed.layoutScope);
 assert.equal((await payload(await req(second,a,freshRequest),200)).revision,1)
});

test('original unit 18 cannot save furniture blocking the actual stairs or desk',async t=>{
 const leaseUnit=18;
 const {h,a,req}=await project(t,{leaseUnit});
 const view=await payload(await req(h,a),200);
 assert.equal(view.unit,room(leaseUnit));assert.equal(view.revision,0);
 const beforeWorld=world(h.db),beforeMoney=economy(h.db);
 for(const [key,x,y] of [['stairs',620,440],['desk',410,240]]){
  const plan=modify(view,{items:view.plan.items.map(i=>i.id==='chair'?{...i,x,y}:i)});
  assert.ok(!validate(plan),'the BUILD editor alone previously allowed this obstructing chair');
  const denied=await payload(await req(h,a,command('deny-chair-'+key,0,plan,view.layoutScope)),400);
  assert.equal(denied.code,'layout');
  assert.match(denied.error,/出口、楼梯或服务台/);
  assert.deepEqual(world(h.db),beforeWorld);
 }
 const normal=await payload(await req(h,a,command('normal-free-move',0,relocate(view),view.layoutScope)),200);
 assert.equal(normal.revision,1);
 assert.deepEqual(normal.plan,relocate(view));
 assert.deepEqual(economy(h.db),beforeMoney)
});

test('existing normal registration without a CID can decorate the actual 杏花旧坊 rental without creating a character',async t=>{
 const {h,a,connect,req}=await project(t,{leaseUnit:0,legacyTenant:true});
 assert.match(apartment(0).name,/杏花旧坊/);
 const original=await payload(await req(h,a),200);
 assert.equal(original.unit,room(0));assert.equal(original.revision,0);
 const money=economy(h.db),before=world(h.db);
 const blocked=modify(original,{items:original.plan.items.map(i=>i.id==='chair'?{...i,x:460,y:480}:i)});
 assert.ok(!validate(blocked),'unchanged BUILD model permits covering the entrance');
 const denied=await payload(await req(h,a,command('chair-blocks-decor-entry',0,blocked,original.layoutScope)),400);
 assert.equal(denied.code,'layout');
 assert.deepEqual(world(h.db),before);
 const commandBeforeCid=command('layout-while-legacy',0,relocate(original),original.layoutScope);
 const saved=await payload(await req(h,a,commandBeforeCid),200);
 assert.equal(saved.revision,1);
 const reopened=connect();
 assert.deepEqual(await payload(await req(reopened,a),200),saved);
 const {state,version,previous}=await readState(h.XILE_DB);
 assert.equal(Object.hasOwn(state.people[a.id],'cid'),false);
 assert.equal(Object.hasOwn(state.people[a.id],'generation'),false);
 assert.deepEqual(homeReceipts(h.db).map(r=>r.delta),[0]);
 assert.deepEqual(economy(h.db),money);
 // Simulate later authoritative CID assignment solely to the existing local
 // fixture, independently of this API. BUILD must never create a CID itself.
 Object.assign(state.people[a.id],{cid:'fixture-new-actual-cid',generation:1});
 h.XILE_DB.batch(writeState(h.XILE_DB,state,version+1,previous));
 const native=await payload(await req(reopened,a),200);
 assert.notEqual(native.layoutScope,original.layoutScope);
 assert.deepEqual(withoutScope(native),withoutScope(original));
 const afterCid=world(h.db);
 assert.equal((await payload(await req(h,a,commandBeforeCid),409)).code,'layout-scope');
 assert.equal((await payload(await req(h,a,{...commandBeforeCid,eventId:'legacy-queued-first-save'}),409)).code,'layout-scope');
 assert.deepEqual(world(h.db),afterCid);
 assert.deepEqual(economy(h.db),money)
});
