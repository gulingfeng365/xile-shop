import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import world from './worker.mjs';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {readState} from './storage.mjs';
import {initializeFreshNationalFixture,initializePausedNationalWorld} from './fresh-national-world.mjs';
import {national} from '../../site/city2d-grid.js';
import {newBlankPlayer} from './player-shape.mjs';

function env(){
 const fixture=sandbox();
 fixture.SOCIETY_FRESH_NATIONAL='isolated';
 fixture.WORLD_CLOCK={fetch:()=>Response.json({worldMs:1802479753842,paused:true,rate:0,revision:1})};
 return fixture;
}

test('fresh fixture follows the real 63-city seed and paused clock, without importing or creating players',async t=>{
 const e=env();t.after(()=>e.db.close());
 const unrelated=await guest(e.db,41);
 assert.deepEqual(await initializeFreshNationalFixture({...e,SOCIETY:'enabled'}),{ok:false,reason:'isolation-required'});
 assert.equal(e.db.prepare('SELECT count(*) n FROM society_world').get().n,0);
 const once=await initializeFreshNationalFixture(e);
 if(!national){assert.deepEqual(once,{ok:false,reason:'national-mode-required'});return}
 assert.equal(once.ok,true,JSON.stringify(once));
 assert.equal(once.worldMs,1802479753842);
 assert.equal(once.simulatedFirms,756);
 assert.equal(once.players,0);
 const state=await readState(e.XILE_DB);
 assert.equal(state.version,1);
 assert.equal(Object.keys(state.state.people).length,0);
 assert.equal(state.state.firms.length,756);
 assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(unrelated.id).deposit,41);
 assert.deepEqual(e.db.prepare('SELECT command, delta, actor FROM society_receipts').all().map(x=>({...x})),
     [{command:'fixture-bootstrap',delta:0,actor:''}]);
 assert.deepEqual(await initializeFreshNationalFixture(e),{ok:false,reason:'world-not-empty'});
 assert.equal((await readState(e.XILE_DB)).version,1);
});

test('a failed batch never leaves an initial marker or partial world',async t=>{
 const e=env();t.after(()=>e.db.close());
 if(!national)return;
 const exec=e.XILE_DB.batch;
 e.XILE_DB.batch=stmts=>exec([...stmts,e.XILE_DB.prepare('INSERT INTO society_world VALUES(2,0,NULL)').bind()]);
 assert.deepEqual(await initializeFreshNationalFixture(e),{ok:false,reason:'world-not-initialized'});
 for(const table of ['society_world','society_entities','society_receipts'])
  assert.equal(e.db.prepare('SELECT count(*) n FROM '+table).get().n,0);
 e.XILE_DB.batch=exec;
 e.WORLD_CLOCK={fetch:()=>Response.json({worldMs:1802479753842,paused:false,rate:50,revision:1})};
 assert.deepEqual(await initializeFreshNationalFixture(e),{ok:false,reason:'pause-required-for-initial-fixture'});
});

test('one new-player purchase survives a real SQLite reopen and cannot charge twice',async t=>{
 if(!national)return;
 const dir=mkdtempSync(join(tmpdir(),'xile-fresh-save-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'isolated.sqlite'), now=1802479753842;
 const open=()=>{
  const env=sandbox(path);
  env.SOCIETY_FRESH_NATIONAL='isolated';
  env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now,paused:true,rate:0,revision:1})};
  return env
 };
 let first=open();t.after(()=>{try{first.db.close()}catch{}});
 assert.equal((await initializeFreshNationalFixture(first)).ok,true);
 const {id,token}=await guest(first.db);
 assert.equal(Object.hasOwn((await readState(first.XILE_DB)).state.people,id),false);
 const prep=e=>{
  e.SOCIETY='enabled';
  e.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now+2000,paused:false,rate:50,revision:1})};
  return e
 };
 const pathName='https://fresh-national.invalid/api/world/society';
 const payload={type:'shop',firm:6,price:18,request:'first-new-player-order'};
 const post=e=>world.fetch(new Request(pathName,{method:'POST',
  headers:{cookie:'__Host-xile_session='+token,origin:new URL(pathName).origin,'content-type':'application/json'},
  body:JSON.stringify(payload)}),e);
 let response=await post(prep(first));
 assert.equal(response.status,200);
 let data=await response.json();
 assert.equal(data.account.deposit,1982);
 assert.equal(data.me.bag['6'],1);
 assert.equal(data.replay,false);
 first.db.close();
 const second=prep(open());t.after(()=>second.db.close());
 response=await world.fetch(new Request(pathName,{headers:{cookie:'__Host-xile_session='+token}}),second);
 assert.equal(response.status,200);
 data=await response.json();
 assert.equal(data.account.deposit,1982);
 assert.equal(data.me.bag['6'],1);
 response=await post(second);
 data=await response.json();
 assert.equal(response.status,200);
 assert.equal(data.replay,true);
 assert.equal(data.account.deposit,1982);
 assert.equal(data.me.bag['6'],1);
 assert.equal(second.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta!=0').get(id).n,1);
});

function enroll(db,id,{revision=0,body=JSON.stringify(newBlankPlayer())}={}){
 db.prepare("INSERT INTO society_entities(kind,entity_id,revision,body) VALUES('people',?,?,?)").run(id,revision,body)
}

