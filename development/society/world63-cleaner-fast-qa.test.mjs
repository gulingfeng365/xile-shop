// Run on Node 24+: CITY_NATIONAL=1 node --test development/society/world63-cleaner-fast-qa.test.mjs
// Development-only evidence. This file is never an asset or a Worker route.
import test from 'node:test';
import assert from 'node:assert/strict';

const refused=['XILE_DB','XILE_OWNER_UID','WORLD_CLOCK','WORLD63_DUAL_PHASE','WORLD63_OWNER_ROLLOUT','SOCIETY'];
if(process.argv.length!==2||refused.some(key=>Object.hasOwn(process.env,key))||
   (process.env.TRIAL_DB!==undefined&&process.env.TRIAL_DB!==':memory:')){
 throw Error('QA refuses external database, clock, account configuration and arguments. It only uses memory fixtures.');
}
if(process.env.CITY_NATIONAL!=='1')throw Error('Set CITY_NATIONAL=1 for the national fixture.');
Object.defineProperty(globalThis,'fetch',{configurable:false,writable:false,value(){
 throw Error('Network fetch disabled in cleaner QA.');
}});

const [{sandbox,guest},{world63OwnerEntry},{create},{newBlankPlayer},jobs]=await Promise.all([
 import('./preview.mjs'),import('./world63-owner-entry.mjs'),import('./model.mjs'),
 import('./player-shape.mjs'),import('../../site/city2d-jobs.js')
]);
const {cleanerFirm,cleanerRole,cleanerLobbyRoom,jobAt,shiftMs}=jobs;
const base='https://cleaner-qa.invalid',api='/api/world/world63/society';

async function fixture(t){
 const env=sandbox(':memory:');
 t.after(()=>env.db.close());
 const employee=await guest(env.db,100);
 const clock={worldMs:shiftMs*1000+500,motionMs:0,paused:false,rate:1.5,revision:1,protocol:'world63-dual-phase-v1'};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch(req){
   assert.equal(new URL(req.url).pathname,'/api/world/clock');
   assert.equal(req.method,'GET');return Response.json(clock);
  }}});
 const state=create(clock.worldMs),salary=jobAt(state.firms[cleanerFirm],cleanerRole).pay;
 state.people[employee.id]=newBlankPlayer();
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const app=world63OwnerEntry({});
 async function call(path,body){
  const reply=await app.fetch(new Request(base+path,{method:body?'POST':'GET',
   headers:{Cookie:'__Host-xile_session='+employee.token,Origin:base,
    'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  return {status:reply.status,body:await reply.json()};
 }
 const view=async()=>{const v=await call(api);assert.equal(v.status,200);return v.body};
 const command=(type,request,extra={})=>call(api,{type,request,...extra});
 const presence=(room=cleanerLobbyRoom)=>call(api+'/presence',{room,x:420,y:490,vehicle:false});
 const receipt=request=>({...env.db.prepare('SELECT count(*) n,coalesce(sum(delta),0) delta FROM society_receipts WHERE actor=? AND request_id=?').get(employee.id,request)});
 async function begin(){
  assert.equal((await command('apply','qa-staff-apply',{firm:cleanerFirm,role:cleanerRole})).status,200);
  assert.equal((await command('start','qa-reject-no-presence')).status,409);
  assert.equal((await presence()).status,200);
  assert.equal((await command('start','qa-start-real-shift')).status,200);
 }
 async function reserve(){
  const before=await view(), result=await command('duty','qa-verified-lobby-duty');
  assert.equal(result.status,200);
  assert.equal(result.body.me.work.escrow,salary);
  assert.equal(result.body.firms[cleanerFirm].cash,before.firms[cleanerFirm].cash-salary);
  assert.equal(result.body.account.deposit,before.account.deposit);
  assert.deepEqual(receipt('qa-verified-lobby-duty'),{n:1,delta:0});
  return result.body;
 }
 // Match the existing worker's bound on one pulse (600 game seconds).
 // No direct mutation of work.elapsed or bank state after the fixture is seeded.
 async function advance(amount){
  let n=0;
  while(amount>0){
   const step=Math.min(amount,600000);amount-=step;
   clock.worldMs+=step;clock.motionMs+=Math.round(step/1.5);
   assert.equal((await presence()).status,200);
   assert.equal((await command('pulse','qa-foreground-pulse-'+(++n))).status,200);
  }
  return view();
 }
 return {begin,reserve,advance,presence,command,view,receipt,salary};
}

test('cleaner QA: full shift reserves once and pays exactly once',async t=>{
 const q=await fixture(t);await q.begin();await q.reserve();
 assert.equal((await q.command('pay','qa-pay-too-early')).status,409);
 const ready=await q.advance(shiftMs);assert.equal(ready.me.work.elapsed,shiftMs);
 const paid=await q.command('pay','qa-pay-full');
 assert.equal(paid.status,200);assert.equal(paid.body.me.work,null);
 assert.equal(paid.body.account.deposit,ready.account.deposit+q.salary);
 assert.equal(paid.body.firms[cleanerFirm].cash,ready.firms[cleanerFirm].cash);
 assert.equal((await q.command('pay','qa-pay-full')).body.replay,true);
 assert.equal((await q.command('pay','qa-pay-a-second-time')).status,409);
 assert.deepEqual(q.receipt('qa-pay-full'),{n:1,delta:q.salary});
 const hist=await q.view();assert.equal(hist.account.deposit,paid.body.account.deposit);
 t.diagnostic('Synthetic full shift: reserved='+q.salary+', paid='+q.salary+', returned=0');
});

test('cleaner QA: completed early shift pays earned wages and returns the rest',async t=>{
 const q=await fixture(t);await q.begin();await q.reserve();
 const due=await q.advance(shiftMs/4),earned=Math.floor(q.salary/4),returned=q.salary-earned;
 assert.equal(due.me.work.elapsed,shiftMs/4);assert.ok(earned>0&&returned>0);
 const cancel=await q.command('cancel','qa-early-settlement');
 assert.equal(cancel.status,200);assert.equal(cancel.body.me.work,null);
 assert.equal(cancel.body.account.deposit,due.account.deposit+earned);
 assert.equal(cancel.body.firms[cleanerFirm].cash,due.firms[cleanerFirm].cash+returned);
 assert.equal((await q.command('cancel','qa-early-settlement')).body.replay,true);
 assert.deepEqual(q.receipt('qa-early-settlement'),{n:1,delta:earned});
 const after=await q.view();assert.equal(after.firms[cleanerFirm].cash,cancel.body.firms[cleanerFirm].cash);
 t.diagnostic('Synthetic early settlement: reserved='+q.salary+', paid='+earned+', returned='+returned);
});

test('cleaner QA: unfinished cancellation never reserves or pays',async t=>{
 const q=await fixture(t);await q.begin();const before=await q.view();
 assert.equal((await q.presence('street')).status,200);
 assert.equal((await q.command('duty','qa-reject-offsite-duty')).status,409);
 const cancel=await q.command('cancel','qa-cancel-unfinished');
 assert.equal(cancel.status,200);assert.equal(cancel.body.me.work,null);
 assert.equal(cancel.body.account.deposit,before.account.deposit);
 assert.equal(cancel.body.firms[cleanerFirm].cash,before.firms[cleanerFirm].cash);
 assert.deepEqual(q.receipt('qa-cancel-unfinished'),{n:1,delta:0});
 t.diagnostic('Synthetic unfinished shift: reserved=0, paid=0, returned=0');
});
