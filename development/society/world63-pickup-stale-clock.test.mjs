import assert from 'node:assert/strict';
import test from 'node:test';
import {readPublicClock} from '../../site/city2d-world-calendar.js';
import {processWorld} from './worker.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {fleet,quoteCar} from '../../site/city2d-fleet.js';
import {activeDepotTitle,activeCounterTitle,createRegisteredPickupGuard} from '../../site/city2d-depot-title.js';
const origin='https://example.invalid',path='/api/world/world63/society';
test('authenticated expiry blocks old pickup actions even while the stored view lags',async t=>{
 const env=sandbox(),clock={worldMs:1802480205842,paused:true,rate:0,revision:1};
 const a=await guest(env.db,100000),b=await guest(env.db,100000);t.after(()=>env.db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XILE_OWNER_UID:a.id});
 for(const who of [a,b])env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(who.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,clock)).ok,true);
 Object.assign(clock,{paused:false,rate:50,revision:2});
 const app=world63OwnerEntry([]);
 const client=token=>async(suffix='',body)=>app.fetch(new Request(origin+path+suffix,{
  method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+token,Origin:origin,'Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const callA=client(a.token),callB=client(b.token);
 async function json(call,suffix='',body){const r=await call(suffix,body);assert.equal(r.status,200,await r.clone().text());return r.json()}

 const model=fleet.findIndex(o=>o[4]==='sedan'),fee=quoteCar(model).daily;
 const initial=await json(callA,'',{type:'rentCar',city:0,model,price:fee,request:'retirement-rental'});
 const leased={...initial.me.caravan,rentedUntil:clock.worldMs+1000};
 // Seed a near-expiry fixture; a whole-day NPC catch-up is not this test.
 const loaded=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body);
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify({...loaded,caravan:leased}),a.id);
 assert.ok(activeDepotTitle(initial,()=>true));
 clock.worldMs=leased.rentedUntil+1;
 env[existingWorld63]=true;
 const advanced=await processWorld(env,a.id);
 assert.ok(advanced.now>=leased.rentedUntil);
 assert.equal(advanced.me.caravan.plate,leased.plate);
 assert.equal(activeDepotTitle(advanced,()=>true),null);
 let entity=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body);
 assert.equal(entity.caravan.plate,leased.plate);
 assert.ok(!Object.hasOwn(entity.caravan,'parked'));
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_presence").get().n,0);

 const approved=()=>true,counter={city:leased.city};
 const split={...advanced,now:leased.rentedUntil-1};
 assert.ok(readPublicClock(split.trafficClock).worldMs>=leased.rentedUntil);
 assert.equal(activeDepotTitle(split,approved,model),null);
 assert.equal(activeCounterTitle(counter,split,approved),null);
 const scope='a'.repeat(64),fresh={...split,trafficClock:{...split.trafficClock,worldMs:split.now}};
 const guard=createRegisteredPickupGuard(fresh,scope,approved,model);
 assert.ok(guard(fresh,scope));
 assert.equal(guard(split,scope),false);
 assert.equal(guard(fresh,'b'.repeat(64)),false);
 assert.equal(guard({...fresh,me:{...fresh.me,cid:'different-role'}},scope),false);
 assert.equal(guard({...fresh,trafficClock:null},scope),false);
 assert.equal(guard({...fresh,trafficClock:{...fresh.trafficClock,worldMs:fresh.now-1}},scope),false);
 assert.ok(activeDepotTitle({...split,trafficClock:{...split.trafficClock,worldMs:split.now,
   protocol:'world63-dual-phase-v1',motionMs:leased.rentedUntil+10000,revision:3,rate:1.5}},approved,model));
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta !=0').get().n,1);
});
