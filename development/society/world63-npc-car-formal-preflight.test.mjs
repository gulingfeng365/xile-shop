import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox} from './preview.mjs';
import {npcCarFormalPreflight as check} from './world63-npc-car-formal-preflight.mjs';

const input={actorId:'civic-19',model:1,catalogHash:'1'.repeat(64)};
const epoch='national-initial-world.formal.v2';
const schema=readFileSync(new URL('./world63-vehicle-registration.candidate.sql',import.meta.url),'utf8');
function fixture(t,{cash=720,cid=null,npcRevision=2,register=false}={}){
 const {db,XILE_DB}=sandbox(':memory:');t.after(()=>db.close());
 db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,9)").run();
 db.prepare("INSERT INTO society_world VALUES(1,1,?)").run('{"format":2}');
 db.prepare("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,10)").run(epoch);
 db.prepare("UPDATE society_world SET version=3 WHERE singleton=1").run();
 db.prepare("INSERT INTO society_entities VALUES('npcs','19',?,?)")
  .run(npcRevision,JSON.stringify({funds:cash,...(cid?{cid}:{})}));
 db.prepare("INSERT INTO society_entities VALUES('firms','8',2,?)")
  .run('{"city":0,"sector":8,"open":true,"sealed":0,"stock":99}');
 if(register)db.exec(schema);
 return {db,XILE_DB};
}
function provider(c){
 return {...c,entityId:'19',identityRef:'identity-v1',
  quote:{ref:c.quoteRef,total:67422,revision:5,current:true},
  stock:{vehicleId:'issued-test-1',issuanceRef:'register:1',dealerEntityId:'8',available:true},
  bay:{physicalSlot:'surveyed-test-1',rightRef:'lease-proof-1',ownerCid:c.cid,available:true,geometryVerified:true,mapRevision:'map-8'},
  registration:{vehicleId:'issued-test-1',plateKey:'sim-test-AB12',issuanceRef:'register:1',issuerRef:'issuer-1'}};
}
test('formal-shaped NPC and dealer rows produce an exact, read-only, fail-closed preflight without balance/title/plate leakage',async t=>{
 const {db,XILE_DB}=fixture(t);const before=db.prepare('SELECT total_changes() AS n').get().n;
 const r=await check(XILE_DB,input);
 assert.equal(r.epoch,epoch);assert.equal(r.worldRevision,3);assert.equal(r.npcRevision,2);
 assert.equal(r.dealerRevision,2);assert.equal(r.coversQuote,false);assert.equal(r.eligible,false);
 assert.ok(r.quoteRef.endsWith(':59800:5292:2210:120:67422'));
 assert.deepEqual(r.missing,['funds-insufficient','authoritative-npc-cid-link','authoritative-current-price',
  'dealer-real-unit-stock','valid-private-bay-right','single-official-registration']);
 assert.ok(!JSON.stringify(r).includes('720'));
 assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before);
 assert.deepEqual((await check(XILE_DB,{...input,actorId:'NPC-148'})).missing,['invalid-scene-worker-or-private-vehicle-model']);
});
test('stale NPC row and stale world-bound provider proof never qualify',async t=>{
 const {XILE_DB}=fixture(t,{npcRevision:4});
 assert.deepEqual((await check(XILE_DB,input)).missing,['missing-current-npc-funds-record']);
 const {XILE_DB:fresh}=fixture(t,{cash:90000,cid:'fixture-cid-19',register:true});
 const r=await check(fresh,{...input,authorities:c=>({...provider(c),worldRevision:c.worldRevision-1})});
 assert.equal(r.eligible,false);
 assert.ok(r.missing.includes('authoritative-npc-cid-link'));
 assert.ok(r.missing.includes('single-official-registration'));
});
test('approved registration by exact issued stock ID is verified without returning the plate; guessed and duplicate plates rejected',async t=>{
 const {db,XILE_DB}=fixture(t,{cash:90000,cid:'fixture-cid-19',register:true});
 const insert=db.prepare('INSERT INTO formal_vehicle_registration_candidate VALUES(?,?,?,?,?,?)');
 insert.run('issued-test-1','sim-test-AB12','register:1',epoch,'issuer-1',123);
 const accepted=await check(XILE_DB,{...input,authorities:provider});
 assert.equal(accepted.eligible,true);
 assert.ok(!JSON.stringify(accepted).includes('sim-test-AB12'));assert.deepEqual(accepted.missing,[]);
 const guessed=await check(XILE_DB,{...input,authorities:c=>{
  const p=provider(c);p.registration.plateKey='sim-test-XY19';return p;
 }});
 assert.deepEqual(guessed.missing,['single-official-registration']);
 assert.throws(()=>insert.run('issued-test-2','SIM-TEST-ab12','register:2','later-epoch','issuer-1',124),/UNIQUE/);
 assert.throws(()=>insert.run('issued-test-1','sim-test-same-unit','register:2',epoch,'issuer-1',124),/UNIQUE/);
 assert.throws(()=>db.exec("INSERT OR REPLACE INTO formal_vehicle_registration_candidate VALUES('issued-fake','SIM-TEST-AB12','register:fake','later-epoch','issuer-1',125)"),/UNIQUE/);
 assert.throws(()=>db.exec("UPDATE formal_vehicle_registration_candidate SET plate_key='reissued'"),/immutable/);
 assert.throws(()=>db.exec('DELETE FROM formal_vehicle_registration_candidate'),/cannot be reissued/);
 // Private ownership can change in the title authority without replacing the plate.
 db.exec("CREATE TABLE test_private_title(vehicle_id TEXT PRIMARY KEY,owner TEXT); INSERT INTO test_private_title VALUES('issued-test-1','first'); UPDATE test_private_title SET owner='second'");
 assert.equal(db.prepare('SELECT plate_key FROM formal_vehicle_registration_candidate WHERE vehicle_id=?')
  .get('issued-test-1').plate_key,'sim-test-AB12');
});
