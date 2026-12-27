import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {districtSites} from '../site/city2d-development.js';
import {patchR488OrderCAS,patchOrderCASSource,sha256,r488MainHash} from './world63-enterprise-order-cas-r488-patch.mjs';

const exact=process.env.XILE_R488_MAIN;
const charter=1700006400000,orderId=districtSites[0].id;
const desk={room:orderId+':1',x:420,y:250};
const callClock=()=>Response.json({worldMs:charter,motionMs:1000,rate:1.5,paused:false,revision:19,protocol:'world63-dual-phase-v1'});
async function fixture(t,mark,conflictCount){
 const e=sandbox(':memory:');t.after(()=>e.db.close());
 const a=await guest(e.db,0),b=await guest(e.db,1000);
 Object.assign(e,{SOCIETY:'enabled',[mark]:true,WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:callClock}});
 const s=create(charter);s.development={[orderId]:{kind:1,phase:'open'}};
 act(s,a.id,{type:'enterprise',op:'register',id:orderId},null,desk);
 act(s,a.id,{type:'enterprise',op:'open',id:orderId},null,desk);
 act(s,b.id,{type:'camera',event:{key:'probe',at:charter}}); // no purchase or balance; only establishes other actor
 const orig=e.XILE_DB.batch,prepare=e.XILE_DB.prepare;
 await orig([prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','initial','tick',0,1,charter),...writeState(e.XILE_DB,s,1,new Map())]);
 const before=await readState(e.XILE_DB),funds=before.state.firms.reduce((n,f)=>n+f.cash,0);
 const commands=()=>e.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND json_extract(command,\'$.op\')=\'order\'').get(a.id).n;
 const deposit=id=>e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 let inject=conflictCount,stale=0,versionAtAttempts=[];
 e.XILE_DB.batch=async stmts=>{
  const v=e.db.prepare('SELECT version FROM society_world').get().version;
  versionAtAttempts.push(v);
  if(inject>0){
   inject--;
   // Independent REAL SQL transaction: advance global version and post
   // one unrelated balance change; all SQLite triggers are active.
   const req='other-command-'+v;
   await orig([prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(b.id,req,JSON.stringify({type:'fixture-competing-payment',request:req}),-1,v+1,charter),
    prepare('UPDATE society_world SET version=? WHERE singleton=1').bind(v+1)]);
  }
  try{return await orig(stmts)}catch(err){
   if(String(err.message).includes('society_conflict'))stale++;
   throw err;
  }
 };
 const fresh=()=>{e.db.prepare('INSERT OR REPLACE INTO society_presence(actor,alias,room,x,y,vehicle,seen) VALUES(?,?,?,?,?,0,?)').run(a.id,'owner',desk.room,desk.x,desk.y,Date.now());};
 const inspect=async()=>{const {state}=await readState(e.XILE_DB),q=state.enterprises[orderId];return {cash:q.cash,stock:q.stock,delivery:q.delivery??null,orderReceipts:commands(),account:deposit(a.id),otherAccount:deposit(b.id),firmDelta:state.firms.reduce((n,f)=>n+f.cash,0)-funds,cost:q.pnl.costs,worldVersion:e.db.prepare('SELECT version FROM society_world').get().version,stale,versionAtAttempts:[...versionAtAttempts]};};
 const order={type:'enterprise',op:'order',id:orderId,request:'fixture-order-request-1'};
 return {e,a,fresh,inspect,order};
}
let artifactPair;
async function pair(t){
 if(artifactPair)return artifactPair;
 const original=readFileSync(exact,'utf8');assert.equal(sha256(original),r488MainHash);
 const dir=mkdtempSync(join(tmpdir(),'xile-cas-artifact-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 copyFileSync(join(dirname(exact),'pop-pilot-runtime.mjs'),join(dir,'pop-pilot-runtime.mjs'));
 const names=['prior','candidate'];
 const modules=[];
 for(const [i,s] of [original,patchR488OrderCAS(original)].entries()){
  // Append internal symbols to TEST COPIES only. Deployable patch has no extra exports.
  const target=join(dir,names[i]+'.mjs');
  writeFileSync(target,s+'\nexport {j7 as processWorldForTest,u2 as markerForTest};\n');
  modules.push(await import(pathToFileURL(target).href));
 }
 artifactPair=modules;return modules;
}
test('source-equivalent minimal patch changes only processWorld and preserves original receipt and atomic write guard',()=>{
 const s=readFileSync(new URL('../development/society/worker.mjs',import.meta.url),'utf8'),after=patchOrderCASSource(s);
 assert.ok(after.includes('orderCAS'));
 assert.ok(after.includes("query('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)'"));
 assert.ok(after.includes("...writeState(db,s,version,row.previous)"));
 assert.equal(after.slice(after.indexOf('export default')),s.slice(s.indexOf('export default')));
 assert.throws(()=>patchR488OrderCAS(s),/wrong R488 artifact/);
});
test('EXACT R488 worker: five real SQLite CAS aborts roll back old order, candidate completes once, replay never deducts twice',{skip:!exact},async t=>{
 const [old,patched]=await pair(t);
 for(const [name,mod] of [['old',old],['patched',patched]]){
  const f=await fixture(t,mod.markerForTest,5);f.fresh();const start=performance.now();
  if(name==='old')await assert.rejects(mod.processWorldForTest(f.e,f.a.id,f.order),/城市繁忙，请重试/);
  else assert.ok(await mod.processWorldForTest(f.e,f.a.id,f.order));
  const a=await f.inspect();assert.equal(a.stale,5);assert.equal(a.account,0);assert.equal(a.otherAccount,995);
  if(name==='old')assert.deepEqual([a.cash,a.stock,a.delivery,a.orderReceipts,a.firmDelta,a.cost],[120,0,null,0,0,0]);
  else{
   assert.deepEqual([a.cash,a.stock,a.orderReceipts,a.firmDelta,a.cost],[72,0,1,48,48]);assert.ok(a.delivery);
   f.fresh();const replay=await mod.processWorldForTest(f.e,f.a.id,f.order);assert.equal(replay.replay,true);
   const b=await f.inspect();assert.deepEqual([b.cash,b.orderReceipts,b.firmDelta,b.cost,b.account],[72,1,48,48,0]);
   await assert.rejects(mod.processWorldForTest(f.e,f.a.id,{...f.order,op:'close'}),/请求编号已被使用/);
  }
  console.log(JSON.stringify({name,elapsedMillis:Math.round(performance.now()-start),cas:a.stale,cash:a.cash,orders:a.orderReceipts,firmDelta:a.firmDelta,version:a.worldVersion}));
 }
});
test('EXACT patched artifact respects bounded retries and actual desk authorization',{skip:!exact},async t=>{
 const [,mod]=await pair(t);const f=await fixture(t,mod.markerForTest,40);f.fresh();await assert.rejects(mod.processWorldForTest(f.e,f.a.id,f.order),/城市繁忙，请重试/);
 const a=await f.inspect();assert.equal(a.stale,9);assert.deepEqual([a.cash,a.stock,a.delivery,a.account,a.orderReceipts,a.firmDelta],[120,0,null,0,0,0]);
 f.e.db.prepare('DELETE FROM society_presence WHERE actor=?').run(f.a.id);
 await assert.rejects(mod.processWorldForTest(f.e,f.a.id,f.order),/服务台/);assert.equal((await f.inspect()).orderReceipts,0);
});
test('EXACT candidate overlaps independent snapshot and clock reads, but resamples stale clock and never alters authoritative time',{skip:!exact},async t=>{
 const [old,patched]=await pair(t);
 for(const [name,mod] of [['old',old],['patched',patched]]){
  const f=await fixture(t,mod.markerForTest,0),e=f.e,orig=e.XILE_DB.prepare.bind(e.XILE_DB);
  let active=0,peak=0,clockReads=0,staleClock=name==='patched',clockTicks=[];
  const track=async(task)=>{active++;peak=Math.max(peak,active);try{await new Promise(r=>setTimeout(r,25));return await task();}finally{active--}};
  e.XILE_DB.prepare=q=>{
   const s=orig(q);
   if(q.includes("FROM society_world UNION ALL SELECT revision"))return {...s,all:()=>track(()=>s.all())};
   return s;
  };
  e.WORLD_CLOCK.fetch=()=>track(()=>{clockReads++;const worldMs=staleClock&&clockReads===1?charter-1:charter;clockTicks.push(worldMs);
   return Response.json({worldMs,motionMs:1000,rate:1.5,paused:false,revision:19,protocol:'world63-dual-phase-v1'});
  });
  f.fresh();await mod.processWorldForTest(e,f.a.id,f.order);
  assert.equal(peak,name==='patched'?2:1);
  if(name==='patched'){assert.equal(clockReads,2);assert.deepEqual(clockTicks,[charter-1,charter]);}
  const q=await f.inspect();assert.equal(q.cash,72);assert.equal(q.orderReceipts,1);assert.equal(q.worldVersion,2);
  const state=await readState(e.XILE_DB);assert.equal(state.state.now,charter);
  console.log(JSON.stringify({name,maxParallelIndependentReads:peak,clockReads,clockTicks}));
 }
});
test('EXACT R488 normal order has identical accounting and delivery in both artifacts; owner guards and entire surrounding source are unchanged',{skip:!exact},async t=>{
 const prior=readFileSync(exact,'utf8'),next=patchR488OrderCAS(prior);
 const marker='async function j7(',end='var dc={async scheduled';
 assert.equal(next.slice(0,next.indexOf(marker)),prior.slice(0,prior.indexOf(marker)));
 assert.equal(next.slice(next.indexOf(end,next.indexOf(marker))),prior.slice(prior.indexOf(end,prior.indexOf(marker))));
 const [old,patched]=await pair(t),records=[];
 for(const mod of [old,patched]){
  const f=await fixture(t,mod.markerForTest,0);
  // Both exact variants use the same protected real location check.
  await assert.rejects(mod.processWorldForTest(f.e,f.a.id,f.order),/服务台/);
  f.fresh();assert.ok(await mod.processWorldForTest(f.e,f.a.id,f.order));
  const q=await f.inspect();
  records.push({cash:q.cash,stock:q.stock,delivery:q.delivery,cost:q.cost,personal:q.account,orderReceipts:q.orderReceipts,firmDelta:q.firmDelta,version:q.worldVersion});
  assert.equal(q.stale,0);
  f.fresh();assert.ok((await mod.processWorldForTest(f.e,f.a.id,f.order)).replay);
  assert.equal((await f.inspect()).orderReceipts,1);
 }
 assert.deepEqual(records[1],records[0]);
 console.log(JSON.stringify({normalMatched:true,record:records[0],candidateMainSha256:sha256(next)}));
});
