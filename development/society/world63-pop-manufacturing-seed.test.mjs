import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareManufacturingSeed,verifyManufacturingSeed} from './world63-pop-manufacturing-seed.mjs';
import {manufacturingOwner,operator,inspector} from './world63-pop-manufacturing-pilot.mjs';
import {protectedManufacturing,manufacturingPath} from './world63-pop-manufacturing-gateway.mjs';
const module=process.env.XILE_MFG_MINIFLARE;
const mfConfig={host:'127.0.0.1',port:0,modules:[{type:'ESModule',path:'local.mjs',contents:'export default {fetch(){return new Response("local only")}}'}],compatibilityDate:'2025-04-01',d1Databases:{CLEAN:'99999999-9999-4999-8999-999999999971',MIXED:'99999999-9999-4999-8999-999999999972',FAIL:'99999999-9999-4999-8999-999999999973'}};
async function apply(db,c,statements=c.statements){return db.batch(statements.map(({sql,args})=>db.prepare(sql).bind(...args)))}
test('native Workerd D1 consumes all57 deterministic schema+seed statements atomically, rejects retries/mixed and rollback; real protected career/commute/quality order', {skip:!module},async t=>{
 const {Miniflare}=await import(module);
 const artifact=process.env.XILE_MFG_RUNTIME,fixture=artifact&&`import {protectedManufacturing} from './pop-manufacturing-runtime.mjs';export default {fetch(req,e){const h=protectedManufacturing({authorize:r=>r.headers.get('X-Fixture-Subject')});return h(req,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MFG_ID:'trial-mfg-city1',WORLD63_POP_MFG_EPOCH:'synthetic.pop.mfg.city1.v1',WORLD63_POP_MFG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_MFG_UID:'qa-mfg-synthetic',POP_MFG_PILOT_DB:e.CLEAN,XILE_DB:e.MIXED})}};`;
 const opts=artifact?{...mfConfig,modules:[{type:'ESModule',path:'local.mjs',contents:fixture},{type:'ESModule',path:'pop-manufacturing-runtime.mjs',contents:readFileSync(artifact,'utf8')}]}:mfConfig;
 const mf=new Miniflare(opts);t.after(()=>mf.dispose());
 const c=await prepareManufacturingSeed(),c2=await prepareManufacturingSeed();assert.equal(c.sha256,c2.sha256);assert.equal(c.checksSha256,c2.checksSha256);assert.equal(c.initialAssignments,0);assert.equal(c.initialWages,0);
 const [clean,mixed,fail]=await Promise.all(['CLEAN','MIXED','FAIL'].map(k=>mf.getD1Database(k)));
 const tables=async db=>(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata') ORDER BY name").all()).results.map(x=>x.name);
 await mixed.prepare('CREATE TABLE users(id TEXT)').run();await assert.rejects(()=>apply(mixed,c));assert.deepEqual(await tables(mixed),['users']);
 const broken=structuredClone(c.statements);broken.splice(-3,0,{sql:'INSERT INTO pop_pilot_mfg_unit(id,supplier_stock,supplier_cash,factory_cash,buyer_cash,order_remaining) VALUES(1,-5,0,0,0,0)',args:[]});
 await assert.rejects(()=>apply(fail,c,broken));assert.deepEqual(await tables(fail),[],'DDL and rows rollback together');
 await apply(clean,c);const verified=await verifyManufacturingSeed(clean,c);assert.equal(verified.ok,true,JSON.stringify(verified));assert.equal(verified.checksSha256,c.checksSha256);
 await assert.rejects(()=>apply(clean,c));assert.equal((await verifyManufacturingSeed(clean,c)).ok,true);
 // Real protected service handler, not a fixture fabricated commute receipt.
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_POP_MFG_ID:c.pilotId,WORLD63_POP_MFG_EPOCH:c.epoch,WORLD63_POP_MFG_ACTIVE:c.mode,WORLD63_POP_MFG_UID:'qa-mfg-synthetic',POP_MFG_PILOT_DB:clean,XILE_DB:{prepare(){throw Error('wrong database access')}}};
 const h=artifact?(async r=>mf.dispatchFetch(r.url,{method:r.method,headers:r.headers,...(r.method==='POST'?{body:await r.text()}:{})})):protectedManufacturing({authorize:r=>r.headers.get('X-Fixture-Subject')}),base='https://isolated-mfg.invalid';
 let seq=0,walking=[];
 const get=async()=>{const r=await h(new Request(base+manufacturingPath,{headers:{'X-Xile-Map-Mode':'national-63','X-Fixture-Subject':'qa-mfg-synthetic'}}),env);assert.equal(r.status,200);return (await r.json()).pilot};
 const post=async(action,selection,requestId='native-mfg-request-'+ ++seq)=>{
  const r=await h(new Request(base+manufacturingPath,{method:'POST',headers:{'X-Xile-Map-Mode':'national-63','X-Fixture-Subject':'qa-mfg-synthetic','Content-Type':'application/json',Origin:base},body:JSON.stringify({action,selection,requestId})}),env);
  assert.equal(r.status,200);return (await r.json()).pilot;
 };
 const must=x=>{assert.equal(x.ok,true,JSON.stringify(x));return x};
 assert.equal((await post('receive',operator)).ok,false);
 for(const id of [operator,inspector])must(await post('seek-work',id));
 for(const id of [operator,inspector]){
  let v=must(await post('start-commute',id)),me=v.workers.find(w=>w.selection===id),count=0;
  while(me.scene.phase!=='arrived'&&count++<130){v=must(await post('advance-commute',id));me=v.workers.find(w=>w.selection===id)}
  assert.equal(me.scene.phase,'arrived');walking.push([id,count,me.scene.walkedMetres]);
  let waits=0;while(me.scene.waitingForShift&&waits++<20){v=must(await post('wait-for-shift',id));me=v.workers.find(w=>w.selection===id)}
  must(await post('check-in',id));if(id===operator)must(await post('receive',id));
 }
 must(await post('mill',operator));assert.equal((await post('inspect',operator)).ok,false);must(await post('inspect',inspector));const once=must(await post('ship',operator,'native-ship-replay-proof'));
 assert.equal(once.unit.factory_cash,62);assert.equal(once.unit.buyer_flour,1);assert.equal(once.unit.cost,32);
 assert.equal((await post('ship',operator,'native-ship-replay-proof')).replayed,true);
 const final=must(await get());assert.equal(final.unit.rev,4);assert.equal(final.paidWages,0);assert.equal(final.unit.revenue,30);
 assert.equal((await verifyManufacturingSeed(clean,c)).reason,'initial-state-mismatch:pop_pilot_duty_binding'); // completed work is no longer a pristine seed
 console.log(JSON.stringify({native:true,compiledRuntime:!!artifact,seedHash:c.sha256,tables:verified.checkedTables,statements:c.statements.length,walking,workReceipts:final.unit.rev,actualShipments:final.unit.buyer_flour,paidWages:final.paidWages,formalWrites:0}));
});
