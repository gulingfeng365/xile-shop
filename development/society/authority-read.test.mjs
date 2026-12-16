import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readAuthority,checkAuthority} from './authority-read.mjs';

async function setup(initialize=true) {
 const env=sandbox();
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:100,rate:50,revision:7});
 const {id}=await guest(env.db);
 if(initialize) await processWorld(env);
 return {env,id};
}

test('reads authoritative UID/law/bank in one SELECT, without ticking or posting',async()=>{
 const {env,id}=await setup();
 const read=env.XILE_DB.prepare;
 let calls=0;
 env.XILE_DB.prepare=(sql)=>{
  calls++;
  assert.match(sql,/^SELECT /);
  return read(sql);
 };
 env.XILE_DB.batch=()=>assert.fail('write is forbidden');
 const v=await readAuthority(env,id);
 assert.equal(calls,1);
 assert.equal(v.uid,id);
 assert.deepEqual(v.clock,{worldMs:100,paused:false,rate:50,revision:7});
 assert.deepEqual(v.world,{version:1,processedMs:100,lawRevision:0});
 assert.deepEqual(v.account,{deposit:2000,frozen:false});
 assert.deepEqual(checkAuthority(v),{ok:true,expectedVersion:1,worldMs:100});
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
 env.db.close();
});
test('distinguishes missing identity and missing world without fabricating either',async()=>{
 const {env,id}=await setup(false);
 assert.equal((await readAuthority(env,'')).code,'identity-required');
 assert.equal((await readAuthority(env,'not-an-account')).code,'identity-missing');
 assert.equal((await readAuthority(env,id)).code,'world-not-initialized');
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_world').get().n,0);
 env.db.close();
});
test('pause, absent human, frozen bank and missing bank cannot look ready',async()=>{
 const {env,id}=await setup();
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:100,rate:0,paused:true});
 assert.equal(checkAuthority(await readAuthority(env,id)).code,'world-paused');
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:100,rate:50});
 const v=await readAuthority(env,id);
 assert.equal(checkAuthority(v,{waitsForPlayer:true}).code,'waiting-for-player');
 assert.equal(checkAuthority(v,{waitsForPlayer:true,playerPresent:true}).ok,true);
 env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(id);
 assert.equal(checkAuthority(await readAuthority(env,id),{usesBank:true}).code,'bank-account-frozen');
 env.db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(id);
 assert.equal(checkAuthority(await readAuthority(env,id),{usesBank:true}).code,'bank-account-required');
 env.db.close();
});
test('clock and DB outage fail closed without leaking backend detail',async()=>{
 const {env,id}=await setup();
 env.WORLD_CLOCK.fetch=()=>{throw Error('sensitive remote detail')};
 const err=await readAuthority(env,id);
 assert.deepEqual(err,{ok:false,code:'clock-unavailable',retryable:true});
 assert.equal(checkAuthority(err),err);
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:99,rate:50});
 assert.equal((await readAuthority(env,id)).code,'clock-behind-state');
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:100,rate:50});
 env.XILE_DB.prepare=()=>{throw Error('sensitive database detail')};
 assert.deepEqual(await readAuthority(env,id),{ok:false,code:'state-unavailable',retryable:true});
 env.db.close();
});
