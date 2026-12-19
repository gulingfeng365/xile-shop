import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';
import {createWorld63SwimPracticeHandler,createWorld63SwimPracticeSessions,isolatedSwimPracticePolicy}
 from './world63-swim-practice.mjs';

const origin='http://127.0.0.1:4352';
const html='<!doctype html><html data-isolated-swim-practice>Practice</html>';
const route=['start','right','up','right','right','down','down','right','up'];
function room(ledger){
 const sessions=createWorld63SwimPracticeSessions(isolatedSwimPracticePolicy,{ledger});
 const handle=createWorld63SwimPracticeHandler({sessions,html});
 const get=(url,token)=>handle(new Request(origin+'/practice/'+url,{headers:{cookie:'practice_role='+token}}));
 return {sessions,
  async send(action,token){
   const r=await handle(new Request(origin+'/practice/action',{method:'POST',
    headers:{cookie:'practice_role='+token,origin,'content-type':'application/json'},body:JSON.stringify({action})}));
   assert.equal(r.status,200);return (await r.json()).state;
  },
  async scene(token){const r=await get('scene-condition',token);assert.equal(r.status,200);return (await r.json()).me},
  async state(token){const r=await get('state',token);assert.equal(r.status,200);return r.json()}
 };
}
async function complete(f,token){let s;for(const a of route)s=await f.send(a,token);return s}
function imageReopen(db){const image=db.image();db.close();return openWorld63SwimPracticeSqlite({image})}

test('a simulator-sealed pass survives a fresh SQLite database handle and session, scoped to the original fake life',async()=>{
 let db=openWorld63SwimPracticeSqlite();
 try{
  let f=room(db),token=f.sessions.open('A');
  const before=await f.scene(token);
  assert.equal(before.sceneCondition.swimTrained,false);
  const finished=await complete(f,token);
  assert.equal(finished.receipt.outcome,'passed');assert.equal(finished.receiptCount,1);
  db=imageReopen(db);f=room(db);token=f.sessions.open('A');
  const after=await f.scene(token);assert.equal(after.sceneCondition.swimTrained,true);
  assert.deepEqual((await f.state(token)).receipt,finished.receipt);
  assert.equal(after.cid,before.cid);assert.equal(after.generation,before.generation);
  assert.deepEqual(after.sceneCondition.health,before.sceneCondition.health);
  assert.deepEqual(after.sceneCondition.shield,before.sceneCondition.shield);
  for(const fixture of ['B','A_NEXT']){
   const t=f.sessions.open(fixture);
   assert.equal((await f.scene(t)).sceneCondition.swimTrained,false);
   assert.equal((await f.state(t)).receipt,null);
  }
 }finally{db.close()}
});

test('revoking a persisted life cuts off its old positive receipts even after a cold read; a real new attempt can requalify',async()=>{
 let db=openWorld63SwimPracticeSqlite();
 try{
  let sealed=null;
  const observed={...db,record:r=>{sealed=r;return db.record(r)}};
  let f=room(observed),token=f.sessions.open('A');
  const first=await complete(f,token);assert.equal(first.qualification,'trained');
  assert.ok(f.sessions.revokeQualification('A')>=1000);
  assert.equal((await f.scene(token)).sceneCondition.swimTrained,false);
  assert.deepEqual(db.record(sealed),{saved:false,replay:true});
  assert.equal((await f.scene(token)).sceneCondition.swimTrained,false,'old pass replay did not undo revocation');
  db=imageReopen(db);f=room(db);token=f.sessions.open('A');
  assert.equal((await f.scene(token)).sceneCondition.swimTrained,false);
  assert.deepEqual((await f.state(token)).receipt,first.receipt,'audit receipt was not deleted');
  const again=await complete(f,token);
  assert.equal(again.qualification,'trained');assert.equal(again.receiptCount,2);
  assert.notEqual(again.receipt.id,first.receipt.id);
 }finally{db.close()}
});

test('an unfinished real practice persists history but never certifies the fixture',async()=>{
 let db=openWorld63SwimPracticeSqlite();
 try{
  let f=room(db),token=f.sessions.open('A_NEXT');
  for(const a of ['start','right','leave'])await f.send(a,token);
  db=imageReopen(db);f=room(db);token=f.sessions.open('A_NEXT');
  assert.equal((await f.scene(token)).sceneCondition.swimTrained,false);
  const s=await f.state(token);assert.equal(s.receipt.outcome,'incomplete');assert.equal(s.receiptCount,1);
 }finally{db.close()}
});

test('copied declarations or fabricated receipts cannot enter the dedicated SQLite ledger',async()=>{
 const db=openWorld63SwimPracticeSqlite();
 try{
  let original;
  const f=room({...db,record:r=>{original=r;return db.record(r)}}),token=f.sessions.open('A');
  assert.throws(()=>db.record({outcome:'passed',actor:{cid:'practice-CID-A'}}),/simulator-sealed/);
  await complete(f,token);
  assert.throws(()=>db.record({...original}),/simulator-sealed/);
  assert.equal((await f.state(token)).receiptCount,1);
 }finally{db.close()}
});

test('an unrelated SQLite database image or arbitrary file path is refused before practice writes',()=>{
 const unrelated=new DatabaseSync(':memory:');
 unrelated.exec('CREATE TABLE people(value TEXT)');
 const image=unrelated.serialize();unrelated.close();
 assert.throws(()=>openWorld63SwimPracticeSqlite({image}),/not a practice database/);
 assert.throws(()=>openWorld63SwimPracticeSqlite({path:'world-player-data.sqlite'}),/dedicated practice SQLite/);
});
