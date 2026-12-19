import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcRegistrar} from './world63-npc-birth-native-registrar-isolated.mjs';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {makeIsolatedNpcBirthReader} from './world63-npc-original-birth-reader-isolated.mjs';

const worldId='synthetic-native-world',epochId='synthetic-native-epoch',scope='isolated-npc-registration-native-v1';
const now=2200;
const terminal={eventId:'synthetic-before',state:'confirmed-death',actorKind:'npc',ownerId:'synthetic-controller',
 cid:'synthetic-retired',generation:3,worldMs:2000,birthCursor:100,worldId,epochId};

test('two authorized native HTTP registration commands produce stable receipts for the isolated world transaction',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const world=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 const register=makeIsolatedNpcRegistrar({db,scope,authority:req=>req.headers.get('x-isolated-test-role')==='registrar'
  ?{worldId,epochId,scope,kind:'isolated-population-registrar',observationWorldMs:now}:null});
 const read=makeIsolatedNpcBirthReader({mode:'npc-birth-receipts-readonly-isolated-v1',...world});
 // These are isolated verified observations, not registration/receipt rows.
 db.exec(`INSERT INTO birth_world VALUES('synthetic-native-world','synthetic-native-epoch',2,100,2000);
  INSERT INTO birth_close VALUES('synthetic-native-world','synthetic-native-epoch',2,100,'synthetic-prior');
  INSERT INTO registrar_head VALUES('synthetic-native-world','synthetic-native-epoch',8,100,2000);
  INSERT INTO registrar_observation VALUES
   ('synthetic-observed-first','synthetic-native-world','synthetic-native-epoch',101,'synthetic-city-a',2010,'synthetic-family-a','verified-npc-birth','unassigned'),
   ('synthetic-observed-next','synthetic-native-world','synthetic-native-epoch',102,'synthetic-city-b',2010,'synthetic-family-b','verified-npc-birth','unassigned'),
   ('synthetic-profile-only','synthetic-native-world','synthetic-native-epoch',103,'synthetic-city-b',2011,'synthetic-family-b','profile-created','synthetic-controlled');`);
 const server=createServer(async(req,res)=>{
  try{
   let body='';for await(const chunk of req)body+=chunk;
   const reply=await register(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,body}));
   res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(await reply.text());
  }catch(e){res.writeHead(500);res.end(String(e.message))}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const send=async(id,version,role='registrar',extra={})=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/__npc_qa/record-occurred-birth',{
   method:'POST',headers:{'Content-Type':'application/json','x-isolated-test-role':role},
   body:JSON.stringify({op:'register-observed-npc-birth',observationId:id,expectedVersion:version,...extra})});
  return {httpStatus:r.status,...await r.json()};
 };
 const count=()=>db.prepare('SELECT count(*) AS n FROM registrar_event').get().n;
 assert.equal((await read({terminal,worldId,epochId})).code,'no-eligible-birth');
 assert.equal((await send('missing-event',8)).code,'observed-birth-unverified');
 assert.equal((await send('synthetic-profile-only',8)).code,'observed-birth-unverified');
 assert.equal((await send('synthetic-observed-first',8,'ordinary')).httpStatus,403);
 assert.equal((await send('synthetic-observed-first',8,'registrar',{cid:'not-allowed'})).code,'invalid-command');
 assert.equal((await send('synthetic-observed-next',8)).code,'registrar-cursor-gap');
 assert.equal(count(),0);
 const a=await send('synthetic-observed-first',8),b=await send('synthetic-observed-next',9);
 assert.deepEqual([a.httpStatus,a.sequence,b.httpStatus,b.sequence],[201,101,201,102]);
 assert.match(a.cid,/^synthetic-npc-/);assert.notEqual(a.cid,b.cid);
 const replay=await send('synthetic-observed-first',8);
 assert.equal(replay.cid,a.cid);assert.equal(replay.receiptId,a.receiptId);assert.equal(replay.status,'already-recorded');assert.equal(count(),2);
 for(const [receipt,version] of [[a,2],[b,3]]){
  const committed=world.recordPreviouslyRegisteredBirth({eventId:receipt.receiptId,worldId,epochId,expectedVersion:version,verifiedWorldMs:now});
  assert.equal(committed.status,'recorded');assert.equal(committed.cid,receipt.cid);
 }
 const r=await read({terminal,worldId,epochId});
 assert.equal(r.nextCid,a.cid);assert.equal(r.birthSnapshot.worldVersion,4);
 assert.equal(db.prepare('SELECT count(*) AS n FROM birth_event').get().n,2);
});