test('canonical signup profiles are preserved byte-for-byte by empty-world initialization',async t=>{
 const e=env();t.after(()=>e.db.close());
 if(!national)return;
 const enrolled=await guest(e.db,0),unrelated=await guest(e.db,321);
 e.db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(enrolled.id);
 enroll(e.db,enrolled.id);
 const baseline=e.db.prepare('SELECT * FROM society_entities WHERE entity_id=?').get(enrolled.id);
 assert.equal((await readState(e.XILE_DB)).version,0);
 const outcome=await initializeFreshNationalFixture(e);
 assert.equal(outcome.ok,true,JSON.stringify(outcome));
 assert.equal(outcome.players,1);
 const {state,version}=await readState(e.XILE_DB);
 assert.equal(version,1);
 assert.deepEqual(Object.keys(state.people),[enrolled.id]);
 assert.deepEqual(state.people[enrolled.id],newBlankPlayer());
 assert.deepEqual(e.db.prepare('SELECT * FROM society_entities WHERE entity_id=?').get(enrolled.id),baseline);
 assert.equal(e.db.prepare('SELECT count(*) n FROM bank_accounts WHERE user_id=?').get(enrolled.id).n,0);
 assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(unrelated.id).deposit,321);
 assert.equal(e.db.prepare('SELECT count(*) n FROM society_presence').get().n,0)
});

test('unlinked, progressed or noncanonical entities are not admitted into a fresh fixture',async()=>{
 if(!national)return;
 for(const invalid of ['orphan','nonzero','nonempty','different-kind']){
  const e=env();
  try{
   const {id}=await guest(e.db,59);
   if(invalid==='orphan')enroll(e.db,'no-account');
   if(invalid==='nonzero')enroll(e.db,id,{revision:1});
   if(invalid==='nonempty')enroll(e.db,id,{body:JSON.stringify({...newBlankPlayer(),bag:{6:1}})});
   if(invalid==='different-kind')e.db.prepare("INSERT INTO society_entities VALUES('npcs',?,0,'{}')").run(id);
   const before=e.db.prepare('SELECT * FROM society_entities').all();
   assert.deepEqual(await initializeFreshNationalFixture(e),{ok:false,reason:'world-not-empty'},invalid);
   assert.deepEqual(e.db.prepare('SELECT * FROM society_entities').all(),before,invalid);
   assert.equal(e.db.prepare('SELECT count(*) n FROM society_receipts').get().n,0,invalid);
   assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,59,invalid)
  }finally{e.db.close()}
 }
});

test('bootstrap rechecks concurrent entities atomically and never rolls back a prior signup',async()=>{
 if(!national)return;
 for(const concurrent of ['valid','invalid','batch-failure']){
  const e=env();
  try{
   const {id}=await guest(e.db,19);
   const batch=e.XILE_DB.batch;
   e.XILE_DB.batch=commands=>{
    enroll(e.db,id,concurrent==='invalid'?{revision:5}:{});
    if(concurrent==='batch-failure')return batch([...commands,e.XILE_DB.prepare('INSERT INTO society_world VALUES(2,0,NULL)').bind()]);
    return batch(commands)
   };
   const result=await initializeFreshNationalFixture(e);
   assert.equal(result.ok,concurrent==='valid',JSON.stringify(result));
   const retained=e.db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").get(id);
   assert.equal(retained.revision,concurrent==='invalid'?5:0);
   assert.equal(retained.body,JSON.stringify(newBlankPlayer()));
   assert.equal(e.db.prepare('SELECT count(*) n FROM society_world').get().n,concurrent==='valid'?1:0);
   assert.equal(e.db.prepare('SELECT count(*) n FROM society_receipts').get().n,concurrent==='valid'?1:0);
   assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,19)
  }finally{e.db.close()}
 }
});

test('formal operator seed pins the paused authority and never creates a player or account',async t=>{
 const e=env();t.after(()=>e.db.close());
 const expected={worldMs:1802479753842,revision:1};
 assert.deepEqual(await initializePausedNationalWorld(e,expected),{ok:false,reason:'operator-config-required'});
 if(!national)return;
 const newPlayer=await guest(e.db,0);
 e.db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(newPlayer.id);
 enroll(e.db,newPlayer.id);
 const formal={...e,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 for(const clock of [{...expected,revision:2},{...expected,worldMs:expected.worldMs+1}])
  assert.deepEqual(await initializePausedNationalWorld(formal,clock),{ok:false,reason:'paused-authoritative-clock-required'});
 assert.equal((await readState(e.XILE_DB)).version,0);
 assert.equal((await initializePausedNationalWorld(formal,expected)).ok,true);
 assert.equal((await readState(e.XILE_DB)).state.now,expected.worldMs);
 assert.deepEqual((await readState(e.XILE_DB)).state.people[newPlayer.id],newBlankPlayer());
 assert.equal(e.db.prepare('SELECT count(*) n FROM bank_accounts').get().n,0);
 assert.equal(e.db.prepare('SELECT command FROM society_receipts').get().command,'initial-national-world');
 assert.deepEqual(await initializePausedNationalWorld(formal,expected),{ok:false,reason:'world-not-empty'});
});
