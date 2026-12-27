// Integration-only regression. Apply tools/xl32-life-growth-admission-r498.patch
// to a throwaway branch/worktree based on R498 first. Never run on a live DB.
// Adapted directly from the #507 growth probe (1700000000000 + 21273000)
// and G11's three verified R498 HTTP 409 scenarios in #32.
import test from 'node:test';import assert from 'node:assert/strict';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {sandbox,guest} from './preview.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {create,advance} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {beginWorld63LifeCommit as begin,finishWorld63LifeCommit as finish} from './world63-life-growth-admission.mjs';
const START=1700000000000,EXPAND=21273000,base='https://world63-growth-isolated.invalid',path='/api/world/world63/society';
const makeCommand=(id,extra={})=>({type:'found',city:0,sector:6,name:'成长试点'+id,request:'growth-'+id,...extra});
async function fixture(t,{expanded=false,shortRoster=false,funds=600}={}){
 assert.equal(process.env.CITY_NATIONAL,'1','Use CITY_NATIONAL=1 and fresh isolated SQLite only');
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 let now=START,motionMs=1000000,revision=1;
 const user=await guest(env.db,funds),s=create(START);
 assert.deepEqual([s.firms.length,s.npcs.length],[756,3780]);
 s.people[user.id]={...newBlankPlayer(),cid:'fixture-growth-cid',generation:3,health:100};
 s.npcs[0].cid='fixture-existing-npc';s.npcs[0].generation=2;
 if(expanded){advance(s,START+EXPAND);now=START+EXPAND;motionMs+=Math.floor(EXPAND/1.5);revision++;
  assert.deepEqual([s.firms.length,s.npcs.length],[819,4095])}
 if(shortRoster)s.npcs.pop();
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,7));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:1.5,revision,protocol:'world63-dual-phase-v1',motionMs})}});
 const app=world63OwnerEntry({}),send=(command=null)=>app.fetch(new Request(base+path,{method:command?'POST':'GET',headers:{
  Origin:base,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+user.token
 },...(command?{body:JSON.stringify(command)}:{})}),env);
 const later=()=>{now=START+EXPAND;motionMs=1000000+Math.floor(EXPAND/1.5);revision=2};
 const deposit=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user.id).deposit;
 const receiptCount=()=>env.db.prepare('SELECT count(*) n FROM society_receipts').get().n;
 return {env,user,send,later,deposit,receiptCount};
}
async function good(r){const b=await r.json();assert.equal(r.status,200,JSON.stringify(b));return b}
async function expectState(x,{firms,npcs,version,deposit,receipts}){
 const w=await readState(x.env.XILE_DB);assert.deepEqual([w.state.firms.length,w.state.npcs.length,w.version,x.deposit(),x.receiptCount()],[firms,npcs,version,deposit,receipts]);
 assert.equal(w.state.people[x.user.id].cid,'fixture-growth-cid');assert.equal(w.state.people[x.user.id].generation,3);
 assert.equal(w.state.npcs[0].cid,'fixture-existing-npc');assert.equal(w.state.npcs[0].generation,2);
 return w.state;
}
test('actual model G11/#507 first-day growth probe now has 63 exact witnessed companies and 315 staff',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');const s=create(START),token=begin(s);
 advance(s,START+EXPAND);assert.deepEqual([s.firms.length,s.npcs.length],[819,4095]);
 assert.equal(finish(token,s),true,'if false, verify shared integration patch was applied first');
});
test('official owner path legal founding adds exactly five; bank posting and replay use real SQLite CAS',async t=>{
 const x=await fixture(t),q=makeCommand('a');await good(await x.send(q));
 await expectState(x,{firms:757,npcs:3785,version:8,deposit:100,receipts:1});
 await good(await x.send(q));await expectState(x,{firms:757,npcs:3785,version:8,deposit:100,receipts:1});
 assert.equal((await x.send({...q,name:'请求重放变名'})).status,409);
 await expectState(x,{firms:757,npcs:3785,version:8,deposit:100,receipts:1});
});
test('ordinary stride over first expansion commits exactly G11 756→819 and 3780→4095, no wallet debit',async t=>{
 const x=await fixture(t);x.later();await good(await x.send({type:'stride',run:false,request:'first-expansion'}));
 await expectState(x,{firms:819,npcs:4095,version:8,deposit:600,receipts:1});
});
test('legal firm after previously completed first expansion appends five, not replacing old staff',async t=>{
 const x=await fixture(t,{expanded:true});await good(await x.send(makeCommand('b')));
 await expectState(x,{firms:820,npcs:4100,version:8,deposit:100,receipts:1});
});
test('insufficient bank funds still roll back otherwise legitimate company and five new slots atomically',async t=>{
 const x=await fixture(t,{funds:100});assert.equal((await x.send(makeCommand('unfunded'))).status,409);
 await expectState(x,{firms:756,npcs:3780,version:7,deposit:100,receipts:0});
});
test('legacy missing slot is not a new company; old backfill remains rejected and no write occurs',async t=>{
 const x=await fixture(t,{shortRoster:true});const r=await x.send({type:'stride',run:false,request:'old-refill'});
 assert.equal(r.status,409);assert.match((await r.json()).error,/不允许写入角色死亡、移除或替换/);
 await expectState(x,{firms:756,npcs:3779,version:7,deposit:600,receipts:0});
});
test('arbitrary browser recruit count is not a server newBusiness witness',async t=>{
 const x=await fixture(t);assert.equal((await x.send({type:'recruit',count:100,request:'fake-recruit'})).status,409);
 await expectState(x,{firms:756,npcs:3780,version:7,deposit:600,receipts:0});
});
