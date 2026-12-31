import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createPrivateLakeService} from './world63-lake-service.mjs';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {hash} from './worker.mjs';
import {sessionActor} from './world63-shared-confirmed-bus-seat.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
async function setup(t,offset=125){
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
 const x=(coreI+1)*width+420,y=streetTop(coreJ+1)+343;
 const world=expand(region(simulate(12)),12,()=>{});
 const digest=await hash(JSON.stringify(['apricot-city-v2/verified-frame/1',world.busGroundRevision?.()??0,apricotLines,apricotTiming]));
 const trial={uid:player.id,cid:'a',generation:1};
 db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(player.id,'a',1,epoch.request_id+':'+epoch.world_ms,digest,3,0,'server-origin',start,0,x,y+offset);
 Object.assign(clock,{paused:false,rate:50,revision:3,protocol:'world63-dual-phase-v1',motionMs:0});
 const waits=[],pending=[];
 const ctx={waitUntil(promise){pending.push(promise)}};
 const surface={bodies:[],complete:true};
 const service=await createPrivateLakeService({world,db:env.XILE_DB,trial,sessionActor,
  sleep:ms=>new Promise(r=>waits.push(()=>{clock.motionMs+=ms;clock.worldMs+=ms*clock.rate;r()})),
  readSurface:async f=>{if(surface.revoke)db.prepare('DELETE FROM sessions WHERE user_id=?').run(player.id);return {epoch:epoch.request_id+':'+epoch.world_ms,revision:3,worldVersion:f.expectedVersion,
   motionMs:f.clock.motionMs,version:1,...surface}}});
 const pose=()=>db.prepare('SELECT * FROM world63_bus_motion').get();
 const current=async()=> (await readState(env.XILE_DB)).state.people[player.id];
 async function call(m,p=player,origin='https://fixture.invalid'){
  return service(new Request('https://fixture.invalid/api/world/world63/lake',{method:m?'POST':'GET',
   headers:{'content-type':'application/json',origin,cookie:p?'__Host-xile_session='+p.token:''},
   body:m?JSON.stringify(m):undefined}),env,ctx);
 }
 const get=async()=> (await call()).json();
 const send=(direction,p=player)=>call(direction==='help'||direction==='disconnect'?{op:direction,sequence:pose().seq}:
  {op:'steer',direction,sequence:pose().seq},p);
 const tick=async()=>{
  assert.ok(waits.length,'expected scheduled frame');
  waits.shift()();
  await Promise.race([pending.at(-1),new Promise(resolve=>{
   const check=()=>waits.length||!active?resolve():setImmediate(check);
   let active=true;
   pending.at(-1).finally(()=>{active=false});
   check();
  })]);
 };
 return {get,send,pose,current,tick,call,waits,clock,player,other,pending,db,surface};
}

test('server drives from dry park into shallows and deep water, then accepts a voluntary call and returns uninjured',async t=>{
 const f=await setup(t);
 assert.equal((await f.get()).zone,'dry');
 assert.equal((await f.send('help')).status,409);
 assert.equal((await f.send('north')).status,202);
 const zones=[];
 for(let n=0;n<36;n++){
  if(n%5===4)assert.equal((await f.send('north')).status,202);
  await f.tick();
  const status=await f.get();
  assert.equal(status.running,true,JSON.stringify(status));
  zones.push(status.zone);
  if(status.zone==='deep')break;
 }
 assert.ok(zones.includes('shore'));
 assert.equal(zones.at(-1),'deep');
 assert.equal((await f.send('help')).status,202);
 while(f.waits.length)await f.tick();
 const done=await f.get();
 assert.equal(done.reason,'ashore');
 assert.equal(done.zone,'dry');
 assert.equal((await f.current()).health,6);
});

test('clock alone drives nonlethal emergency, disconnect freezes the same point, resumed aid cannot replay damage',async t=>{
 const f=await setup(t,0);
 assert.equal((await f.send('hold')).status,202);
 for(let i=0;i<40;i++)await f.tick();
 assert.equal((await f.current()).health,1);
 assert.equal((await f.send('disconnect')).status,200);
 const here=f.pose();
 await f.tick();
 f.clock.worldMs+=60000;f.clock.motionMs+=1200;
 assert.deepEqual(f.pose(),here);
 assert.equal((await f.send('hold')).status,202);
 await f.tick();
 assert.equal(f.pose().y,here.y);
 assert.equal((await f.current()).health,1);
 while(f.waits.length)await f.tick();
 const end=await f.get();
 assert.equal(end.reason,'ashore');
 assert.equal(end.condition.health.value,36);
 assert.equal(end.condition.waterRescue,undefined);
});

test('foreign requests, stale intent, client position and incomplete traffic surface cannot move a trial life',async t=>{
 const f=await setup(t,0);
 assert.equal((await f.call(null,null)).status,401);
 assert.equal((await f.send('north',f.other)).status,403);
 assert.equal((await f.call({op:'help',sequence:0},f.player,'https://else.invalid')).status,403);
 assert.equal((await f.call({op:'help',sequence:0,x:100})).status,400);
 assert.equal((await f.call({op:'help',sequence:1})).status,409);
 f.surface.complete=false;
 assert.equal((await f.send('north')).status,202);
 await f.tick();
 assert.equal(f.pose().seq,0);
 assert.equal((await f.get()).reason,'occupied');
});

test('revoking the actual session during obstacle confirmation aborts the movement receipt',async t=>{
 const f=await setup(t,0);
 f.surface.revoke=true;
 assert.equal((await f.send('help')).status,202);
 await f.tick();
 assert.equal(f.pose().seq,0);
 assert.equal((await f.current()).sceneHazard,undefined);
 assert.equal(f.db.prepare("SELECT count(*) AS n FROM society_receipts WHERE request_id LIKE 'lake:%'").get().n,0);
});

test('a real body envelope blocks the returning swimmer, and a paused world cannot progress',async t=>{
 const f=await setup(t,0);
 const {x,y}=f.pose();
 f.surface.bodies=[{x,y:y+12,c:1,s:0,halfLength:14,halfWidth:3}];
 assert.equal((await f.send('help')).status,202);
 await f.tick();
 assert.equal(f.pose().seq,0);
 assert.equal((await f.get()).reason,'occupied');
 f.surface.bodies=[];
 assert.equal((await f.send('help')).status,202);
 f.clock.paused=true;f.clock.rate=0;
 await f.tick();
 assert.equal(f.pose().seq,0);
 assert.equal((await f.current()).health,6);
});
