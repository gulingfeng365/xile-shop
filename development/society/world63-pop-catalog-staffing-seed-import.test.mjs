import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {approvedCatalogImport,importCatalogStaffingSeed} from './world63-pop-catalog-staffing-seed-import.mjs';
const seed=JSON.parse(readFileSync(new URL('./world63-pop-catalog-staffing-initial.json',import.meta.url),'utf8'));
const target={accountId:'0123456789abcdef0123456789abcdef',databaseId:'11111111-1111-4111-8111-111111111111',databaseName:'xile-pop-catalog-staffing'};
const formalId='22222222-2222-4222-8222-222222222222';
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());let writes=0,lose=false,abortAt=-1,bindings=[{name:'XILE_DB',databaseId:formalId,active:true}];
 const transport={describe:async(accountId,databaseId)=>({verified:true,inventoryComplete:true,accountId,databaseId,databaseName:target.databaseName,bindings}),
 async read(a,id,{sql,params}){assert.equal(a,target.accountId);assert.equal(id,target.databaseId);return db.prepare(sql).all(...params)},
 async batch(a,id,stmts){assert.equal(a,target.accountId);assert.equal(id,target.databaseId);writes++;db.exec('BEGIN IMMEDIATE');
 try{for(let i=0;i<stmts.length;i++){if(i===abortAt)throw Error('fixture atomic failure');const q=stmts[i];db.prepare(q.sql).run(...q.params)}db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 if(lose){lose=false;throw Error('fixture committed response lost')}
 }};
 const run=(patch={})=>importCatalogStaffingSeed({seed,target,transport,permit:approvedCatalogImport,...patch});
 return {db,run,transport,writes:()=>writes,lose:()=>lose=true,abort:n=>abortAt=n,bind:b=>bindings=b};
}
test('native SQLite phase-by-phase initialization, immutable initial seed, active binding verify-only and idempotent retry',async t=>{
 const x=fixture(t);
 for(const phase of [0,1,2]){const r=await x.run({maxPhases:1});assert.equal(r.ok,true,r.reason);assert.equal(r.phase,phase);assert.equal(r.ready,phase===2);assert.equal(r.applied,1)}
 assert.equal(x.db.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,14);
 assert.equal(x.db.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,0);
 assert.equal(x.db.prepare('SELECT count(*) n FROM pop_pilot_economy_head').get().n,1);
 const writes=x.writes();x.bind([{name:'XILE_DB',databaseId:formalId,active:true},{name:'POP_CATALOG_STAFFING_DB',databaseId:target.databaseId,active:true}]);
 const r=await x.run();assert.ok(r.ok,r.reason);assert.equal(r.replay,true);assert.equal(x.writes(),writes);
});
test('all phases recover lost committed responses and transaction failure without partial schema/seed',async t=>{
 const x=fixture(t);
 for(let phase=0;phase<=2;phase++){
  x.abort(1);assert.equal((await x.run({maxPhases:1})).ok,false);x.abort(-1);
  // Native SQLite confirms current checkpoint still previous phase.
  const have=x.db.prepare("SELECT name FROM sqlite_master WHERE name='xile_catalog_seed_v1'").get();
  if(phase===0)assert.equal(have,undefined);else assert.equal(x.db.prepare('SELECT phase FROM xile_catalog_seed_v1').get().phase,phase-1);
  x.lose();assert.equal((await x.run({maxPhases:1})).ok,false);
  assert.equal(x.db.prepare('SELECT phase FROM xile_catalog_seed_v1').get().phase,phase);
 }
 const replay=await x.run();assert.ok(replay.ok,replay.reason);assert.equal(replay.replay,true);
});
test('reject wrong physical alias, changed fixture, unsupported active binding, occupied DB and additional tables before writing',async t=>{
 const a=fixture(t);a.bind([{name:'XILE_DB',databaseId:target.databaseId,active:true}]);assert.equal((await a.run()).ok,false);assert.equal(a.writes(),0);
 const b=fixture(t);b.bind([{name:'XILE_DB',databaseId:formalId,active:true},{name:'POP_OTHER_DB',databaseId:target.databaseId,active:false}]);assert.equal((await b.run()).ok,false);assert.equal(b.writes(),0);
 const c=fixture(t);c.db.exec('CREATE TABLE users(id TEXT)');assert.equal((await c.run()).ok,false);assert.equal(c.writes(),0);
 const d=fixture(t);const changed=structuredClone(seed);changed.rows.pop_pilot_meta[0].epoch='synthetic.other';assert.equal((await d.run({seed:changed})).ok,false);assert.equal(d.writes(),0);
 d.bind([{name:'XILE_DB',databaseId:formalId,active:true},{name:'POP_CATALOG_STAFFING_DB',databaseId:target.databaseId,active:true}]);assert.equal((await d.run()).ok,false);assert.equal(d.writes(),0);
 const e=fixture(t);assert.ok((await e.run({maxPhases:1})).ok);e.db.exec('CREATE TABLE other_store(id INTEGER)');assert.equal((await e.run()).ok,false);assert.equal(e.writes(),1);
});
test('simultaneous retries cannot duplicate rows; unowned existing catalog schema is not adopted',async t=>{
 const x=fixture(t);const [a,b]=await Promise.all([x.run(),x.run()]);assert.ok(a.ok||b.ok);
 const r=await x.run();assert.ok(r.ok,r.reason);
 assert.equal(x.db.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,14);
 const legacy=fixture(t);for(const q of seed.schema)legacy.db.exec(q);assert.equal((await legacy.run()).ok,false);assert.equal(legacy.writes(),0);
});

