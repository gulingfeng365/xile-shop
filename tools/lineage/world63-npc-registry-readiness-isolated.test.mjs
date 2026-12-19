import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcRegistrar} from './world63-npc-birth-native-registrar-isolated.mjs';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {withIndependentClosedBirthWatermark} from './world63-npc-independent-closure-watermark-isolated.mjs';
import {makeIsolatedNpcRegistryReadiness} from './world63-npc-registry-readiness-isolated.mjs';

test('private readiness waits for a real isolated receipt and an independent matching committed watermark',async t=>{
 const db=new DatabaseSync(':memory:'),authDb=new DatabaseSync(':memory:');t.after(()=>{db.close();authDb.close()});
 const worldId='staged-population',epochId='staged-era',scope='isolated-npc-registry-readiness-v1',
  mode='isolated-independent-npc-closure-watermark-v1',rs='isolated-npc-registration-native-v1',
  receiptId='fixture-occurred-npc';
 const local=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 const register=makeIsolatedNpcRegistrar({db,scope:rs,authority:()=>({
  worldId,epochId,scope:rs,kind:'isolated-population-registrar',observationWorldMs:2400
 })});
 db.exec(`
  INSERT INTO birth_world VALUES('staged-population','staged-era',7,20,2200);
  INSERT INTO birth_close VALUES('staged-population','staged-era',7,20,'prior-zero');
  INSERT INTO registrar_head VALUES('staged-population','staged-era',12,20,2200);
  INSERT INTO registrar_observation VALUES('fixture-occurred-npc','staged-population','staged-era',21,'staged-city',2300,
    'fixture-family','verified-npc-birth','unassigned');
 `);
 authDb.exec('CREATE TABLE acknowledged_watermark(worldId PRIMARY KEY,epochId,worldVersion,through,commitReceipt)');
 const resolve=authDb.prepare('SELECT * FROM acknowledged_watermark WHERE worldId=?');
 const guardedClosure=withIndependentClosedBirthWatermark({mode,local,readCurrentHighWatermark:key=>{
  const selected=resolve.get(key);return selected&&{...selected,authority:mode,committed:true};
 }});
 const registry=db.prepare(`SELECT world AS worldId,epoch AS epochId,id AS receiptId,type,status,source_sequence AS sourceSequence,
  cid,city AS cityId,custody,occurred_ms AS worldMs FROM registrar_event WHERE world=? AND epoch=? AND id=?`);
 const ready=makeIsolatedNpcRegistryReadiness({mode:scope,readProbe:()=>({scope,fixture:true,worldId,epochId,receiptId,after:20,sourceSequence:21}),
  readRegistrationReceipt:({worldId:w,epochId:e,receiptId:r})=>registry.get(w,e,r),guardedClosure});
 const expectReadOnly=async(status)=>{
  const counts=()=>[db,authDb].map(x=>x.prepare('SELECT total_changes() AS n').get().n);
  const before=counts();assert.deepEqual(await ready(),{readOnly:true,canExecute:false,status});assert.deepEqual(counts(),before);
 };
 assert.equal((await makeIsolatedNpcRegistryReadiness({mode:scope})()).status,'not-connected');
 await expectReadOnly('waiting-for-source-receipt');
 const res=await register(new Request('http://127.0.0.1/__npc_qa/record-occurred-birth',{method:'POST',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'register-observed-npc-birth',observationId:receiptId,expectedVersion:12})}));
 assert.equal(res.status,201);
 const committed=local.recordPreviouslyRegisteredBirth({eventId:receiptId,worldId,epochId,expectedVersion:7,verifiedWorldMs:2400});
 assert.equal(committed.status,'recorded');
 await expectReadOnly('waiting-for-verified-closure');
 authDb.prepare('INSERT INTO acknowledged_watermark VALUES(?,?,?,?,?)').run(worldId,epochId,committed.version,committed.sequence,committed.receipt);
 await expectReadOnly('ready-for-isolated-review');
});
