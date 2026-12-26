import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {WALKING_PRESENCE_MS,walkingPresenceSince} from '../development/society/presence.mjs';
import {coreX,coreY} from '../site/city2d-grid.js';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('walking presence window stays mobile-friendly and still requires an on-foot sample',()=>{
 assert.equal(WALKING_PRESENCE_MS,18000);
 assert.ok(walkingPresenceSince(20_000)<20_000-5000);
 assert.match(read('development/society/worker.mjs'),/vehicle=0 AND seen>\?',user,walkingPresenceSince\(\)/);
 assert.match(read('site/city2d.js'),/请在步行位置同步后再操作/);
 assert.match(read('site/city2d.js'),/online\.walkingFresh/);
 assert.match(read('site/city2d.js'),/if\(!on\)void online\?\.refresh/);
 assert.match(read('site/city2d-online.js'),/visibilitychange/);
 assert.match(read('site/city2d-online.js'),/walkingFresh/);
 assert.match(read('site/city2d-online.js'),/lastWalkingSync=0/);
 assert.match(read('site/city2d.js'),/society\?\.live\(\)/);
 assert.match(read('site/city2d.js'),/drivenStreetModel/);
});

test('armory walking actions accept a recent on-foot sample older than 5s and still reject vehicles or expired presence',async()=>{
 const env=sandbox(),{id}=await guest(env.db);
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs:3_700_000,paused:false,rate:50})};
 await processWorld(env,id);
 const place=(vehicle,seen)=>env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)')
  .run(id,'walk-presence', 'street', coreX+160, coreY+200, vehicle, seen);

 place(0, Date.now()-8000);
 const recent=await processWorld(env,id,{type:'armory',op:'strike',dx:12,dy:0,request:crypto.randomUUID()});
 assert.notEqual(recent?.error,'请在步行位置同步后再操作');
 assert.ok(recent?.me);

 place(0, Date.now()-WALKING_PRESENCE_MS-500);
 await assert.rejects(
  ()=>processWorld(env,id,{type:'armory',op:'strike',dx:12,dy:0,request:crypto.randomUUID()}),
  /请在步行位置同步后再操作/
 );

 place(1, Date.now());
 await assert.rejects(
  ()=>processWorld(env,id,{type:'armory',op:'strike',dx:12,dy:0,request:crypto.randomUUID()}),
  /请在步行位置同步后再操作/
 );
});
