import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openRebuildSession} from '../site/city2d-rebuild-session.js';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
const app=world63OwnerEntry({});
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {legalRegisteredPark} from '../development/society/world63-vehicle-parking.mjs';
import {openParkScenario} from './fixtures/xl-registered-park-map-scenario.mjs';
for(const mode of ['resume','already-far','wrong-identity','no-enable','signed-foot-moved','stale-map-between-prepare-and-depart'])test('existing seated driver: '+mode,async t=>{
 const env=sandbox();t.after(()=>env.db.close());const a=await guest(env.db,5000),b=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Test-only disposable identities. No formal motion head or role is issued.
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
 // Legitimate user has a normal official title and an existing signed standing
 // position, not a formal NPC encounter enrolment. The local fixture anchors
 // the original signed street entrance; exact rollout grant is set below.
 await fresh(a,door,false);await new Promise(r=>setTimeout(r,330));await fresh(a,door,false);
 const mapScenario=await openParkScenario({env,actor:a.id,world,door,clock:async()=>await(await env.WORLD_CLOCK.fetch()).json()});

 await fresh(a,door,false);

 const original=(await mapScenario.call()).pose;
 // Start genuinely under the old server's explicit ordinary-drive response.
 await action(a,as,car,'preparePickup',409);
 await fresh(a,p);await new Promise(r=>setTimeout(r,350));await fresh(a,q);await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 assert.equal((await own(a)).caravan.vehicleParking,undefined);
 assert.equal(env.db.prepare("SELECT json_extract(detail,'$.registeredMotion') p FROM society_outfits WHERE actor=?").get(a.id).p,null);
 let spot=mode==='already-far'?q:p;
 await fresh(a,spot);await new Promise(r=>setTimeout(r,350));await fresh(a,spot);
 if(mode!=='no-enable')env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE=JSON.stringify({v:1,uid:mode==='wrong-identity'?b.id:a.id,cid:identity.cid,generation:1,expiresAt:Date.now()+120000});
 const ownRead=await call(a,null);assert.equal(ownRead.me.ordinarySeatRecovery===true,!['no-enable','wrong-identity'].includes(mode));
 if(mode==='signed-foot-moved'){
  const pathPoint=[original.point[0]+3,original.point[1]];
  for(let i=0;i<10;i++){motion+=1000;const oldPose=(await mapScenario.call()).pose;const r=await mapScenario.call({action:'move',pin:mapScenario.pin,seq:oldPose.seq,points:[[oldPose.point[0]+3,oldPose.point[1]]]});assert.equal(r.ok,true)}
 }
 const before=(await mapScenario.call()).pose;
 if(['already-far','wrong-identity','no-enable','signed-foot-moved'].includes(mode)){
  await action(a,as,car,'preparePickup',409,{resumeSeated:true});
  assert.equal((await own(a)).caravan.vehicleParking,undefined);assert.deepEqual((await mapScenario.call()).pose,before);return
 }
 const first=await action(a,as,car,'preparePickup',200,{resumeSeated:true}),permit=first.me.caravan.vehicleParking.pickup;
 assert.ok(permit.id);assert.deepEqual((await mapScenario.call()).pose,before);
 if(mode==='stale-map-between-prepare-and-depart'){
  motion+=1000;const moved=await mapScenario.call({action:'move',pin:mapScenario.pin,seq:before.seq,points:[[before.point[0]+3,before.point[1]]]});assert.equal(moved.ok,true);
  await fresh(a,p);await action(a,as,car,'depart',409,{pickupId:permit.id});assert.equal((await own(a)).caravan.vehicleParking.status,'parked');return
 }
 await fresh(a,p);await action(a,as,car,'depart',200,{pickupId:permit.id});assert.equal((await own(a)).caravan.vehicleParking.status,'driving');
 await fresh(a,p);await new Promise(r=>setTimeout(r,350));await fresh(a,q);await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 const parked=await action(a,as,car,'park');const actual=parked.me.caravan.vehicleParking.footHead.position;
 assert.deepEqual((await mapScenario.call()).pose.point,actual);assert.notDeepEqual(actual,original.point);
 assert.equal((await own(a)).caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_formal_motion_heads WHERE subject_key=?').get(a.id).n,0);
 console.info({case:mode,existingNoDeparture:true,withoutGettingOut:true,old:original.point,cold:actual,noRetroactiveLocation:true});
});
