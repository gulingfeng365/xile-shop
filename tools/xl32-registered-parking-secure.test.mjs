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
import {verifiedOrdinaryDrive,recoverOrdinaryDrive,registeredDepartureClaim,verifiedRegisteredDeparture,knownRegisteredDepartureRefusal,verifiedUnstartedRegisteredDeparture} from '../site/city2d-rebuild-vehicle-resume.js';
test('real signed source Worker: direct heartbeat cannot authorize pickup; real formal foot receipt, one-use permit, immediate resume, actual park/foot/head and reboard',async t=>{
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
 let start=await initializeFormalPlayerMotion(env,{uid:a.id,requestId:'fixture-approved-actual-door'},ctx,{readApprovedAnchor:async subject=>({...subject,topologyHash:ctx.topologyHash,kind:'approved-test-anchor',receiptId:'isolated-actual-legal-door',position:[door.x,door.y]})},formalMotionEncounterAuthority);assert.equal(start.ok,true,JSON.stringify(start));
 const hold=async()=>{const c=await getContext(),h=await stepFormalPlayerMotion(env,a.id,{requestId:crypto.randomUUID(),expectedSeq:start.head.seq,direction:'hold'},c,formalMotionEncounterAuthority);assert.equal(h.ok,true,JSON.stringify(h));start=h;return c};
 await fresh(a,door,false);await hold();await fresh(a,door,false);
 const mapScenario=await openParkScenario({env,actor:a.id,world,door,clock:async()=>await(await env.WORLD_CLOCK.fetch()).json()});
 const prep=await action(a,as,car,'preparePickup');let permit=prep.me.caravan.vehicleParking.pickup.id;assert.ok(permit);assert.equal(prep.me.caravan.vehicleParking.pickup.proof,undefined);assert.equal(prep.me.caravan.vehicleParking.pickup.title,undefined);
 assert.equal((await own(a)).caravan.vehicleParking.pickup.proof.receiptId,start.head.lastRequest);
 // Ignore the original successful prepare envelope: the original same-life
 // read alone returns the exact existing once-only permit without a second
 // command, even while the actual character ground is still at the door.
 const prepareRows=()=>env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND json_valid(command) AND json_extract(command,'$.type')='vehicleParking' AND json_extract(command,'$.op')='preparePickup'").get(a.id).n;
 const preparedCount=prepareRows(),doorBefore=await mapScenario.call(),ownerPickup=await call(a);
 assert.equal(ownerPickup.visualReturnScope,as);assert.equal(ownerPickup.me.caravan.vehicleParking.pickup.id,permit);
 assert.equal(ownerPickup.me.caravan.vehicleParking.pickup.proof,undefined);
 assert.equal(prepareRows(),preparedCount);assert.deepEqual((await mapScenario.call()).pose,doorBefore.pose);
 await fresh(a,p);await action(a,as,car,'depart',409);
 const pickupRead=await call(a);
 const key=JSON.stringify([car.city,car.model,car.purchased,car.plate,car.rentedUntil??null]);
 let preparedClaim=registeredDepartureClaim(pickupRead,as,key,permit,()=>true);
 assert.ok(preparedClaim,'same-role real public pickup permit can be retained without private proof');
 assert.equal(registeredDepartureClaim(prep,as,preparedClaim.key,permit,()=>true),null,'unscoped command projection alone is not a recovery grant');
 // The real original permit expires after ten actual seconds. Its rejected
 // departure must not turn into a driver or a new ground checkpoint.
 await new Promise(r=>setTimeout(r,10500));await fresh(a,p);
 const expired=await action(a,as,car,'depart',409,{pickupId:permit});
 assert.equal(knownRegisteredDepartureRefusal(expired.error),true,expired.error);
 let unchanged=await call(a);
 assert.ok(verifiedUnstartedRegisteredDeparture(unchanged,preparedClaim,p,()=>true));
 assert.equal(verifiedUnstartedRegisteredDeparture(unchanged,{...preparedClaim,revision:preparedClaim.revision+1},p,()=>true),null);
 assert.equal(verifiedUnstartedRegisteredDeparture(unchanged,{...preparedClaim,cid:'other'},p,()=>true),null);
 assert.deepEqual((await mapScenario.call()).pose,doorBefore.pose);
 // A fresh real foot proof can receive a new permit; the same proof cannot
 // be retroactively used when the original foot receipt has then changed.
 await fresh(a,door,false);await hold();await fresh(a,door,false);
 let nextPrep=await action(a,as,car,'preparePickup');permit=nextPrep.me.caravan.vehicleParking.pickup.id;
 preparedClaim=registeredDepartureClaim(await call(a),as,key,permit,()=>true);assert.ok(preparedClaim);
 await fresh(a,door,false);await hold();await fresh(a,door,false);await fresh(a,p);
 const changedFoot=await action(a,as,car,'depart',409,{pickupId:permit});
 assert.equal(knownRegisteredDepartureRefusal(changedFoot.error),true,changedFoot.error);
 unchanged=await call(a);assert.ok(verifiedUnstartedRegisteredDeparture(unchanged,preparedClaim,p,()=>true));
 assert.equal(verifiedUnstartedRegisteredDeparture(unchanged,{...preparedClaim,pickupId:'wrong'},p,()=>true),null);
 assert.equal(verifiedUnstartedRegisteredDeparture(unchanged,preparedClaim,{...p,x:p.x+1},()=>true),null);
 assert.deepEqual((await mapScenario.call()).pose,doorBefore.pose);
 // Explicit new actual pickup remains the original owner action after
 // signed refusal, with a fresh foot proof; normal subsequent parking works.
 await fresh(a,door,false);nextPrep=await action(a,as,car,'preparePickup');permit=nextPrep.me.caravan.vehicleParking.pickup.id;
 preparedClaim=registeredDepartureClaim(await call(a),as,key,permit,()=>true);assert.ok(preparedClaim);await fresh(a,p);
 const dep=await action(a,as,car,'depart',200,{pickupId:permit});assert.equal(dep.me.caravan.vehicleParking.status,'driving');assert.equal(dep.me.caravan.vehicleParking.pickup,undefined);
 // No post-depart movement sample has been sent, yet restore the legitimate
 // committed departure anchor. Never restore a raw client position.
 assert.equal(dep.me.caravan.vehicleParking.lastPickupProof,undefined);
 const di=(await own(a)).caravan.vehicleParking.lastPickupProof.mapDeparture;assert.ok(di,'original departure captured');assert.deepEqual(di.origin,[door.x,door.y]);
 const immediate=await call(a);assert.deepEqual(immediate.me.verifiedVehicleResume,p);
 // Lose the already committed original command envelope, then examine only
 // the new real owner read at exactly the original departure anchor.
 const recoveredDeparture=verifiedRegisteredDeparture(immediate,preparedClaim,p,()=>true);
 assert.ok(recoveredDeparture);assert.deepEqual(recoveredDeparture.pose,p);
 assert.equal(verifiedRegisteredDeparture(prep,preparedClaim,p,()=>true),null);
 assert.equal(verifiedRegisteredDeparture(immediate,{...preparedClaim,revision:preparedClaim.revision+1},p,()=>true),null);
 assert.equal(verifiedRegisteredDeparture(immediate,{...preparedClaim,cid:'other-life'},p,()=>true),null);
 assert.equal(verifiedRegisteredDeparture(immediate,preparedClaim,{...p,x:p.x+1},()=>true),null);
 await action(a,as,car,'depart',409,{pickupId:permit});
 await fresh(a,p);await new Promise(r=>setTimeout(r,200));await fresh(a,q);
 await action(a,as,car,'park',409);
 await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 assert.deepEqual((await call(a)).me.verifiedVehicleResume,q);
 // A cold page receives the original owner's scoped current car pose,
 // which is distinct from the map departure foot and the stored car origin.
 let projected=await call(a);const recovery=verifiedOrdinaryDrive(projected,as,()=>true);
 assert.ok(recovery,'current scoped ordinary vehicle projection');assert.deepEqual(recovery.pose,q);
 const beforeDrive=await mapScenario.call();assert.deepEqual(beforeDrive.pose.point,[door.x,door.y]);
 const motionHead=()=>JSON.parse(env.db.prepare("SELECT json_extract(detail,'$.registeredMotion') m FROM society_outfits WHERE actor=?").get(a.id).m);
 const prior=motionHead(),afterMove={x:q.x+8,y:q.y,angle:q.angle};
 // Real elapsed interval, real original presence command: a changed first
 // sample after a >5s reload gap does not become a new registered anchor.
 await new Promise(r=>setTimeout(r,5100));await fresh(a,afterMove);
 assert.deepEqual((await call(a)).me.verifiedVehicleResume,q);assert.equal(motionHead().seen,prior.seen);
 let mounted=null,anchorRequests=0,ownerReads=0;
 assert(await recoverOrdinaryDrive(recovery,{current:()=>verifiedOrdinaryDrive(projected,as,()=>true),
  live:()=>true,geometry:mapScenario.vehicleGeometry,mount:value=>{mounted=value;return true},
  anchor:async()=>{assert.deepEqual(mounted.pose,q);anchorRequests++;await fresh(a,q);return true},
  read:async()=>{ownerReads++;projected=await call(a);return verifiedOrdinaryDrive(projected,as,()=>true)}}));
 assert.equal(anchorRequests,1);assert.equal(ownerReads,1);assert.ok(motionHead().seen>prior.seen);
 assert.deepEqual(motionHead().pose,q);assert.deepEqual((await mapScenario.call()).pose,beforeDrive.pose,
  'mounting the existing vehicle never consumes or overwrites the pedestrian departure foot');
 await new Promise(r=>setTimeout(r,200));await fresh(a,afterMove);
 assert.deepEqual((await call(a)).me.verifiedVehicleResume,afterMove,'the next real movement follows the new same-position anchor');
 await new Promise(r=>setTimeout(r,200));await fresh(a,q);await new Promise(r=>setTimeout(r,350));await fresh(a,q);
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
 const hand={action:'handoff',pin:mapScenario.pin,seq:mapScenario.initial.pose.seq,points:[]};
 assert.equal((await mapScenario.call({...hand,position:[1,1]})).ok,false);
 // A newer receipt without an entity change between read and write still
 // invalidates consumption inside the scene CAS, not just its preflight.
 env.db.exec('SAVEPOINT map_handoff_race');
 try{
  const raced=await mapScenario.call(hand,owner=>({...owner,async finish(change){
   const world=env.db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
   env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(a.id,'isolated-race-receipt','isolated-local-receipt',0,world.version+1,JSON.parse(world.body).now);
   return owner.finish(change);
  }}));
  assert.equal(raced.status,409);
 }finally{env.db.exec('ROLLBACK TO map_handoff_race; RELEASE map_handoff_race')}
 // Use the real browser first with a normal POST, then simulate a stale
 // same-owner acknowledgement while another tab consumes the original proof.
 // The savepoint is only in the disposable SQLite test database.
 env.db.exec('SAVEPOINT map_handoff_browser_success');
 try{await mapScenario.browserHandoff(t,exit.position,false);}
 finally{env.db.exec('ROLLBACK TO map_handoff_browser_success; RELEASE map_handoff_browser_success')}
 assert.equal((await mapScenario.call()).parkArrivalPending,true);
 const confirmedMap=await mapScenario.browserHandoff(t,exit.position,true);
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
 assert.equal(sameCar.me.caravan.vehicleParking.status,'driving');assert.deepEqual(sameCar.me.caravan.vehicleParking.pose,q);assert.equal(sameCar.account.deposit,ar.account.deposit);
 assert.equal((await own(a)).caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);
 console.log('secure actual parking',JSON.stringify({directHeartbeatRejected:true,rawFootRejected:true,actualReceipt:true,immediateResume:p,parked:q,door:foot.position,reboard:q,originalIdentity:true,unchangedBalance:true,privateProof:true,footSeq:1}));
});
test('recovered ordinary vehicle invalidates the old anchor and does not revive a malformed or wrong-identity receipt',()=>{
 const model=fleet.findIndex(m=>m[4]==='v-bean'),world=expand(region(simulate(0)),0,()=>{}),bay=chooseRegisteredDepotBay(world,{city:0,model}).pickup,p={x:bay.x,y:bay.y,angle:bay.heading},q={x:bay.x+8,y:bay.y,angle:bay.heading};
 const car={model,city:0,plate:'fixture',purchased:1,condition:100,rentedUntil:9999999,vehicleInstanceId:'fixture-instance',vehicleParking:{status:'driving',pose:p,revision:5,at:5},waterIncident:{stage:'cleared',recoveryDeparturePending:true,repairedAt:3600000,pose:q,revision:4}},person={cid:'fixture-cid',generation:2,caravan:car},state={now:3600100,firms:{}};
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const old={key:JSON.stringify([person.cid,person.generation,car.vehicleInstanceId,car.plate,car.purchased,car.model,car.city,5]),seen:100,pose:p};
 waterIncidentAction(state,person,{op:'departRecovered',plate:car.plate,purchased:car.purchased,revision:4},{...q,room:'street',vehicle:true,style:'v-bean'},check,world);
 assert.equal(car.vehicleParking.revision,6);assert.deepEqual(car.vehicleParking.pose,q);assert.deepEqual(verifiedParkingResume(car,person,null,world),q);
 assert.deepEqual(verifiedParkingResume(car,person,old,world),q);
 assert.equal(verifiedParkingResume(car,person,{...old,key:'corrupt'},world),null);
 assert.equal(verifiedParkingResume(car,{...person,generation:3},old,world),null);
});

