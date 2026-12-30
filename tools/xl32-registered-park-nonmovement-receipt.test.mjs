import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
const app=world63OwnerEntry({});
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {readAuthority} from '../development/society/authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from '../development/society/world63-pop-formal-local-scene-feed.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from '../development/society/world63-formal-motion-encounter.mjs';
import {parkingHeadFence,readParkingFootProof} from '../development/society/world63-parking-foot-proof.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {legalRegisteredPark,registeredParkingMotion,verifiedParkingResume} from '../development/society/world63-vehicle-parking.mjs';
import {readRegisteredParkExit} from '../development/map-versioning/rebuild/official/registered-park-exit.mjs';
import {openParkScenario} from './fixtures/xl-registered-park-map-scenario.mjs';
import {waterIncidentAction} from '../development/society/world63-vehicle-water.mjs';
test('real signed source Worker: unrelated own legal shopping and meal receipts preserve committed park exit; unknown receipts and newer foot remain fenced',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const a=await guest(env.db,5000),b=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Explicit disposable local identities only; the real source motion ledger
 // and triggers—not a fake observer response—issue the legitimate proof.
 for(const [who,cid]of [[a,'fixture-a-cid'],[b,'fixture-b-cid']])assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',1) WHERE kind='people' AND entity_id=?").run(cid,who.id).changes,1);
 env.db.exec(readFileSync(new URL('../development/society/world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-c38-formal-allocation-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});env[existingWorld63]=true;
 const origin='https://registered-parking-proof.invalid';
 const call=async(who,body,status=200,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify({error:data.error,op:body?.op}));return data
 };
 const model=fleet.findIndex(m=>m[4]==='v-bean'),rent=who=>call(who,{type:'rentCar',model,city:0,price:quoteCar(model).daily,request:crypto.randomUUID()});
 const ar=await rent(a),br=await rent(b),car=ar.me.caravan,other=br.me.caravan;
 const own=async who=>(await readState(env.XILE_DB)).state.people[who.id],scope=async who=>world63VisualReturnScope(env.XILE_DB,who.id,await own(who));
 const as=await scope(a),bs=await scope(b),identity=await own(a),originalTitle=identity.caravan;
 const world=expand(region(simulate(0)),0,()=>{}),bay=chooseRegisteredDepotBay(world,{city:0,model}).pickup,p={x:Math.round(bay.x),y:Math.round(bay.y),angle:bay.heading};
 const q={x:p.x+8,y:p.y,angle:p.angle},door={x:Math.round(bay.door.x),y:Math.round(bay.door.y)};
 assert.ok(legalRegisteredPark(world,{city:0,model},q));assert.ok(typeof originalTitle.vehicleInstanceId==='string');
 const action=(who,sc,c,op,status=200,extra={})=>call(who,{type:'vehicleParking',op,scope:sc,plate:c.plate,purchased:c.purchased,request:crypto.randomUUID(),...extra},status);
 const fresh=async(who,pos,vehicle=true)=>{now+=300;motion+=10000;return call(who,{room:'street',...pos,vehicle,style:vehicle?'v-bean':'',driving:vehicle,parkingDriving:vehicle},200,'/presence')};
 await fresh(a,p);await action(a,as,car,'depart',409);assert.equal((await own(a)).caravan.vehicleParking,undefined);
 await fresh(b,door,false);await new Promise(r=>setTimeout(r,300));await fresh(b,door,false);await action(b,bs,other,'preparePickup',409);assert.equal((await own(b)).caravan.vehicleParking,undefined);
 const getContext=async()=>readFormalMotionContext(env,a.id,await readAuthority(env,a.id),formalMotionContextAuthority);
 let ctx=await getContext();assert.ok(ctx,'actual motion context');env.WORLD63_FORMAL_ENCOUNTER_ACTIVE='owner-approved-formal-encounter-v1';
 env.WORLD63_FORMAL_ENCOUNTER_SCOPE=JSON.stringify({approvalId:'local-fixture-only',uid:a.id,cid:ctx.actorCid,generation:ctx.actorGeneration,epochId:ctx.epochId,epochAt:ctx.epochAt,anchorPosition:[door.x,door.y],topologyHash:ctx.topologyHash,targetOrdinal:1});
 const mapScenario=await openParkScenario({env,actor:a.id,world,door:{...door,x:door.x+10},clock:async()=>await(await env.WORLD_CLOCK.fetch()).json()});
 await fresh(a,door,false);await action(a,as,car,'preparePickup',409);
 let walk=await mapScenario.call({action:'move',pin:mapScenario.pin,seq:mapScenario.initial.pose.seq,points:[[door.x+1.25,door.y+.25],[door.x+.25,door.y+.25]],acceptPrefix:true});
 assert.equal(walk.ok,true,JSON.stringify(walk));assert.equal(walk.pose.seq,mapScenario.initial.pose.seq+1);
 assert.equal(env.db.prepare("SELECT count(*) n FROM world63_formal_motion_heads").get().n,0);
 let prep=await action(a,as,car,'preparePickup');let permit=prep.me.caravan.vehicleParking.pickup.id;assert.ok(permit);assert.equal(prep.me.caravan.vehicleParking.pickup.proof,undefined);assert.equal(prep.me.caravan.vehicleParking.pickup.title,undefined);
 assert.equal((await own(a)).caravan.vehicleParking.pickup.proof.source,'server-owned-reviewed-map-foot');
 await fresh(b,door,false);await action(b,bs,other,'preparePickup',409);
 const newer=await mapScenario.call({action:'move',pin:mapScenario.pin,seq:walk.pose.seq,points:[[door.x+1.25,door.y+.25],[door.x+.25,door.y+.25]],acceptPrefix:true});
 assert.equal(newer.ok,true);assert.equal(newer.pose.seq,walk.pose.seq+1);walk=newer;
 // A map cursor can keep the same location yet have changed. The old
 // once-only permit must not authorize departure from that newer cursor.
 await fresh(a,p);await action(a,as,car,'depart',409,{pickupId:permit});
 assert.equal((await own(a)).caravan.vehicleParking.status,'parked');
 await fresh(a,door,false);prep=await action(a,as,car,'preparePickup');assert.notEqual(prep.me.caravan.vehicleParking.pickup.id,permit);
 permit=prep.me.caravan.vehicleParking.pickup.id;
 await fresh(a,p);await action(a,as,car,'depart',409);
 const dep=await action(a,as,car,'depart',200,{pickupId:permit});assert.equal(dep.me.caravan.vehicleParking.status,'driving');assert.equal(dep.me.caravan.vehicleParking.pickup,undefined);
 // No post-depart movement sample has been sent, yet restore the legitimate
 // committed departure anchor. Never restore a raw client position.
 assert.equal(dep.me.caravan.vehicleParking.lastPickupProof,undefined);
 const di=(await own(a)).caravan.vehicleParking.lastPickupProof.mapDeparture;assert.ok(di,'original departure captured');assert.deepEqual(di.origin,[door.x+.25,door.y+.25]);
 const immediate=await call(a);assert.deepEqual(immediate.me.verifiedVehicleResume,p);
 await action(a,as,car,'depart',409,{pickupId:permit});
 await fresh(a,p);await new Promise(r=>setTimeout(r,200));await fresh(a,q);
 await action(a,as,car,'park',409);
 await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 assert.deepEqual((await call(a)).me.verifiedVehicleResume,q);
 const peer=await fresh(b,{x:q.x+120,y:q.y},false);assert.equal(JSON.stringify(peer).includes('registeredMotion'),false);
 await fresh(a,q);
 const parked=await action(a,as,car,'park');assert.equal(parked.me.caravan.vehicleParking.status,'parked');

 // The source egress comes from the committed original foot head + park
 // receipt, not from the vehicle centre, local display or a proposed bay.
 const readEgress=async (override={})=>readRegisteredParkExit(env.XILE_DB,{user:a.id,scope:as,cid:ctx.actorCid,
  generation:ctx.actorGeneration,epochId:ctx.epochId,epochAt:ctx.epochAt,
  revision:env.db.prepare("SELECT revision FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).revision,
  ...override});
 const exit=await readEgress();assert.ok(exit,'original server must have committed a new zero-fee park');
 assert.deepEqual(exit.position,parked.me.caravan.vehicleParking.footHead.position);
 assert.notDeepEqual(exit.position,[q.x,q.y]);
 assert.equal(exit.authorizesMapHandoff,false);
 assert.equal(await readEgress({user:b.id}),null);
 assert.equal(await readEgress({generation:ctx.actorGeneration+1}),null);
 assert.equal(await readEgress({scope:bs}),null);
 const parkedMap=(await own(a)).caravan.vehicleParking.footHead.mapArrival;
 assert.ok(parkedMap?.departure===di.departure,'same original trip captured on park');
 assert.equal(parked.me.caravan.vehicleParking.footHead.mapArrival,undefined,'private seam must remain redacted');
 const heldMap=await mapScenario.call();assert.equal(heldMap.parkArrivalPending,true);
 // Real original shop + inventory action, no forged receipts or position.
 const price=parked.firms[6].price;
 const food=await call(a,{type:'shop',firm:6,price,request:crypto.randomUUID()});
 assert.equal(food.account.deposit,parked.account.deposit-price);
 assert.ok(food.me.bag[6]>0);
 const divided=await call(a,{type:'divideMeal',request:crypto.randomUUID()});
 assert.equal(divided.account.deposit,food.account.deposit);
 assert.equal(divided.me.servings,2);
 assert.ok(divided.me.energy<100);
 const served=await call(a,{type:'eatServing',request:crypto.randomUUID()});
 assert.equal(served.me.servings,1);assert.ok(served.me.energy>divided.me.energy&&served.me.energy<100);
 assert.equal(served.account.deposit,food.account.deposit);
 assert.deepEqual((await own(a)).caravan.vehicleParking.footHead.mapArrival,parkedMap);
 assert.deepEqual((await readEgress())?.position,exit.position,'later non-movement receipts must preserve the authoritative same park head');
 const afterFood=await mapScenario.call();assert.equal(afterFood.parkArrivalPending,true);
 const hand={action:'handoff',pin:mapScenario.pin,seq:walk.pose.seq,points:[]};
 assert.equal((await mapScenario.call({...hand,position:[1,1]})).ok,false);
 // A real same-owner purchase racing after the read changes the actor
 // revision: the old write must lose (and must not be secretly retried).
 let secondPrice;
 const receiptRace=await mapScenario.call(hand,owner=>({...owner,async finish(change){
  const quote=await call(a);secondPrice=quote.firms[6].price;
  const nextFood=await call(a,{type:'shop',firm:6,price:secondPrice,request:crypto.randomUUID()});
  assert.equal(nextFood.account.deposit,food.account.deposit-secondPrice);
  const consumed=await call(a,{type:'eat',request:crypto.randomUUID()});
  assert.equal(consumed.account.deposit,nextFood.account.deposit);assert.ok(consumed.me.energy>served.me.energy);
  return owner.finish(change);
 }}));
 assert.equal(receiptRace.status,409);
 assert.deepEqual((await readEgress())?.position,exit.position);
 assert.equal((await mapScenario.call()).parkArrivalPending,true);
 // Unknown/newer or malformed receipts continue to fence consumption
 // inside the scene CAS, not just preflight.
 env.db.exec('SAVEPOINT map_handoff_race');
 try{
  const raced=await mapScenario.call(hand,owner=>({...owner,async finish(change){
   const world=env.db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
   env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(a.id,'isolated-race-receipt','isolated-local-receipt',0,world.version+1,JSON.parse(world.body).now);
   return owner.finish(change);
  }}));
  assert.equal(raced.status,409);
 }finally{env.db.exec('ROLLBACK TO map_handoff_race; RELEASE map_handoff_race')}
 // A deceptively named permitted command with wrong receipt binding is
 // still an unknown receipt, not a proof of no movement.
 env.db.exec('SAVEPOINT invalid_neutral_receipt');
 try{
  const w=env.db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
  env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(a.id,'isolated-bad-binding',JSON.stringify({type:'shop',request:'not-this-receipt'}),-18,w.version+1,JSON.parse(w.body).now);
  assert.equal(await readEgress(),null);
  assert.equal((await mapScenario.call()).parkArrivalPending,undefined);
 }finally{env.db.exec('ROLLBACK TO invalid_neutral_receipt; RELEASE invalid_neutral_receipt')}
 const confirmedMap=await mapScenario.call(hand);
 assert.equal(confirmedMap.status,200);assert.equal(confirmedMap.ok,true,JSON.stringify(confirmedMap));
 assert.deepEqual(confirmedMap.pose.point,exit.position);assert.equal(confirmedMap.pose.seq,hand.seq+1);
 assert.equal((await mapScenario.call(hand)).ok,false);assert.equal((await mapScenario.call({...hand,seq:hand.seq+1})).ok,false);
 const restoredMap=await mapScenario.call();assert.deepEqual(restoredMap.pose,confirmedMap.pose);
 assert.equal(restoredMap.parkArrivalPending,undefined);
 const foot=parked.me.caravan.vehicleParking.footHead;assert.ok(foot&&foot.seq===0);assert.equal(foot.title,undefined);
 assert.deepEqual(parked.me.caravan.vehicleParking.pose,q);assert.equal((await own(a)).caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);
 assert.equal(parked.account.deposit,ar.account.deposit);
 await fresh(a,{x:foot.position[0]+100,y:foot.position[1]},false);await action(a,as,car,'preparePickup',409);
 await fresh(a,{x:foot.position[0],y:foot.position[1]},false);
 await action(a,as,car,'footStep',409,{expectedSeq:0,direction:'east',x:0});
 const held=await action(a,as,car,'footStep',200,{expectedSeq:0,direction:'hold'});assert.equal(await readEgress(),null,'an old park must not be handed off after a later foot step');assert.equal(held.me.caravan.vehicleParking.footHead.seq,1);
 await action(a,as,car,'footStep',409,{expectedSeq:0,direction:'east'});
 await fresh(a,{x:foot.position[0],y:foot.position[1]},false);const prep2=await action(a,as,car,'preparePickup');
 await fresh(a,q);const sameCar=await action(a,as,car,'depart',200,{pickupId:prep2.me.caravan.vehicleParking.pickup.id});
 assert.equal(sameCar.me.caravan.vehicleParking.status,'driving');assert.deepEqual(sameCar.me.caravan.vehicleParking.pose,q);assert.equal(sameCar.account.deposit,ar.account.deposit-price-secondPrice);
 assert.equal((await own(a)).caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);
 console.log('secure actual parking',JSON.stringify({directHeartbeatRejected:true,rawFootRejected:true,actualReceipt:true,immediateResume:p,parked:q,door:foot.position,reboard:q,originalIdentity:true,onlyOriginalPurchaseDebits:true,privateProof:true,footSeq:1}));
});
