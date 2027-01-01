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
import {atOrdinaryDrive,sameOrdinaryDrive,verifiedOrdinaryDrive,recoverOrdinaryDrive,registeredDepartureClaim,verifiedRegisteredDeparture,knownRegisteredDepartureRefusal,verifiedUnstartedRegisteredDeparture} from '../site/city2d-rebuild-vehicle-resume.js';
import {createRegisteredVehicleTransport} from '../site/city2d-online.js';
test('actual registered car presence after a long network gap returns HTTP 200 but original checkpoint remains old; explicit owner recovery',async t=>{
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
 const prep=await action(a,as,car,'preparePickup');
 await fresh(a,p);await action(a,as,car,'depart',200,{pickupId:prep.me.caravan.vehicleParking.pickup.id});
 await fresh(a,p);await new Promise(r=>setTimeout(r,200));await fresh(a,q);
 await new Promise(r=>setTimeout(r,350));await fresh(a,q);

 const beforeGround=await mapScenario.call(),original=await call(a);
 const old=verifiedOrdinaryDrive(original,as,()=>true);assert.ok(old);assert.deepEqual(old.pose,q);
 const next={x:q.x+8,y:q.y,angle:q.angle};
 assert.ok(await mapScenario.vehicleGeometry({...old,pose:next}),'actual signed map vehicle body');
 const motionHead=()=>JSON.parse(env.db.prepare("SELECT json_extract(detail,'$.registeredMotion') m FROM society_outfits WHERE actor=?").get(a.id).m);
 const prior=motionHead(),balance=original.account.deposit;
 // ORIGINAL owner rejects a moved sample after >5s, yet ordinary presence
 // returns HTTP200, leaving the actual saved vehicle checkpoint unchanged.
 await new Promise(r=>setTimeout(r,5100));
 await fresh(a,next);assert.deepEqual((await call(a)).me.verifiedVehicleResume,q);
 assert.equal(motionHead().seen,prior.seen);await fresh(a,{...next,x:next.x+8});
 assert.deepEqual((await call(a)).me.verifiedVehicleResume,q);
 assert.equal(motionHead().seen,prior.seen);
 const exact=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const source=exact.slice(exact.indexOf('function reviewedRegisteredDriveGap(){'),exact.indexOf('function localRegisteredReleaseBlocked('));
 let time=0;const pulse=createRegisteredVehicleTransport(()=>time);pulse.accepted(as,time);time=5100;pulse.accepted(as,time);
 assert.equal(pulse.interrupted(as),true,'late successful transport never proves a new car owner checkpoint');
 const v={snapshot:original,pose:next,reads:0,writes:0,messages:[],scope:as,key:old.title.key,pulse,
  world,hidden:false,geometry:async()=>mapScenario.vehicleGeometry(verifiedOrdinaryDrive(v.snapshot,as,()=>true)),read:async()=>call(a),anchor:async pose=>{await fresh(a,pose);time+=20;pulse.accepted(as,time);return true}};
 const realRead=v.read;v.read=async()=>{const value=await realRead();return {...value,me:{...value.me,cid:'wrong-life'}}};
 const owner=new Function('v','verifiedOrdinaryDrive','sameOrdinaryDrive','atOrdinaryDrive',`
 const {scope,key}=v;let registeredDriveGap=null,registeredExternalRelease=null,car=true;
 let x=v.pose.x,y=v.pose.y,bodyYaw=v.pose.angle,heading=bodyYaw,throttle=5,wheelTurn=1,yawRate=1,reverse=false,lastPaint='',groundView='';
 const registeredParkingReady=key,drivingRegistered=key,mapEntryPainted=true,world=v.world,canvas={dataset:{}};
 const waterCommandPending=false,highwayStartHeld=()=>false,registeredParkAwaitingCurrent=()=>false;
 const session={scope,scope,scene:()=> 'street',locked:()=>false,world:{ensure:v.geometry,ready:()=>true}},rebuilt={session,managed:false};
 const society={tradeSnapshot:()=>v.snapshot,refreshResidents:async()=>{v.reads++;return v.snapshot=await v.read()},canDrive:()=>true,
  visualReturnScope:()=>v.scope,sessionRejected:()=>false};
 const online={registeredVehicleTransportInterrupted:()=>v.pulse.interrupted(v.scope),clearRegisteredVehicleTransportGap:()=>v.pulse.clear(v.scope),
  refresh:()=>{v.writes++;return v.anchor({x,y,angle:bodyYaw})}};
 const parkingTitle=()=>v.snapshot.me.caravan,registeredTitle=()=>({key}),reviewedMapIdentityReady=()=>true,document={get hidden(){return v.hidden}};
 const cars=[...Array(200)].map(()=>[null,null,null,null,'style']),models={style:[10,10]};
 const clearDriveHull=()=>true;
 const stopParking=()=>{throttle=0},resetRamp=()=>{},clearInput=()=>{},stop=()=>{},tell=message=>v.messages.push(message);
 const drivingLook={reset(){}},roadContactEpisodes={reset(){}},fixedFixtureCue={reset(){}},streetTransmission={reset(){}};
 let driveCameraContactUntil=0;
 ${source}
 return {tick:reviewedRegisteredDriveGap,review:reviewRegisteredDriveGap,state:()=>({x,y,angle:bodyYaw,throttle,hold:registeredDriveGap?.stage})};
 `)(v,verifiedOrdinaryDrive,sameOrdinaryDrive,atOrdinaryDrive);
 assert.equal(owner.tick(),true);assert.deepEqual([owner.state().x,owner.state().y],[next.x,next.y]);assert.equal(owner.state().throttle,0);
 v.hidden=true;assert.equal(await owner.review(),false);assert.equal(v.reads,0);v.hidden=false;
 assert.equal(await owner.review(),false);assert.equal(owner.state().hold,'held');assert.equal(v.writes,0);
 v.read=async()=>{const value=await realRead();return {...value,me:{...value.me,caravan:{...value.me.caravan,vehicleParking:{...value.me.caravan.vehicleParking,revision:value.me.caravan.vehicleParking.revision+1}}}}};
 assert.equal(await owner.review(),false);assert.equal(owner.state().hold,'held');assert.equal(v.writes,0);
 v.read=realRead;
 assert.equal(await owner.review(),false);assert.equal(owner.state().hold,'offered');assert.deepEqual([owner.state().x,owner.state().y],[next.x,next.y]);assert.equal(v.writes,0);
 // A second real page can re-anchor and move the same existing car before
 // this page confirms its original offer. The old offer cannot overwrite
 // that actually newer position; require explicit confirmation anew.
 await fresh(a,q);await new Promise(r=>setTimeout(r,200));await fresh(a,p);
 assert.deepEqual((await call(a)).me.verifiedVehicleResume,p);
 assert.equal(await owner.review(),false);assert.equal(owner.state().hold,'offered');assert.equal(v.writes,0);
 assert.deepEqual([owner.state().x,owner.state().y],[next.x,next.y]);
 assert.equal(await owner.review(),true);assert.deepEqual({x:owner.state().x,y:owner.state().y,angle:owner.state().angle},p);
 assert.equal(owner.state().hold,undefined);assert.equal(owner.tick(),false);assert.equal(v.writes,1);assert.equal(v.reads,7);
 assert.ok(motionHead().seen>prior.seen);assert.deepEqual(motionHead().pose,p);
 assert.deepEqual((await mapScenario.call()).pose,beforeGround.pose);
 // A real remaining same-position owner anchor needs no second distinct
 // restoration confirmation (there is no change to the canonical pose).
 time+=4000;pulse.accepted(as,time);assert.equal(owner.tick(),true);
 assert.equal(await owner.review(),true);assert.equal(v.writes,2);assert.equal(v.reads,10);
 assert.deepEqual({x:owner.state().x,y:owner.state().y,angle:owner.state().angle},p);
 await new Promise(r=>setTimeout(r,200));await fresh(a,q);
 const continued=await call(a);assert.deepEqual(continued.me.verifiedVehicleResume,q);assert.equal(continued.account.deposit,balance);
});
test('transport pulse keeps the original long gap sticky through a delayed HTTP success, normal short samples remain unblocked',()=>{
 let now=0;const s=createRegisteredVehicleTransport(()=>now);s.accepted('owner',0);assert.equal(s.clear('owner'),true);
 now=200;s.accepted('owner',100);assert.equal(s.interrupted('owner'),false);
 now=3500;assert.equal(s.interrupted('owner'),false);
 now=3600;assert.equal(s.interrupted('owner'),true);
 now=3700;s.accepted('owner',3650);assert.equal(s.interrupted('owner'),true);
 assert.equal(s.clear('other'),false);assert.equal(s.clear('owner'),true);assert.equal(s.interrupted('owner'),false);
 now=8000;s.accepted('owner',7900);assert.equal(s.interrupted('owner'),true);
 now=9000;s.accepted('owner',7000);assert.equal(s.interrupted('owner'),true);
});

