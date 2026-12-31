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
for(const mode of ['enabled','not-enabled','wrong-subject','stale','next-life','qualified-no-map-stamp','transaction-failure','drawdown-guard','drawdown-complete'])test('ordinary owner signed drive: '+mode,async t=>{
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

 if(mode!=='not-enabled')env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE=JSON.stringify({v:1,uid:mode==='wrong-subject'?b.id:a.id,cid:identity.cid,generation:identity.generation+(mode==='next-life'?1:0),expiresAt:Date.now()+(mode==='stale'?-1000:120000)});
 const original=(await mapScenario.call()).pose;
 if(!['enabled','qualified-no-map-stamp','transaction-failure','drawdown-guard','drawdown-complete'].includes(mode)){
  await action(a,as,car,'preparePickup',409);
  assert.equal((await own(a)).caravan.vehicleParking,undefined);
  assert.deepEqual((await mapScenario.call()).pose,original);
  return
 }
 const prep=await action(a,as,car,'preparePickup');assert.ok(prep.me.caravan.vehicleParking.pickup.id);
 await fresh(a,p);await action(a,as,car,'depart',200,{pickupId:prep.me.caravan.vehicleParking.pickup.id});
 if(mode==='qualified-no-map-stamp'){
  // A historical in-flight record without a signed map origin cannot newly
  // acquire an origin just because this feature gate is switched on.
  env.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan.vehicleParking.lastPickupProof.mapDeparture') WHERE entity_id=? AND kind='people'").run(a.id)
 }
 await fresh(a,p);await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 if(mode==='transaction-failure'){
  env.db.exec("CREATE TRIGGER deliberately_abort_last_ordinary_park BEFORE INSERT ON society_receipts WHEN json_valid(NEW.command) AND json_extract(NEW.command,'$.op')='park' BEGIN SELECT RAISE(ABORT,'isolated atomic rollback'); END");
  await action(a,as,car,'park',503);
  assert.equal((await own(a)).caravan.vehicleParking.status,'driving');assert.deepEqual((await mapScenario.call()).pose,original);
  assert.equal((await own(a)).caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);return
 }
 if(mode==='drawdown-guard'){delete env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE;await action(a,as,car,'park',503);assert.equal((await own(a)).caravan.vehicleParking.status,'driving');assert.deepEqual((await mapScenario.call()).pose,original);return}
 if(mode==='drawdown-complete'){const allow=JSON.parse(env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE);env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE=JSON.stringify({...allow,finishOnly:true})}
 const parked=await action(a,as,car,'park'),actual=parked.me.caravan.vehicleParking.footHead.position;
 const cold=await mapScenario.call();
 if(mode==='qualified-no-map-stamp'){
  assert.deepEqual(cold.pose,original);assert.notDeepEqual(actual,original.point);assert.equal(parked.me.caravan.vehicleParking.footHead.mapArrival,undefined);return
 }
 assert.deepEqual(cold.pose.point,actual);assert.notDeepEqual(actual,original.point);assert.notDeepEqual(actual,[q.x,q.y]);assert.equal(cold.pose.seq,original.seq+1);
 const saved=await own(a);assert.equal(saved.caravan.vehicleInstanceId,originalTitle.vehicleInstanceId);assert.equal(saved.caravan.plate,originalTitle.plate);assert.equal(saved.money,identity.money);
 const pin=mapScenario.pin,prefix='/world63-map/'+pin.revision+'/',fetchMock=t.mock.method(globalThis,'fetch',async(url,options={})=>{
  assert.ok(url.startsWith(prefix));const path=url.slice(prefix.length);
  if(path!=='scene/pose')return new Response(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+path,import.meta.url)));
  if(options.body){const body=JSON.parse(options.body);assert.equal(body.action,'handoff');assert.deepEqual(body.points,[]);const {status,...data}=await mapScenario.call(body);return Response.json(data,{status})}
  const {status,...data}=await mapScenario.call();return Response.json(data,{status})
 });
 try{
  for(let coldBoot=0;coldBoot<2;coldBoot++){const page=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});assert.equal(page.fault(),null);assert.deepEqual(page.street(),actual);assert.equal(page.saved().seq,cold.pose.seq)}
 }finally{fetchMock.mock.restore()}
 assert.deepEqual((await mapScenario.call()).pose,cold.pose);
 assert.equal(env.db.prepare('SELECT count(*) n FROM world63_formal_motion_heads WHERE subject_key=?').get(a.id).n,0);
 if(mode==='drawdown-complete'){await fresh(a,{x:actual[0],y:actual[1]},false);const native=await action(a,as,car,'preparePickup');assert.ok(native.me.caravan.vehicleParking.pickup.id);assert.notEqual((await own(a)).caravan.vehicleParking.pickup.proof?.source,'server-owned-reviewed-map-foot');assert.notEqual(native.me.ordinarySeatRecovery,true);assert.deepEqual((await mapScenario.call()).pose.point,actual)}
 console.info({signedOrdinary:true,original:original.point,cold:actual,formalMotionCreated:false});
});
