import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createLakePatrol} from './world63-lake-patrol.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
test('trusted bus motion schema, world epoch, actual authorization and one-life lake return',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));
 const [player,other]=await Promise.all([guest(db),guest(db)]);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 Object.assign(state.people[player.id],{cid:'a',generation:1,health:6,vitals:{natural:4}});
 state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const req=p=>new Request('https://fixture.invalid/open-world',{headers:{Cookie:p?'__Host-xile_session='+p.token:''}});
 const x=(coreI+1)*width+420,y=streetTop(coreJ+1)+343;
 const digest='a'.repeat(64);
 const trial={uid:player.id,cid:'a',generation:1};
 const world=expand(region(simulate(12)),12,()=>{});
 const advance=createLakePatrol({db:env.XILE_DB,world,digest,trial,sessionActor,clearPath:()=>true});
 db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(player.id,'a',1,epoch.request_id+':'+epoch.world_ms,digest,3,0,'server-origin',start,0,x,y);
 Object.assign(clock,{paused:false,rate:50,revision:3,protocol:'world63-dual-phase-v1',motionMs:0});
 for(let sequence=1;sequence<=60;sequence++){
  clock.motionMs+=250;clock.worldMs+=12500;
  db.prepare("UPDATE society_world SET body=json_set(body,'$.now',?)").run(clock.worldMs);
  const input={sequence,direction:'hold'};
  if(sequence===1){
   assert.equal((await advance(req(null),env,input)).ok,false);
   assert.equal((await advance(req(other),env,input)).ok,false);
  }
  const r=await advance(req(player),env,input);
  assert.equal(r.ok,true,r.code);
  if(r.assist==='ashore'){assert.equal(r.condition.health.value,36);return}
 }
 assert.fail('did not land');
});
