import assert from 'node:assert/strict';
import test from 'node:test';
import {sandbox,guest} from './preview.mjs';
import {hash,processWorld} from './worker.mjs';
import {actorVitals} from './vitals.mjs';
import {coreX,coreY} from '../../site/city2d-grid.js';

test('isolated world rejects a remote scuffle, changes nearby residents once, and rejects writes while paused',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(), {id,token}=await guest(env.db);const now=1802479753842;
 let paused=false;
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now,rate:paused?0:50,paused})};
 try{
  await processWorld(env,id);
  const action={type:'compete',kind:'scuffle',npc:32,request:'fictional-vit-scuffle-01'};
  await assert.rejects(processWorld(env,id,action),/请在街坊附近等待位置同步/);
  env.db.prepare("INSERT INTO society_presence VALUES(?,?,'street',?,?,0,?)").run(id,'vitals-test',coreX+100,coreY+185,Date.now());
  const r=await processWorld(env,id,action);
  assert.equal(r.me.contests[0].npc,32);assert.match(r.me.contests[0].summary,/护盾/);
  assert.equal(r.life.vitals.health,100);assert.ok(r.life.vitals.shield<r.life.vitals.shieldMax);
  const damage=()=>JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='npcs' AND entity_id='32'").get().body);
  const n=damage();assert.ok(actorVitals(n).shield<actorVitals(n).shieldMax);
  assert.match(n.memory,/(要求停手|斥责并与对方拉开距离|先退开休息)/);
  const replay=await processWorld(env,id,action);assert.deepEqual(replay.life.vitals,r.life.vitals);
  assert.deepEqual(damage(),n);
  paused=true;await assert.rejects(processWorld(env,id,{...action,request:'fictional-vit-scuffle-02'}),/世界时钟已暂停/);
  assert.equal(env.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(id).n,1);
 } finally{env.db.close()}
});
