import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import world from './worker.mjs';
import test from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {readState} from './storage.mjs';
import {initializeFreshNationalFixture} from './fresh-national-world.mjs';
import {national} from '../../site/city2d-grid.js';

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
