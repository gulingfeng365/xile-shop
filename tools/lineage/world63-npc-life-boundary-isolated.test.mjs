import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcLifeBoundary} from './world63-npc-life-boundary-isolated.mjs';
import {makeIsolatedNpcRegistrar} from './world63-npc-birth-native-registrar-isolated.mjs';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';

const worldId='synthetic-boundary-world',epochId='synthetic-boundary-epoch';
const scope='isolated-npc-life-candidate-read-v1', registrarScope='isolated-npc-registration-native-v1';
test('same-world authoritative terminal and registrar window yield one read-only NPC successor',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const closedWindow=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 const registrar=makeIsolatedNpcRegistrar({db,scope:registrarScope,authority:()=>({scope:registrarScope,
  kind:'isolated-population-registrar',worldId,epochId,observationWorldMs:1400})});
 // These are local test receipts and observations, not real players or a death request.
 db.exec(`CREATE TABLE isolated_npc_terminal(event TEXT PRIMARY KEY,cid TEXT,owner TEXT,generation INTEGER,
  world_ms INTEGER,cursor INTEGER,world TEXT,epoch TEXT,kind TEXT,outcome TEXT,genuine_receipt TEXT,committed INTEGER,type TEXT);
  INSERT INTO isolated_npc_terminal VALUES
   ('valid-terminal','fake-old-cid','fake-npc-owner',4,1100,100,'synthetic-boundary-world','synthetic-boundary-epoch','npc','confirmed-death','synthetic-terminal-receipt',1,'life.ended'),
   ('pending-terminal','fake-pending-cid','fake-other-npc',1,1100,100,'synthetic-boundary-world','synthetic-boundary-epoch','npc','confirmed-death','synthetic-uncommitted',0,'life.ended'),
   ('foreign-terminal','fake-other-world-cid','fake-other-world-npc',1,1100,100,'different-world','synthetic-boundary-epoch','npc','confirmed-death','synthetic-foreign',1,'life.ended');
  INSERT INTO birth_world VALUES('synthetic-boundary-world','synthetic-boundary-epoch',2,100,1100);
  INSERT INTO birth_close VALUES('synthetic-boundary-world','synthetic-boundary-epoch',2,100,'synthetic-empty-window');
  INSERT INTO registrar_head VALUES('synthetic-boundary-world','synthetic-boundary-epoch',8,100,1100);
  INSERT INTO registrar_observation VALUES
   ('synthetic-first','synthetic-boundary-world','synthetic-boundary-epoch',101,'synthetic-city-a',1300,'synthetic-family-a','verified-npc-birth','unassigned'),
   ('synthetic-second','synthetic-boundary-world','synthetic-boundary-epoch',102,'synthetic-city-b',1300,'synthetic-family-b','verified-npc-birth','unassigned');`);
 const api=makeIsolatedNpcLifeBoundary({db,scope,closedWindow,authorize:()=>({scope,kind:'isolated-lifecycle-reader',worldId,epochId})});
 const get=(terminal,method='GET')=>api(new Request('http://127.0.0.1/__npc_qa/life-candidate?'+new URLSearchParams({terminal}),{method}));
 const changes=()=>db.prepare('SELECT total_changes() AS n').get().n;
 const before=changes();
 for(const unknown of ['none','pending-terminal','foreign-terminal'])
  assert.deepEqual(await (await get(unknown)).json(),{status:'waiting',code:'unconfirmed-life'});
 assert.equal((await get('valid-terminal','POST')).status,405);
 assert.equal((await (await get('valid-terminal')).json()).code,'no-eligible-birth');
 assert.equal(changes(),before);
 let first;
 for(const [id,sourceVersion,worldVersion] of [['synthetic-first',8,2],['synthetic-second',9,3]]){
  const r=await registrar(new Request('http://127.0.0.1/__npc_qa/record-occurred-birth',{method:'POST',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'register-observed-npc-birth',observationId:id,expectedVersion:sourceVersion})}));
  assert.equal(r.status,201);
  const issued=await r.json();first??=issued.cid;
  assert.equal(closedWindow.recordPreviouslyRegisteredBirth({eventId:issued.receiptId,worldId,epochId,
   expectedVersion:worldVersion,verifiedWorldMs:1400}).status,'recorded');
 }
 const readStart=changes();
 const a=await (await get('valid-terminal')).json();
 assert.equal(a.status,'candidate');assert.equal(a.nextCid,first);assert.equal(a.ownerId,'fake-npc-owner');
 assert.equal(a.fromCid,'fake-old-cid');assert.equal(a.generation,5);assert.equal(a.birthSnapshot.worldId,worldId);
 assert.equal(changes(),readStart);
 // Registry uncertainty after world commit must withhold the whole page,
 // not allow the second person to silently replace the first candidate.
 db.exec("UPDATE registrar_event SET custody=NULL WHERE id='synthetic-first'");
 const unknownStart=changes();
 assert.deepEqual(await (await get('valid-terminal')).json(),{status:'waiting',code:'birth-window-unverified'});
 assert.equal(changes(),unknownStart);
});
