import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {makeIsolatedNpcRegistrar} from './world63-npc-birth-native-registrar-isolated.mjs';
import {openIsolatedBirthStorage} from './world63-npc-birth-storage-isolated.mjs';
import {makeIsolatedNpcLifeBoundary} from './world63-npc-life-boundary-isolated.mjs';

test('same-clock cross-city births follow the original global sequence; missing or wrong-epoch first receipt holds',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const worldId='fictional-world',epochId='fictional-current-epoch',scope='isolated-npc-registration-native-v1';
 const readScope='isolated-npc-life-candidate-read-v1',observationWorldMs=2200;
 const closedWindow=openIsolatedBirthStorage(db,'isolated-npc-native-birth-storage-v1');
 const register=makeIsolatedNpcRegistrar({db,scope,authority:()=>({
  worldId,epochId,scope,kind:'isolated-population-registrar',observationWorldMs
 })});
 db.exec(`
  CREATE TABLE isolated_npc_terminal(event PRIMARY KEY,cid,owner,generation,world_ms,cursor,world,epoch,kind,outcome,genuine_receipt,committed,type);
  INSERT INTO isolated_npc_terminal VALUES('fixture-terminal','retired-fictional-npc','fixture-controller',3,2000,100,
   'fictional-world','fictional-current-epoch','npc','confirmed-death','fixture-terminal-proof',1,'life.ended');
  INSERT INTO birth_world VALUES('fictional-world','fictional-current-epoch',2,100,2000);
  INSERT INTO birth_close VALUES('fictional-world','fictional-current-epoch',2,100,'fixture-prior-window');
  INSERT INTO registrar_head VALUES('fictional-world','fictional-current-epoch',8,100,2000);
  INSERT INTO registrar_observation VALUES
   ('a-second-receipt','fictional-world','fictional-current-epoch',102,'a-city',2010,'a-family','verified-npc-birth','unassigned'),
   ('z-first-receipt','fictional-world','fictional-current-epoch',101,'z-city',2010,'z-family','verified-npc-birth','unassigned');
 `);
 const preview=makeIsolatedNpcLifeBoundary({db,scope:readScope,closedWindow,authorize:()=>({
  worldId,epochId,scope:readScope,kind:'isolated-lifecycle-reader'
 })});
 const server=createServer(async (req,res)=>{
  try{
   let body='';for await(const chunk of req)body+=chunk;
   const url='http://127.0.0.1'+req.url;
   const request=new Request(url,{method:req.method,headers:req.headers,
      ...(req.method==='POST'?{body}:{})});
   const out=await (new URL(url).pathname==='/__npc_qa/record-occurred-birth'?register(request):preview(request));
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text());
  }catch(e){res.writeHead(500);res.end(String(e.message))}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const host='http://127.0.0.1:'+server.address().port;
 const issue=async(observationId,expectedVersion)=>{
  const r=await fetch(host+'/__npc_qa/record-occurred-birth',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op:'register-observed-npc-birth',observationId,expectedVersion})});
  return {httpStatus:r.status,...await r.json()};
 };
 const read=async()=>{const r=await fetch(host+'/__npc_qa/life-candidate?terminal=fixture-terminal');
  assert.equal(r.status,200);return r.json()};
 const close=(eventId,expectedVersion)=>closedWindow.recordPreviouslyRegisteredBirth({
  eventId,worldId,epochId,expectedVersion,verifiedWorldMs:observationWorldMs
 });
 assert.equal((await issue('a-second-receipt',8)).code,'registrar-cursor-gap','second was inserted and submitted first');
 const first=await issue('z-first-receipt',8),second=await issue('a-second-receipt',9);
 assert.deepEqual([first.httpStatus,first.sequence,second.httpStatus,second.sequence],[201,101,201,102]);
 assert.notEqual(first.cid,second.cid);
 assert.equal(close(second.receiptId,2).code,'birth-cursor-gap','world commit checks original source sequence as well');
 assert.deepEqual([close(first.receiptId,2).status,close(second.receiptId,3).status],['recorded','recorded']);
 assert.deepEqual(db.prepare('SELECT sequence,world_ms,city,source_event FROM birth_event ORDER BY sequence').all()
   .map(x=>[x.sequence,x.world_ms,x.city,x.source_event]),[[101,2010,'z-city','z-first-receipt'],[102,2010,'a-city','a-second-receipt']]);
 const sameTie=(await read());assert.equal(sameTie.nextCid,first.cid);assert.equal(sameTie.birthSnapshot.through,102);
 // Synthetic corruption only: remove authority of row 101 while row 102 is still fully backed.
 const put=db.prepare('UPDATE registrar_event SET epoch=? WHERE id=?');
 put.run('fictional-other-epoch',first.receiptId);
 for(const corruption of ['wrong epoch','missing registrar receipt']){
  const before=db.prepare('SELECT total_changes() AS n').get().n;
  assert.equal(db.prepare('SELECT epoch FROM registrar_event WHERE id=?').get(second.receiptId).epoch,epochId);
  const rejected=await read();
  assert.deepEqual(rejected,{status:'waiting',code:'birth-window-unverified'},corruption);
  assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before,'reader does not alter either birth');
  if(corruption==='wrong epoch'){
   put.run(epochId,first.receiptId);
   assert.equal((await read()).nextCid,first.cid,'original exact receipt still resolves the same first birth');
   db.prepare('DELETE FROM registrar_event WHERE id=?').run(first.receiptId);
  }
 }
});
