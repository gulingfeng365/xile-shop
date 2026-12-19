import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcRegistrar} from './world63-npc-birth-native-registrar-isolated.mjs';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {makeIsolatedNpcLifeBoundary} from './world63-npc-life-boundary-isolated.mjs';

test('original isolated registration can only become a candidate after the same world commit closes its own version',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const worldId='fixture-npc-realm',epochId='fixture-live-epoch',other='fixture-distinct-realm';
 const mode='isolated-npc-registration-native-v1',scope='isolated-npc-life-candidate-read-v1';
 const storage=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 const auth=req=>({worldId:req.headers.get('x-fixture-population-authority')==='other'?other:worldId,
  epochId,scope:mode,kind:'isolated-population-registrar',observationWorldMs:2200});
 const register=makeIsolatedNpcRegistrar({db,scope:mode,authority:auth});
 db.exec(`
  CREATE TABLE isolated_npc_terminal(event PRIMARY KEY,cid,owner,generation,world_ms,cursor,world,epoch,kind,outcome,genuine_receipt,committed,type);
  INSERT INTO isolated_npc_terminal VALUES('prior-terminal','old-npc','fixture-owner',2,2000,100,
    'fixture-npc-realm','fixture-live-epoch','npc','confirmed-death','fixture-ended-receipt',1,'life.ended');
  INSERT INTO birth_world VALUES('fixture-npc-realm','fixture-live-epoch',2,100,2000);
  INSERT INTO birth_close VALUES('fixture-npc-realm','fixture-live-epoch',2,100,'fixture-closed-before');
  INSERT INTO registrar_head VALUES
   ('fixture-npc-realm','fixture-live-epoch',5,100,2000),
   ('fixture-distinct-realm','fixture-live-epoch',5,100,2000);
  INSERT INTO registrar_observation VALUES
   ('occurred-101','fixture-npc-realm','fixture-live-epoch',101,'city-a',2010,'fixture-family','verified-npc-birth','unassigned'),
   ('foreign-101','fixture-distinct-realm','fixture-live-epoch',101,'city-a',2010,'fixture-family','verified-npc-birth','unassigned');
 `);
 const preview=makeIsolatedNpcLifeBoundary({db,scope,closedWindow:storage,authorize:()=>({
  scope,worldId,epochId,kind:'isolated-lifecycle-reader'
 })});
 const server=createServer(async (req,res)=>{
  try{
   let body='';for await(const chunk of req)body+=chunk;
   const url='http://127.0.0.1'+req.url;
   const r=await (new URL(url).pathname==='/__npc_qa/record-occurred-birth'?register:preview)(
    new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body}:{})}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());
  }catch(e){res.writeHead(500);res.end(String(e.message))}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const origin='http://127.0.0.1:'+server.address().port;
 const read=async()=>{
  const r=await fetch(origin+'/__npc_qa/life-candidate?terminal=prior-terminal');
  assert.equal(r.status,200);return r.json();
 };
 const issue=async(observationId,who='this')=>{
  const r=await fetch(origin+'/__npc_qa/record-occurred-birth',{method:'POST',
   headers:{'Content-Type':'application/json','x-fixture-population-authority':who},
   body:JSON.stringify({op:'register-observed-npc-birth',observationId,expectedVersion:5})});
  return {http:r.status,...await r.json()};
 };
 const consume=(eventId,expectedVersion)=>storage.recordPreviouslyRegisteredBirth({
  eventId,worldId,epochId,expectedVersion,verifiedWorldMs:2200
 });
 const worldSnapshot=()=>Object.fromEntries(['birth_world','birth_close','birth_event'].map(name=>
  [name,db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all()]));
 const baseline=worldSnapshot(), waiting={status:'waiting',code:'no-eligible-birth'};
 assert.deepEqual(await read(),waiting);
 assert.equal((await issue('never-occurred')).code,'observed-birth-unverified');
 const foreign=await issue('foreign-101','other');
 assert.equal(foreign.http,201);
 assert.equal(consume('never-occurred',2).code,'unconfirmed-original-birth');
 assert.equal(consume(foreign.receiptId,2).code,'unconfirmed-original-birth');
 assert.deepEqual(worldSnapshot(),baseline);

 const valid=await issue('occurred-101');
 assert.equal(valid.http,201);
 assert.deepEqual(await read(),waiting,'original upstream registration alone is not a closed birth');
 // Fixture-only forced final failure after local version and birth insert.
 db.exec(`CREATE TRIGGER pause_fixture_close BEFORE INSERT ON birth_close WHEN NEW.version=3
   BEGIN SELECT RAISE(ABORT,'fixture-close-abort'); END;`);
 assert.throws(()=>consume(valid.receiptId,2),/fixture-close-abort/);
 assert.deepEqual(worldSnapshot(),baseline,'version, row and closure rolled back together');
 assert.deepEqual(await read(),waiting,'the real candidate endpoint cannot see a partly committed birth');
 assert.equal(db.prepare('SELECT cid FROM registrar_event WHERE id=?').get(valid.receiptId).cid,valid.cid);

 db.exec('DROP TRIGGER pause_fixture_close');
 const committed=consume(valid.receiptId,2);
 assert.deepEqual([committed.status,committed.version,committed.sequence,committed.receipt],['recorded',3,101,valid.receiptId]);
 const result=await read();
 assert.deepEqual([result.status,result.nextCid,result.birthSnapshot.worldVersion,result.birthSnapshot.through,result.birthSnapshot.commitReceipt],
  ['candidate',valid.cid,3,101,valid.receiptId]);
 const after=worldSnapshot();
 assert.equal(consume(valid.receiptId,2).status,'already-recorded');
 assert.deepEqual(await read(),result);
 assert.deepEqual(worldSnapshot(),after,'receipt replay and preview do not advance any table');
});
