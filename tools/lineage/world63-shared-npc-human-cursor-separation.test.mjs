import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {makeIsolatedSharedLifePreview} from './world63-shared-life-preview-isolated.mjs';
import {makeIsolatedHumanLifeBoundary} from './world63-human-life-boundary-isolated.mjs';
import {makeIsolatedNpcLifeBoundary} from './world63-npc-life-boundary-isolated.mjs';
import {makeIsolatedNpcRegistrar} from './world63-npc-birth-native-registrar-isolated.mjs';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';

const w='synthetic-common-world',e='synthetic-common-epoch',hs='isolated-human-life-preview-v1',
 ns='isolated-npc-life-candidate-read-v1',ss='isolated-shared-life-preview-v1',rs='isolated-npc-registration-native-v1';
test('a shared realm never uses the NPC birth cursor to authorize the current human old CID',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const birth=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 const registrar=makeIsolatedNpcRegistrar({db,scope:rs,authority:()=>({scope:rs,kind:'isolated-population-registrar',worldId:w,epochId:e,observationWorldMs:1400})});
 db.exec(`
  CREATE TABLE shared_canonical_role(world,epoch,cid,owner,kind CHECK(kind IN ('human','npc')),generation,PRIMARY KEY(world,epoch,cid));
  CREATE TABLE shared_terminal_read(event PRIMARY KEY,world,epoch,cid,owner,generation,receipt,committed);
  CREATE TABLE isolated_npc_terminal(event PRIMARY KEY,cid,owner,generation,world_ms,cursor,world,epoch,kind,outcome,genuine_receipt,committed,type);
  CREATE TABLE human_world_read(world,epoch,version,PRIMARY KEY(world,epoch));
  CREATE TABLE human_terminal_read(event PRIMARY KEY,world,epoch,owner,cid,generation,world_ms,receipt,type,committed,state);
  CREATE TABLE human_consent_read(intent PRIMARY KEY,event,world,epoch,owner,from_cid,generation,next_cid,method,receipt,confirmed,active,expires);
  CREATE TABLE human_avatar_read(cid PRIMARY KEY,world,epoch,kind,owner,controller,custody,state,opt_in,reservation_event,reservation_uid,reservation_receipt,revision,until,from_cid,generation);
  INSERT INTO shared_canonical_role VALUES
   ('synthetic-common-world','synthetic-common-epoch','old-human','synthetic-owner','human',3),
   ('synthetic-common-world','synthetic-common-epoch','old-npc','synthetic-npc-owner','npc',2);
  INSERT INTO shared_terminal_read VALUES
   ('terminal-human','synthetic-common-world','synthetic-common-epoch','old-human','synthetic-owner',3,'terminal-human-receipt',1),
   ('terminal-npc','synthetic-common-world','synthetic-common-epoch','old-npc','synthetic-npc-owner',2,'terminal-npc-receipt',1);
  INSERT INTO isolated_npc_terminal VALUES
   ('terminal-npc','old-npc','synthetic-npc-owner',2,1100,100,'synthetic-common-world','synthetic-common-epoch','npc','confirmed-death','terminal-npc-receipt',1,'life.ended'),
   ('terminal-human','old-human','synthetic-owner',3,1100,100,'synthetic-common-world','synthetic-common-epoch','npc','confirmed-death','stale-wrong-type',1,'life.ended');
  INSERT INTO human_world_read VALUES('synthetic-common-world','synthetic-common-epoch',19);
  INSERT INTO human_terminal_read VALUES('terminal-human','synthetic-common-world','synthetic-common-epoch','synthetic-owner','old-human',3,1100,'terminal-human-receipt','life.ended',1,'confirmed-death');
  INSERT INTO human_consent_read VALUES('intent-human','terminal-human','synthetic-common-world','synthetic-common-epoch','synthetic-owner','old-human',3,'own-avatar','create-own','consent-receipt',1,1,1900);
  INSERT INTO human_avatar_read VALUES('own-avatar','synthetic-common-world','synthetic-common-epoch','own','synthetic-owner',NULL,'owned','available',0,'terminal-human','synthetic-owner','reservation-receipt',4,1800,'old-human',3);
  INSERT INTO birth_world VALUES('synthetic-common-world','synthetic-common-epoch',2,100,1100);
  INSERT INTO birth_close VALUES('synthetic-common-world','synthetic-common-epoch',2,100,'synthetic-empty');
  INSERT INTO registrar_head VALUES('synthetic-common-world','synthetic-common-epoch',8,100,1100);
  INSERT INTO registrar_observation VALUES('synthetic-birth','synthetic-common-world','synthetic-common-epoch',101,'synthetic-city-a',1300,'synthetic-family','verified-npc-birth','unassigned');
 `);
 const registered=await registrar(new Request('http://127.0.0.1/__npc_qa/record-occurred-birth',{method:'POST',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'register-observed-npc-birth',observationId:'synthetic-birth',expectedVersion:8})}));
 assert.equal(registered.status,201);
 const issued=await registered.json();
 assert.equal(birth.recordPreviouslyRegisteredBirth({eventId:issued.receiptId,worldId:w,epochId:e,expectedVersion:2,verifiedWorldMs:1400}).status,'recorded');
 db.prepare('INSERT INTO registrar_observation VALUES(?,?,?,?,?,?,?,?,?)').run(
  'synthetic-second-birth',w,e,102,'synthetic-city-b',1300,'second-family','verified-npc-birth','unassigned');
 const secondReply=await registrar(new Request('http://127.0.0.1/__npc_qa/record-occurred-birth',{method:'POST',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'register-observed-npc-birth',observationId:'synthetic-second-birth',expectedVersion:9})}));
 assert.equal(secondReply.status,201);
 const second=await secondReply.json();
 assert.equal(birth.recordPreviouslyRegisteredBirth({eventId:second.receiptId,worldId:w,epochId:e,expectedVersion:3,verifiedWorldMs:1400}).status,'recorded');
 const npc=makeIsolatedNpcLifeBoundary({db,scope:ns,closedWindow:birth,authorize:()=>({scope:ns,kind:'isolated-lifecycle-reader',worldId:w,epochId:e})});
 const human=makeIsolatedHumanLifeBoundary({db,mode:hs,authorize:()=>({scope:hs,uid:'synthetic-owner',worldId:w,epochId:e}),
  clock:()=>({worldId:w,epochId:e,running:true,worldMs:1400})});
 const dispatch=[];
 const api=makeIsolatedSharedLifePreview({db,mode:ss,authorize:req=>({scope:ss,
  uid:req.headers.get('x-isolated-test-reader')==='foreign'?'synthetic-other':'synthetic-owner',
  npcReader:req.headers.get('x-isolated-test-reader')==='both',worldId:w,epochId:e}),
  readHuman:({event,intent})=>{dispatch.push('human:'+event);return human(new Request('http://127.0.0.1/__lineage_qa/human-preview?'+new URLSearchParams({terminal:event,intent})))},
  readNpc:({event})=>{dispatch.push('npc:'+event);return npc(new Request('http://127.0.0.1/__npc_qa/life-candidate?'+new URLSearchParams({terminal:event})))}
 });
 const server=createServer(async(req,res)=>{
  try{const r=await api(new Request('http://127.0.0.1'+req.url,{headers:req.headers,method:req.method}));
   res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())}
  catch(err){res.writeHead(500);res.end(String(err))}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const get=async(params,reader='both',method='GET')=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/__lineage_qa/preview?'+new URLSearchParams(params),
   {method,headers:{'x-isolated-test-reader':reader}});return {http:r.status,...await r.json()};
 };

 const a={terminal:'terminal-human',intent:'intent-human'}, b={terminal:'terminal-npc'};
 const changes=()=>db.prepare('SELECT total_changes() AS n').get().n;
 let before=changes();
 const [humanResult,npcResult]=await Promise.all([get(a),get(b)]);
 assert.equal(humanResult.actorKind,'human');
 assert.equal(humanResult.currentCid,'old-human');
 assert.equal(humanResult.nextCid,'own-avatar');
 assert.equal(npcResult.actorKind,'npc');
 assert.equal(npcResult.nextCid,issued.cid);
 assert.equal(npcResult.birthSnapshot.through,102);
 assert.equal((await get(b,'human-only')).code,'role-unverified');
 assert.equal((await get({...b,intent:'intent-human'})).code,'intent-not-for-npc');
 assert.equal(changes(),before);

 // The initial human terminal has the same world/epoch and a fabricated wrong
 // NPC mirror with the same cursor. Its canonical human path must stay intact
 // even as NPC receipt proof stalls. These are isolated fixture-setup edits.
 db.prepare('DELETE FROM registrar_event WHERE id=?').run(issued.receiptId);
 before=changes();
 const [humanWhileWaiting,npcWhileWaiting]=await Promise.all([get(a),get(b)]);
 assert.deepEqual(humanWhileWaiting,humanResult);
 assert.deepEqual(npcWhileWaiting,{http:200,status:'waiting',code:'birth-window-unverified'});
 assert.equal(changes(),before);
 assert.equal(db.prepare('SELECT cid FROM registrar_event WHERE id=?').get(second.receiptId).cid,second.cid);
 db.prepare("UPDATE human_consent_read SET next_cid=? WHERE intent='intent-human'").run(second.cid);
 before=changes();
 const unreserved=await get(a);
 assert.equal(unreserved.status,'waiting');
 assert.equal(unreserved.nextCid,undefined);
 assert.deepEqual(dispatch.sort(),[
 'human:terminal-human','human:terminal-human','human:terminal-human','npc:terminal-npc','npc:terminal-npc'
 ]);
 assert.equal(changes(),before);
});
