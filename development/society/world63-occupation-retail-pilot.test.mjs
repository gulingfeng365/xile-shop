import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';
import {prepareRetailPilot,bootstrapRetailPilot,approvedRetailBootstrap} from './world63-occupation-retail-bootstrap.mjs';
import {createProtectedRetailPilot,retailPilotPath,retailPage} from './world63-occupation-retail-gateway.mjs';
function D1(s){
 const statement=(sql,args=[])=>{
  const params=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>({success:true,meta:{changes:s.prepare(sql).run(...params).changes}}),all=()=>({success:true,results:s.prepare(sql).all(...params)});
  return {bind:(...v)=>statement(sql,v),first:async()=>s.prepare(sql).get(...params)??null,all:async()=>all(),run:async()=>run(),apply:()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run()};
 };
 return {prepare:sql=>statement(sql),batch:async b=>{s.exec('BEGIN IMMEDIATE');try{const out=b.map(x=>x.apply());s.exec('COMMIT');return out}catch(e){s.exec('ROLLBACK');throw e}}};
}
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-retail-pilot.sql'];
const marker='CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)';
function splitStatements(text){const p=spawnSync('python3',['-c','import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==";" and sqlite3.complete_statement(s[start:i+1]):\n  r.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(r))'],{input:text,encoding:'utf8'});assert.equal(p.status,0);return JSON.parse(p.stdout)}
async function testDb(t){
 const native=process.env.XILE_RETAIL_NATIVE_D1;
 if(native){
  const {Miniflare}=await import(native),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'retail-test',compatibilityDate:'2025-04-01',manifest:{mainModule:'local.mjs',modules:{'local.mjs':{type:'esm',contents:'export default {fetch(){return new Response("local only")}}'}}},env:{DB:{type:'d1',id:'99999999-9999-4999-8999-999999999991',dev:{remote:false}}}}}]});t.after(()=>mf.dispose());
  return mf.getD1Database('DB');
 }
 const s=new DatabaseSync(':memory:');s.exec('PRAGMA foreign_keys=ON');t.after(()=>s.close());return D1(s);
}
test('fixed authorized cashier and customer travel, attendance, actual two shop sales and durable atomic receipts',async t=>{
 const m=prepareRetailPilot();assert.ok(m.ok,m.reason);
 const db=await testDb(t),schema=[marker,...schemas.flatMap(p=>splitStatements(readFileSync(new URL('./'+p,import.meta.url),'utf8')))];
 await db.batch(schema.map(q=>db.prepare(q)));await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(m.pilotId,m.epoch,m.scope.mode).run();
 const approval={approved:true,proofId:'approved-test-bootstrap',...m.scope,selection:m.selection};
 assert.equal((await bootstrapRetailPilot(db,approval,null)).ok,false);
 await db.prepare('CREATE VIEW PoP_PiLoT_AcAdEmIc_Probe AS SELECT 1 AS n').run();
 assert.equal((await bootstrapRetailPilot(db,approval,approvedRetailBootstrap)).ok,false);
 await db.prepare('DROP VIEW PoP_PiLoT_AcAdEmIc_Probe').run();
 const boot=await bootstrapRetailPilot(db,approval,approvedRetailBootstrap);assert.ok(boot.ok,JSON.stringify(boot));
 const n=async t=>(await db.prepare('SELECT count(*) AS n FROM '+t).first()).n;
 assert.equal(await n('pop_pilot_economy_receipts'),0);assert.equal(await n('pop_pilot_duty_receipt'),0);assert.equal(await n('pop_pilot_scene_state'),0);
 if(process.env.XILE_RETAIL_CAPTURE){
  const names=(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()).results.map(x=>x.name),rows={};
  for(const name of names)rows[name]=(await db.prepare('SELECT * FROM '+name).all()).results;
  // Customer insert trigger increments head exactly once. Replay pre-domain
  // revision then customer insert gives captured head; no assignment/service.
  writeFileSync(process.env.XILE_RETAIL_CAPTURE,JSON.stringify({pilotId:m.pilotId,epoch:m.epoch,mode:m.scope.mode,schema,rows,worker:m.selection,customer:m.customerId,workerStreetDistance:m.workerStreetDistanceMetres,customerStreetDistance:m.customerStreetDistanceMetres}));
 }
 const dummy=()=>({prepare(){throw Error('aliased read')}}),env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_RETAIL_ACTIVE:m.scope.mode,WORLD63_POP_RETAIL_ID:m.pilotId,WORLD63_POP_RETAIL_EPOCH:m.epoch,WORLD63_POP_RETAIL_UID:'fixture',POP_RETAIL_PILOT_DB:db,XILE_DB:dummy(),POP_PILOT_DB:dummy(),POP_CLINIC_PILOT_DB:dummy(),POP_CLEANING_PILOT_DB:dummy(),POP_LIFECYCLE_DB:dummy(),POP_MARKET_PILOT_DB:dummy()};
 const handler=createProtectedRetailPilot({authorize:r=>r.headers.get('x-fixture-user')}),origin='https://isolated.test';
 async function call(action=null,requestId='retail_request_'+String(++serial).padStart(10,'0'),extra={},options={}){
  const headers={'X-Xile-Map-Mode':'national-63','x-fixture-user':options.uid??'fixture',...(action?{origin,'content-type':'application/json'}:{})};
  const r=await handler(new Request(origin+retailPilotPath,{method:action?'POST':'GET',headers,...(action?{body:JSON.stringify({action,requestId,selection:m.selection,...extra})}:{})}),{...env,...options.env});
  const j=await r.json();return {status:r.status,value:j.pilot??j};
 }
 let serial=0;
 for(const k of ['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_LIFECYCLE_DB','POP_MARKET_PILOT_DB'])assert.equal((await call(null,undefined,{}, {env:{POP_RETAIL_PILOT_DB:env[k]}})).status,404);
 assert.equal((await call(null,undefined,{}, {uid:'other'})).status,404);assert.equal((await call('seek-work',undefined,{price:0})).status,400);
 assert.ok(!retailPage(new URL(origin+'/open-world?pop-retail-pilot=1&pop-market-pilot=1'),env,'fixture'));
 let r=(await call()).value;assert.deepEqual(r.capabilities,['seek-work']);assert.equal((await call('checkout')).value.ok,false);
 r=(await call('seek-work')).value;assert.ok(r.ok,JSON.stringify(r));r=(await call('start-commute')).value;assert.ok(r.ok,JSON.stringify(r));
 let walking=0;for(;walking<100&&r.scene.phase!=='arrived';walking++){r=(await call('advance-commute')).value;assert.ok(r.ok,JSON.stringify(r))}
 assert.equal(r.scene.phase,'arrived');assert.equal(r.scene.crossedDoors,2);assert.equal(r.scene.confirmedOnDuty,false);
 assert.equal((await call('checkout')).value.ok,false);
 let wait=0;for(;wait<10&&r.scene.waitingForShift;wait++){r=(await call('wait-for-shift')).value;assert.ok(r.ok,JSON.stringify(r))}
 r=(await call('check-in')).value;assert.ok(r.ok,JSON.stringify(r));assert.equal(r.scene.confirmedOnDuty,true);assert.deepEqual(r.capabilities,['customer-start']);assert.equal(await n('pop_pilot_duty_receipt'),1);
 assert.equal((await call('checkout')).value.ok,false);r=(await call('customer-start')).value;assert.ok(r.ok,JSON.stringify(r));
 let customerWalking=0;for(;customerWalking<100&&r.retail.customer.phase!=='arrived';customerWalking++){r=(await call('customer-step')).value;assert.ok(r.ok,JSON.stringify(r))}
 assert.deepEqual(r.capabilities,['checkout']);assert.deepEqual([r.retail.customer.meals,r.retail.customer.balance,r.retail.unit.stock,r.retail.unit.cash],[0,100,2,0]);
 const first='retail_sale_0000000001';r=(await call('checkout',first)).value;assert.ok(r.ok,JSON.stringify(r));assert.deepEqual([r.retail.customer.meals,r.retail.customer.balance,r.retail.unit.stock,r.retail.unit.cash],[1,76,1,24]);assert.equal(await n('pop_pilot_duty_receipt'),2);
 r=(await call('checkout',first)).value;assert.equal(r.replayed,true);assert.equal(await n('pop_pilot_duty_receipt'),2);
 r=(await call('checkout')).value;assert.ok(r.ok,JSON.stringify(r));assert.deepEqual([r.retail.customer.meals,r.retail.customer.balance,r.retail.unit.stock,r.retail.unit.cash],[2,52,0,48]);assert.deepEqual(r.capabilities,[]);
 assert.equal((await call('checkout')).value.ok,false);assert.equal(await n('pop_pilot_duty_receipt'),3);
 const persisted=(await call()).value;assert.deepEqual([persisted.retail.customer.meals,persisted.retail.customer.balance,persisted.retail.unit.stock,persisted.retail.unit.cash],[2,52,0,48]);
 const e=JSON.parse((await db.prepare('SELECT body FROM pop_pilot_economy_head').first()).body);assert.equal(e.assignments.length,1);assert.equal(e.shifts.length,0);assert.equal(e.wallets[0].balance,0);
 console.log(JSON.stringify({role:m.roleLabel,worksite:m.site.plotId,workerStreetDistance:m.workerStreetDistanceMetres,customerStreetDistance:m.customerStreetDistanceMetres,walking,customerWalking,actualShopSales:2,uniqueServiceReceipts:2,balance:52,unitCash:48,stock:0,meals:2,wages:0,native:!!process.env.XILE_RETAIL_NATIVE_D1}));
});