test('foreground wake and parking/highway requests cannot publish position before the same registered-drive gap hold',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const allow=src.slice(src.indexOf('function reviewedVehiclePresenceAllowed'),src.indexOf('function reviewedNativeDriveBoot'));
 assert.match(allow,/if\(!registeredDriveGap&&mapEntryPainted&&reviewedRegisteredDriveGap\(\)\)return false/);
 assert.ok(allow.indexOf("registeredDriveGap.stage!=='anchor'")<allow.indexOf('reviewedRegisteredDriveGap()'));
 const gap=src.slice(src.indexOf('function reviewedRegisteredDriveGap'),src.indexOf('async function reviewRegisteredDriveGap'));
 assert.match(gap,/waterCommandPending\|\|highwayStartHeld\(\)\|\|registeredParkAwaitingCurrent\(\)/);
 assert.match(gap,/park\?\.status!=='driving'/);
 assert.match(src,/async function beginRoad[^\n]*\{\n if\(reviewedRegisteredDriveGap\(\)\)/);
 assert.match(src,/registeredDriveGap\?\.stage==='reading'\|\|registeredDriveGap\?\.stage==='anchor'/);
 assert.match(src,/function setCar[^\n]*\{\n if\(registeredExternalRelease\)return;\n if\(reviewedRegisteredDriveGap\(\)\)/);
});
