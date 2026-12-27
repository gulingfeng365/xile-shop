// Opt-in integration test with a real workerd isolate and ephemeral D1.
// Supply only the local owner bundle produced by tools/build-world63-owner-edge.sh.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {fixture,financeCommand,api,origin} from './world63-linked-fixture.mjs';
import {readState,writeState} from './storage.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';

const {MINIFLARE_PACKAGE,LINKED_OWNER_WORKER}=process.env;
test('packed owner handles D1 finance races, wage boundaries, persistence and a real national tick',
 {skip:!MINIFLARE_PACKAGE||!LINKED_OWNER_WORKER,timeout:180000},async ctx=>{
 const {Miniflare}=await import(pathToFileURL(MINIFLARE_PACKAGE).href);
 const {db,env,users,clock,bindings}=await fixture({count:2});
 ctx.after(()=>db.close());
 const config={SOCIETY:bindings.SOCIETY,WORLD63_OWNER_ROLLOUT:bindings.WORLD63_OWNER_ROLLOUT,
  WORLD63_LINKED_SIMULATION:bindings.WORLD63_LINKED_SIMULATION,XILE_OWNER_UID:bindings.XILE_OWNER_UID};
 // Only the fixture module supplies bindings. The candidate is byte-for-byte
 // the compiled artifact and has no test route or request-controlled clock.
 const entry=`import app from './owner.mjs';
 export default {fetch(req,env){
  return app.fetch(req,{...${JSON.stringify(config)},XILE_DB:env.XILE_DB,WORLD_CLOCK:{fetch:async()=>{
   const {start}=await env.XILE_DB.prepare('SELECT start FROM anchor').first();
   return Response.json({worldMs:start,rate:50,paused:false})
  }}})
 }}`;
 const worker=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{
  name:'linked-world63-isolated',compatibilityDate:'2025-12-01',
  manifest:{mainModule:'test.mjs',modules:{'test.mjs':{type:'esm',contents:entry},
   'owner.mjs':{type:'esm',contents:readFileSync(LINKED_OWNER_WORKER,'utf8')}}},
  env:{XILE_DB:{type:'d1',id:'89ae4e77-68fa-48b2-a046-b4b4584735a0',dev:{remote:false}}}
 }}]});
 ctx.after(()=>worker.dispose());
 const d1=await worker.getD1Database('XILE_DB');
 const ddl=db.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 for(const {sql} of ddl)await d1.prepare(sql).run();
 await d1.prepare('INSERT INTO anchor VALUES(?)').bind(clock.worldMs).run();
 const data=[];
 for(const name of ['users','sessions','bank_accounts','society_receipts']){
  const rows=db.prepare('SELECT * FROM '+name).all();
  for(const row of rows)data.push(d1.prepare('INSERT INTO '+name+' VALUES('+Object.keys(row).map(()=>'?').join(',')+')').bind(...Object.values(row)))
 }
 const {state,version}=await readState(env.XILE_DB);
 await d1.batch([...data,...writeState(d1,state,version)]);
 const send=async(i,cmd,status=200)=>{
  const headers={Origin:origin,Cookie:'__Host-xile_session='+users[i].token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'};
  const r=await worker.dispatchFetch(origin+api+'?crew=0,1',{headers,...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})});
  const text=await r.text();
  assert.equal(r.status,status,text.slice(0,180));return JSON.parse(text)
 };
 const v=await send(0);
 assert.equal(v.firms.length,756);assert.equal(v.finance.credit.grade,'B');
 const save={...financeCommand(v,'save'),request:'deposit-retry-123'};
 await send(1,save,409);
 const both=await Promise.all([send(0,save),send(0,save)]);
 assert.equal(both.filter(x=>x.replay).length,1);
 assert.equal(both[1].account.deposit,7900);
 const buy={...financeCommand(both[0],'consumer'),request:'borrow-d1-001'};
 const after=await send(0,buy);
 assert.equal(after.account.deposit,7900-buy.down);assert.equal(after.me.bag[6],1);
 const replay=await send(0,buy);
 assert.equal(replay.replay,true);
 const repay={...financeCommand(after,'repay',q=>q.price===buy.total),request:'settle-account-001'};
 const done=await send(0,repay);
 assert.equal(done.finance.credit.onTime,1);
 const unchanged=await send(0);
 assert.equal(unchanged.finance.loan,undefined);assert.equal(unchanged.worldVersion,4);
 clock.worldMs+=shiftMs;
 await d1.prepare('UPDATE anchor SET start=?').bind(clock.worldMs).run();
 const elected=await send(1,{type:'communityActivities',op:'found',kind:'culture',city:0,
  scope:(await send(1)).linked.scope,request:'organize-culture'});
 assert.equal(elected.tick,v.tick+1);
 const {state:result,version:revision}=await readState(d1);
 assert.equal(revision,5);
 assert.equal(result.people[users[0].id].finance.term.principal,100);
 assert.ok(result.npcs.some(n=>n.laborShift?.amount>0));
 assert.ok(result.firms.some(f=>f.pnl?.wages>0));
 assert.equal((await d1.prepare("SELECT count(*) n FROM society_receipts WHERE actor=?").bind(users[0].id).first()).n,3)
});
