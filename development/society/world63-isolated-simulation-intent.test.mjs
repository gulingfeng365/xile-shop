import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {buildIsolatedBootstrap,fixtureDB} from '../../tools/build-world63-isolated-bootstrap.mjs';
import {shore,scheduledShoreStart,shoreSchedule} from './world63-isolated-shore-scene.mjs';
import {isolatedSimulationIntent,blocksOtherSimulationMotion,otherMotionIntentFence} from './world63-isolated-simulation-intent.mjs';
import {hash} from './worker.mjs';
import {independentOwnerDispatch} from './world63-independent-dispatch.mjs';
import {continuousIsolatedWalkDispatch,continuousWalkPath} from './world63-isolated-continuous-walk.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('actual isolated SQLite command revisions, exact foot, expiry, logout and writer fence; no life or money writes',async t=>{
 const db=new DatabaseSync(':memory:'),reg=new DatabaseSync(':memory:');t.after(()=>{db.close();reg.close()});
 const worldMs=1802480205842,seed=await buildIsolatedBootstrap({...shore,worldMs,revision:3,createdAt:'2026-12-23T00:00:00Z'});
 db.exec(seed.simulation);reg.exec(seed.registry);
 for(const name of ['world63-isolated-independent-clock','world63-isolated-shore-scene','world63-isolated-simulation-intent'])
  db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'));
 const minute=new Date(Math.floor(Date.now()/60000)*60000).toISOString(),sim=fixtureDB(db);
 const env={WORLD63_EXCLUSIVE_ROLLOUT:'single-pilot-isolated-v1',WORLD63_PRIVATE_SIM_DB:sim,
  WORLD63_ISOLATED_SCENE_DB:fixtureDB(reg),WORLD63_ISOLATED_SCENE_DOMAIN:shore.domain,
  WORLD63_ISOLATED_CLOCK_ROLLOUT:'independent-d1-wall-v1',WORLD63_ISOLATED_LAKE_ROLLOUT:'independent-d1-lake-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({protocol:'world63-dual-phase-v1',worldMs:worldMs+6000,motionMs:100,serverMs:Date.now(),paused:false,rate:1.5,revision:3})},
  WORLD63_ISOLATED_CLOCK_BOOTSTRAP:'owner-approved-once-v1',WORLD63_ISOLATED_SHORE_SCENE:'lake-20261225-v1',
  WORLD63_ISOLATED_SHORE_ONCE:'owner-approved-shore-v1',WORLD63_ISOLATED_SHORE_START_UTC:minute};
 const setup=await scheduledShoreStart({scheduledTime:Date.parse(minute),cron:shoreSchedule(minute)},env);
 assert.ok(setup.ok,JSON.stringify(setup));
 assert.equal(isolatedSimulationIntent(sim,env),null);
 assert.equal(await blocksOtherSimulationMotion(env),false);
 env.WORLD63_ISOLATED_INTENT_ROLLOUT='private-command-v1';
 assert.equal(isolatedSimulationIntent(sim,{...env,XILE_DB:sim}),null);
 const box=isolatedSimulationIntent(sim,env);assert.ok(box);
 const token=await hash(crypto.randomUUID()),foot=db.prepare('SELECT * FROM world63_bus_motion').get();
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(token,shore.uid,'2099-01-01','');
 const issued=Date.now()-10,codeHash=await hash(crypto.randomUUID());
 db.prepare('INSERT INTO isolated_login_grants(code_hash,domain,uid,cid,generation,issued_ms,expires_ms,consumed_ms,session_hash,session_expires_ms) VALUES(?,?,?,?,?,?,?,?,?,?)')
  .run(codeHash,shore.domain,shore.uid,shore.cid,1,issued,issued+120000,issued+1,token,issued+1800000);
 const scope={domain:shore.domain,uid:shore.uid,cid:shore.cid,generation:1,epoch:foot.world_epoch,revision:foot.revision,session:token,run:crypto.randomUUID()};
 const start={action:'steer',direction:'north',footSeq:foot.seq};
 const body=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body;
 const money=()=>db.prepare('SELECT balance FROM users').get().balance;
 const original={body:body(),foot:db.prepare('SELECT * FROM world63_bus_motion').get(),money:money()};
 const applies=(f)=>!!f&&db.prepare('SELECT 1 AS allowed WHERE 1'+f.sql).get(...f.args)?.allowed===1;
 assert.equal(await box.open({...scope,session:'a'.repeat(64)},start),null);
 assert.equal(await box.open(scope,{...start,footSeq:foot.seq+1}),null);
 assert.equal(await blocksOtherSimulationMotion(env),false);
 const opened=await box.open(scope,start,10000);assert.equal(opened.command_revision,1);
 assert.equal(await blocksOtherSimulationMotion(env),true);
 assert.equal(applies(otherMotionIntentFence(env)),false);
 // Cold restart/new dispatcher sees the durable control owner, not only
 // in-memory lakeRun. Neither a street hop nor a new continuous walk is
 // admitted, while reads and actual lake controls remain on their paths.
 let delegated=0,alarms=0;
 const fake={outer:env,ctx:{},async fetch(){delegated++;return Response.json({ok:true})},async alarm(){alarms++}};
 const dispatch=independentOwnerDispatch(fake),continuous=continuousIsolatedWalkDispatch(fake);
 const request=(path,method='POST')=>new Request('https://isolated-motion.internal'+path,{method});
 assert.equal((await dispatch.fetch(request('/api/world/world63/society/private-motion-pilot'))).status,409);
 assert.equal((await continuous.fetch(request(continuousWalkPath))).status,409);
 assert.equal(delegated,0);await dispatch.alarm();await continuous.alarm();assert.equal(alarms,0);
 assert.equal((await dispatch.fetch(request('/api/world/world63/society/private-motion-pilot','GET'))).status,200);
 assert.equal((await dispatch.fetch(request(lakePath))).status,200);
 assert.equal(delegated,2);
 assert.equal(await box.open({...scope,run:crypto.randomUUID()},start),null);
 const writer=crypto.randomUUID(),writer2=crypto.randomUUID();
 assert.equal(await box.claimWriter(scope,writer,30000,foot.seq+1),null);
 assert.ok(await box.claimWriter(scope,writer,30000,foot.seq));
 assert.equal(await box.claimWriter(scope,writer2),null);assert.equal(await box.recover(scope),null);
 assert.equal((await box.read(scope,writer)).direction,'north');assert.ok(applies(box.fence(scope,1,'steer',writer)));
 await wait(1050);
 assert.equal((await box.read(scope)).action,'hold');assert.equal((await box.read(scope)).direction,'none');
 assert.equal(applies(box.fence(scope,1,'steer',writer)),false);assert.ok(applies(box.fence(scope,1,'hold',writer)));
 const help=await box.update(scope,{action:'help',direction:'none',footSeq:foot.seq},1);
 assert.equal(help.command_revision,2);assert.equal(await box.update(scope,{action:'hold',direction:'none',footSeq:foot.seq},1),null);
 assert.equal(applies(box.fence(scope,1,'hold',writer)),false);assert.ok(applies(box.fence(scope,2,'help',writer)));
 assert.equal((await box.read(scope)).action,'help');
 assert.ok(await box.renewWriter(scope,writer));
 assert.ok(await box.releaseWriter(scope,writer));assert.equal(applies(box.fence(scope,2,'help',writer)),false);
 assert.equal(await blocksOtherSimulationMotion(env),true);
 assert.equal((await box.recover(scope)).run_id,scope.run);
 assert.ok(await box.claimWriter(scope,writer2,30000,foot.seq));assert.equal(applies(box.fence(scope,2,'help',writer)),false);
 assert.ok(applies(box.fence(scope,2,'help',writer2)));
 assert.equal(await box.stopAtCurrent(scope,foot.seq+1,2),null);
 const stop=await box.stopAtCurrent(scope,foot.seq,2);assert.equal(stop.foot_seq,foot.seq);
 assert.equal(stop.command_revision,3);assert.equal(applies(box.fence(scope,2,'help',writer2)),false);
 assert.equal(await blocksOtherSimulationMotion(env),false);assert.ok(applies(otherMotionIntentFence(env)));await dispatch.alarm();await continuous.alarm();assert.equal(alarms,2);
 const other={...scope,run:crypto.randomUUID()};assert.equal((await box.open(other,start,1000)).command_revision,1);
 assert.equal(applies(box.fence(scope,3,'help',writer)),false);await wait(1050);assert.equal(await box.read(other),null);assert.equal(await blocksOtherSimulationMotion(env),false);
 const third={...scope,run:crypto.randomUUID()};assert.equal((await box.open(third,start,10000)).command_revision,1);
 const writer3=crypto.randomUUID();assert.ok(await box.claimWriter(third,writer3));
 db.prepare('DELETE FROM sessions WHERE token_hash=?').run(token);
 assert.equal(applies(box.fence(third,1,'steer',writer3)),false);assert.equal(await box.read(third),null);assert.equal(await blocksOtherSimulationMotion(env),false);assert.ok(applies(otherMotionIntentFence(env)));
 assert.deepEqual({body:body(),foot:db.prepare('SELECT * FROM world63_bus_motion').get(),money:money()},original);
 t.diagnostic('no foot, health, money or world mutation; steering expires to hold, new help supersedes old writer, logout cancels');
});
