import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
const app=world63OwnerEntry({});
function externalHoldHarness(drive,scope){
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const exact=src.slice(src.indexOf('function localRegisteredReleaseBlocked('),src.indexOf('function registeredParkAwaitingCurrent('));
 const owner=verifiedOrdinaryDrive(drive,scope,()=>true);assert.ok(owner);
 const state={snapshot:drive,car:true,point:[owner.pose.x,owner.pose.y],key:owner.title.key,scope,owner,overlay:false,notice:{dataset:{}},control:null,reloads:0,frames:0};
 const h=new Function('v','verifiedOrdinaryDrive','atOrdinaryDrive',`
 const {owner}=v,rebuilt={managed:false,session:{scope:v.scope}},world63OwnerPlay=true,mapEntryPainted=true;
 let registeredExternalRelease=null,registeredParked={key:owner.title.key},registeredPickupPending=false,registeredPickupAwaiting=null,registeredParkingPending=false,registeredParkAwaiting=null,registeredParkingReady=owner.title.key;
 let car=v.car,x=v.point[0],y=v.point[1],bodyYaw=owner.pose.angle,drivingRegistered=owner.title.key,throttle=1,wheelTurn=1,last=0;
 const society={tradeSnapshot:()=>v.snapshot,canDrive:()=>true};
 const stop=()=>{},clearInput=()=>{},setWaypoint=()=>{},syncVehiclePlate=()=>{},reviewedMapIdentityReady=()=>true;
 const holdRebuildFrame=()=>{v.overlay=true;v.notice.dataset.waiting='position-fault'};
 const queueMainFrame=()=>v.frames++,location={reload:()=>v.reloads++};
 const document={body:{hasAttribute:()=>v.overlay,removeAttribute:()=>v.overlay=false}},canvas={parentElement:{removeAttribute:()=>{}}};
 v.notice.after=button=>{v.control=button};
 const button=(label,click)=>({label,click,remove(){v.control=null}});
 const $=id=>id==='world63LoadingText'?v.notice:id==='registeredExternalReleaseRetry'?v.control:id==='world63Loading'?{setAttribute:()=>{v.overlay=false}}:null;
 ${exact}
 return {blocked:localRegisteredReleaseBlocked,hold:()=>holdReviewedRegisteredRelease(owner.title.key),frame:()=>reviewedRegisteredReleaseFrame(10),view:()=>({point:[x,y],car,throttle,hold:!!registeredExternalRelease,ready:registeredParkingReady})};
 `)(state,verifiedOrdinaryDrive,atOrdinaryDrive);
 return {h,state};
}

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
import {openRebuildSession} from '../site/city2d-rebuild-session.js';
import {openParkScenario} from './fixtures/xl-registered-park-map-scenario.mjs';
import {waterIncidentAction} from '../development/society/world63-vehicle-water.mjs';
import {atOrdinaryDrive,verifiedOrdinaryDrive,recoverOrdinaryDrive,registeredDepartureClaim,verifiedRegisteredDeparture,knownRegisteredDepartureRefusal,verifiedUnstartedRegisteredDeparture} from '../site/city2d-rebuild-vehicle-resume.js';
import {registeredVehicleReleaseReason} from '../site/city2d-society.js';
for(const scenario of ['midride','pre-handoff','normal','expired','competing-later-return','competing-exact-arrival','generic-handoff-normal','generic-handoff-competing','generic-handoff-lost','generic-handoff-absent','generic-handoff-stride-stop','generic-handoff-stride-running','generic-handoff-stride-other-actor','generic-handoff-atomic-work','generic-handoff-atomic-rollback','generic-handoff-atomic-replay','generic-handoff-atomic-other-actor','generic-handoff-atomic-competition'])test('actual original vehicle return: '+scenario,async t=>{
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
 const atomic=scenario.startsWith('generic-handoff-atomic-');
 if(atomic){await call(a,{type:'apply',firm:6,role:0,request:crypto.randomUUID()});await call(a,{type:'start',request:crypto.randomUUID()})}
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
 if(atomic)env.WORLD63_ATOMIC_REGISTERED_EGRESS_SCOPE=JSON.stringify({v:1,uid:scenario.endsWith('other-actor')?b.id:a.id,cid:ctx.actorCid,generation:ctx.actorGeneration,expiresAt:Date.now()+120000});
 if(atomic){await fresh(a,door,false);await hold();await fresh(a,door,false)}
 const prep=await action(a,as,car,'preparePickup');
 await fresh(a,p);await action(a,as,car,'depart',200,{pickupId:prep.me.caravan.vehicleParking.pickup.id});
 await fresh(a,p);await new Promise(r=>setTimeout(r,200));await fresh(a,q);
 if(scenario==='normal')await action(a,as,car,'park',409);
 await new Promise(r=>setTimeout(r,350));await fresh(a,q);
 const departureMap=await mapScenario.call(),command={type:'returnCar',plate:car.plate};
 const drive=await call(a);
 assert.equal(drive.me.caravan.vehicleParking.status,'driving');
 assert.deepEqual(drive.me.verifiedVehicleResume,q);
 assert.deepEqual(departureMap.pose.point,[door.x,door.y]);
 assert.notDeepEqual(departureMap.pose.point,[q.x,q.y]);
 assert.ok(registeredVehicleReleaseReason(drive,command,()=>false));
 assert.ok(registeredVehicleReleaseReason(drive,command));
 assert.ok(registeredVehicleReleaseReason(drive,{...command,type:'sellCar'},()=>false));
 assert.equal(registeredVehicleReleaseReason(drive,{...command,plate:'different'},()=>true),null);
 assert.equal(registeredVehicleReleaseReason(await call(b),command,()=>true),null);
 const balance=drive.account.deposit;
 const {h,state}=externalHoldHarness(drive,as);
 assert.ok(h.blocked(car));assert.equal(h.blocked({...car,plate:'another'}),false);
 h.hold();
 assert.equal(h.frame(),false,'same exact existing owner and visible body may release the interrupted state');
 assert.equal(h.view().hold,false);assert.deepEqual(h.view().point,[q.x,q.y]);

 if(scenario==='midride'||scenario==='expired'){
  if(scenario==='expired'){
   now=car.rentedUntil+1;
   const expired=await call(a);
   assert.equal(expired.trafficClock.worldMs,now);
   assert.equal(registeredVehicleReleaseReason(expired,command,()=>true),null);
   await fresh(a,q);await action(a,as,car,'park',409);
  }
  const returned=await call(a,{...command,request:crypto.randomUUID()});
  assert.ok(!returned.me.caravan);assert.equal(returned.account.deposit,balance);
  // The actual returned role no longer holds the exact original vehicle.
  // Its local view must freeze, not fabricate an unowned car or a foot step.
  state.snapshot=returned;h.hold();assert.equal(h.frame(),true);
  assert.equal(h.view().hold,true);assert.equal(h.view().throttle,0);
  assert.deepEqual(h.view().point,[q.x,q.y]);assert.equal(state.reloads,0);
  assert.ok(state.control);state.control.click();assert.equal(state.reloads,1);
  const lost=await mapScenario.call();assert.deepEqual(lost.pose,departureMap.pose);
  assert.notEqual(lost.parkArrivalPending,true);
  const impossible=await mapScenario.call({action:'handoff',pin:mapScenario.pin,seq:lost.pose.seq,points:[]});
  assert.equal(impossible.ok,false);return;
 }
 if(scenario.startsWith('generic-handoff-')){
  const pin=mapScenario.pin,prefix='/world63-map/'+pin.revision+'/',counts={posts:0,reads:0},binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
  t.mock.method(globalThis,'fetch',async(url,options={})=>{
   assert.ok(url.startsWith(prefix));const path=url.slice(prefix.length);
   if(path!=='scene/pose')return new Response(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+path,import.meta.url)));
   if(options.body)counts.posts++;else counts.reads++;
   const body=options.body?JSON.parse(options.body):null;
   const data=await mapScenario.call(body),{status,...reply}=data;
   if(body?.action==='handoff'&&scenario==='generic-handoff-lost'){assert.ok(data.ok);return Response.json({error:'temporary'}, {status:503})}
   return Response.json(reply,{status})
  });
  const prior=await openRebuildSession(binding),events=[];prior.listen((...event)=>events.push(event));assert.deepEqual(prior.saved(),departureMap.pose);
  if(atomic){
   const request=crypto.randomUUID(),park=(status=200,id=request)=>action(a,as,car,'park',status,{request:id});
   const receipts=()=>env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='vehicleParking' AND json_extract(command,'$.op')='park' END").get(a.id).n;
   const originalCount=receipts(),heldOldTab=scenario.endsWith('-work')?await openRebuildSession(binding):null;
   await fresh(a,q);await new Promise(r=>setTimeout(r,350));await fresh(a,q);
   if(scenario.endsWith('rollback')){
    // Original parking failure AFTER the prepared map update: the local D1
    // transaction must roll the already executed map statement back too.
    env.db.exec(`CREATE TRIGGER tmp_parking_owner_refusal BEFORE INSERT ON society_receipts
      WHEN CASE WHEN json_valid(NEW.command) THEN json_extract(NEW.command,'$.op')='park' END
      BEGIN SELECT RAISE(ABORT,'isolated parking owner refusal'); END;`);
    await park(503);assert.deepEqual((await mapScenario.call()).pose,departureMap.pose);assert.equal(receipts(),originalCount);
    assert.equal((await own(a)).caravan.vehicleParking.status,'driving');env.db.exec('DROP TRIGGER tmp_parking_owner_refusal');
   }
   let response;
   if(scenario.endsWith('competition')){
    const d1=env.XILE_DB,originalBatch=d1.batch;let competing=null,armed=true;
    d1.batch=async function(statements){
      if(armed){armed=false;competing=await park(200,crypto.randomUUID())}
      return originalBatch.call(this,statements);
    };
    try{await park(409);response=competing;assert.ok(response)}finally{d1.batch=originalBatch}
   }else response=await park();
   const foot=response.me.caravan.vehicleParking.footHead.position,initial=(await mapScenario.call());
   if(scenario.endsWith('other-actor')){
    assert.equal(initial.parkArrivalPending,true);assert.deepEqual(initial.pose,departureMap.pose);return;
   }
   assert.notEqual(initial.parkArrivalPending,true);assert.deepEqual(initial.pose.point,foot);assert.equal(initial.pose.seq,departureMap.pose.seq+1);
   assert.equal(receipts(),originalCount+1);assert.equal((await call(a)).account.deposit,balance);
   if(scenario.endsWith('replay')){
    await park();assert.equal(receipts(),originalCount+1);assert.deepEqual((await mapScenario.call()).pose,initial.pose);
   }
   const before=await own(a);await call(a,{type:'pulse',request:crypto.randomUUID()});const after=await own(a);
   assert.equal(before.work.offSite,false);assert.equal(after.work.offSite,true);assert.ok(after.work.elapsed>before.work.elapsed);
   assert.deepEqual((await mapScenario.call()).pose,initial.pose);
   const priorPost=counts.posts;assert.equal(await prior.confirmRegisteredPark(foot),true);assert.deepEqual(prior.saved(),initial.pose);
   const reopened=await openRebuildSession(binding);assert.deepEqual(reopened.saved(),initial.pose);assert.equal(reopened.locked(),false);
   assert.equal(counts.posts,priorPost,'neither a warm acknowledgement nor a cold open issues a second write');
   if(heldOldTab){
    // Return through the real native owner at the observed pressed door. A
    // cached tab may never write its old departure back over the next walk.
    await fresh(a,{x:foot[0],y:foot[1]},false);
    const title=await call(a,{...command,request:crypto.randomUUID()});
    assert.ok(!title.me.caravan);assert.deepEqual((await mapScenario.call()).pose,initial.pose);
    now+=2000;motion+=2000;
    const point=[foot[0]+3,foot[1]],moved=await mapScenario.call({action:'move',pin,seq:initial.pose.seq,points:[point]});
    assert.equal(moved.ok,true,JSON.stringify(moved));assert.deepEqual(moved.pose.point,point);
    assert.equal(await heldOldTab.confirmRegisteredPark(foot),false);
    assert.deepEqual((await mapScenario.call()).pose,moved.pose);
    const reopenedAgain=await openRebuildSession(binding);assert.deepEqual(reopenedAgain.saved(),moved.pose);
    assert.equal(counts.posts,priorPost,'old client writes nothing over a later genuine walk and return');
   }
   return;
  }
  let expected=departureMap.pose;
  if(scenario!=='generic-handoff-absent'){
   const parked=await action(a,as,car,'park'),foot=parked.me.caravan.vehicleParking.footHead.position;
   let pending=await mapScenario.call();assert.equal(pending.parkArrivalPending,true);
   if(scenario.startsWith('generic-handoff-stride-')){
    const who=scenario.endsWith('other-actor')?b:a;
    const originalReceipt=(await own(a)).caravan.vehicleParking.footHead.receiptId;
    assert.ok(originalReceipt);assert.equal(parked.me.caravan.vehicleParking.footHead.receiptId,undefined);
    const stride=async run=>{
     const command={type:'stride',run,request:crypto.randomUUID()};
     await call(who,command);
     const r=env.db.prepare('SELECT actor,command,delta FROM society_receipts WHERE request_id=?').get(command.request);
     assert.equal(r.actor,who.id);assert.deepEqual(JSON.parse(r.command),command);assert.equal(r.delta,0);
    };
    if(scenario.endsWith('running'))await stride(true);
    await stride(false);
    pending=await mapScenario.call();
    if(scenario.endsWith('running')){
     // A later stop cannot launder a previous non-admitted event.
     assert.notEqual(pending.parkArrivalPending,true);assert.deepEqual(pending.pose,departureMap.pose);
     const rejected=await mapScenario.call({action:'handoff',pin,seq:pending.pose.seq,points:[]});
     assert.equal(rejected.ok,false);assert.deepEqual((await mapScenario.call()).pose,departureMap.pose);return;
    }
    assert.equal(pending.parkArrivalPending,true);assert.deepEqual(pending.pose,departureMap.pose);
    const before={...counts},freshSession=await openRebuildSession(binding);
    // Cold start must actually consume the existing original proof once, never display its departure.
    assert.deepEqual(freshSession.saved().point,foot);assert.equal(freshSession.saved().seq,pending.pose.seq+1);
    assert.equal(counts.posts,before.posts+1);
    const reconciled=(await mapScenario.call()).pose;assert.deepEqual(reconciled.point,foot);
    const reloaded=await openRebuildSession(binding);assert.deepEqual(reloaded.saved(),reconciled);
    assert.equal(counts.posts,before.posts+1,'reload must not issue a second handoff');
    const position=await own(a);assert.deepEqual(position.caravan.vehicleParking.footHead.position,foot);
    assert.equal(position.caravan.vehicleParking.footHead.receiptId,originalReceipt);
    return;
   }
   if(scenario==='generic-handoff-competing'){
    const settled=await mapScenario.call({action:'handoff',pin,seq:pending.pose.seq,points:[]});assert.ok(settled.ok);
    const otherTab=await openRebuildSession(binding),g=otherTab.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>foot.map((n,i)=>n+d[i])).find(p=>g.clear(foot,p));assert.ok(next);
    now+=1500;motion+=1000;otherTab.mark(next);assert.ok(await otherTab.flush());
    expected=(await mapScenario.call()).pose;assert.equal(expected.seq,pending.pose.seq+2);assert.deepEqual(expected.point,next);
   }
  }
  const before={...counts},ok=await prior.transition('handoff',{});
  if(scenario==='generic-handoff-absent'||scenario==='generic-handoff-competing'){
   assert.equal(ok,false);assert.deepEqual(prior.saved(),departureMap.pose);assert.ok(prior.fault());assert.deepEqual(events,[]);
   assert.deepEqual(counts,{posts:before.posts,reads:before.reads+1});
   assert.equal(await prior.transition('handoff',{}),false);assert.deepEqual((await mapScenario.call()).pose,expected);
  }else{
   assert.ok(ok);const final=(await mapScenario.call()).pose;assert.equal(final.seq,departureMap.pose.seq+1);assert.deepEqual(prior.saved(),final);
   assert.deepEqual(events,[['scene']]);assert.equal(prior.fault(),null);
   assert.deepEqual(counts,{posts:before.posts+1,reads:before.reads+2});
  }
  return;
 }
 if(scenario==='competing-later-return'||scenario==='competing-exact-arrival'){
  const pin=mapScenario.pin,prefix='/world63-map/'+pin.revision+'/',counts={posts:0,reads:0},binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
  t.mock.method(globalThis,'fetch',async(url,options={})=>{
   assert.ok(url.startsWith(prefix));const path=url.slice(prefix.length);
   if(path!=='scene/pose')return new Response(readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+path,import.meta.url)));
   if(options.body)counts.posts++;else counts.reads++;
   const data=await mapScenario.call(options.body?JSON.parse(options.body):null),{status,...reply}=data;return Response.json(reply,{status})
  });
  const prior=await openRebuildSession(binding);assert.deepEqual(prior.saved(),departureMap.pose);
  assert.equal(await prior.confirmRegisteredPark(departureMap.pose.point),false,'no native map arrival and no previous local receipt');assert.equal(prior.fault(),null);assert.equal(counts.posts,0);
  const parked=await action(a,as,car,'park'),foot=parked.me.caravan.vehicleParking.footHead.position,pending=await mapScenario.call();
  assert.equal(pending.parkArrivalPending,true);
  const arrived=await mapScenario.call({action:'handoff',pin,seq:pending.pose.seq,points:[]});
  assert.ok(arrived.ok);assert.equal(arrived.pose.seq,pending.pose.seq+1);assert.deepEqual(arrived.pose.point,foot);
  const otherTab=await openRebuildSession(binding);assert.deepEqual(otherTab.saved(),arrived.pose);
  if(scenario==='competing-later-return'){
   const g=otherTab.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>foot.map((n,i)=>n+d[i])).find(p=>g.clear(foot,p));assert.ok(next);
   now+=1500;motion+=1000;otherTab.mark(next);assert.ok(await otherTab.flush());
   now+=1500;motion+=1000;otherTab.mark(foot);assert.ok(await otherTab.flush());
  }
  const latest=await mapScenario.call();assert.deepEqual(latest.pose.point,foot);assert.notEqual(latest.parkArrivalPending,true);
  const posts=counts.posts;let expectedPosts=posts,final=latest.pose;
  if(scenario==='competing-later-return'){
   assert.equal(latest.pose.seq,prior.saved().seq+3);
   assert.equal(await prior.confirmRegisteredPark(foot),false);assert.deepEqual(prior.saved(),departureMap.pose);
   assert.ok(prior.fault());assert.equal(await prior.confirmRegisteredPark(foot),false);
  }else{
   assert.equal(latest.pose.seq,prior.saved().seq+1);
   assert.ok(await prior.confirmRegisteredPark(foot));assert.deepEqual(prior.saved(),arrived.pose);
   // A repeat of this already-confirmed original receipt need not write.
   assert.ok(await prior.confirmRegisteredPark(foot));assert.deepEqual(prior.saved(),arrived.pose);
   // A second genuine pickup uses the same freshly confirmed side door.
   // Its new driving interval has no parking arrival yet. The local prior
   // parked receipt must never be reusable for this distinct interval.
   const nextHold=await prior.holdStreetFoot();assert.ok(nextHold);assert.equal(nextHold.seq,arrived.pose.seq);
   try{
    await fresh(a,{x:foot[0],y:foot[1]},false);
    const nextPickup=await action(a,as,car,'preparePickup');
    await fresh(a,q);const departed=await action(a,as,car,'depart',200,{pickupId:nextPickup.me.caravan.vehicleParking.pickup.id});
    assert.equal(departed.me.caravan.vehicleParking.status,'driving');
   }finally{nextHold.release()}
   const secondDrive=await mapScenario.call();assert.deepEqual(secondDrive.pose,arrived.pose);assert.notEqual(secondDrive.parkArrivalPending,true);
   assert.equal(await prior.confirmRegisteredPark(foot),false,'previous local parking receipt cannot settle a new driving interval');
   assert.equal(prior.fault(),null);assert.deepEqual(prior.saved(),arrived.pose);
   await fresh(a,q);await new Promise(r=>setTimeout(r,350));await fresh(a,q);
   const secondParked=await action(a,as,car,'park'),secondFoot=secondParked.me.caravan.vehicleParking.footHead.position,secondPending=await mapScenario.call();
   assert.equal(secondPending.parkArrivalPending,true);assert.equal(secondPending.pose.seq,arrived.pose.seq);
   assert.ok(await prior.confirmRegisteredPark(secondFoot));final=(await mapScenario.call()).pose;
   assert.equal(final.seq,arrived.pose.seq+1);assert.deepEqual(final.point,secondFoot);
   assert.ok(await prior.confirmRegisteredPark(secondFoot));assert.deepEqual(prior.saved(),final);expectedPosts++;
  }
  assert.equal(counts.posts,expectedPosts);assert.deepEqual((await mapScenario.call()).pose,final);
  return
 }
 const parked=await action(a,as,car,'park');
 const foot=parked.me.caravan.vehicleParking.footHead.position;
 const pending=await mapScenario.call();
 assert.equal(pending.parkArrivalPending,true);
 const parkedRead=await call(a);
 assert.ok(registeredVehicleReleaseReason(parkedRead,command,()=>true),'actual local pending handoff');
 assert.ok(registeredVehicleReleaseReason(parkedRead,command),'mixed-cache host lacking local gate');
 if(scenario==='pre-handoff'){
  const returned=await call(a,{...command,request:crypto.randomUUID()});
  assert.ok(!returned.me.caravan);
  const lost=await mapScenario.call();assert.deepEqual(lost.pose,departureMap.pose);
  const impossible=await mapScenario.call({action:'handoff',pin:mapScenario.pin,seq:lost.pose.seq,points:[]});
  assert.equal(impossible.ok,false);return;
 }
 const arrived=await mapScenario.browserHandoff(t,foot,false);
 assert.ok(arrived.ok);assert.deepEqual(arrived.pose.point,foot);
 await fresh(a,{x:foot[0],y:foot[1]},false);
 const releasable=await call(a);
 assert.equal(registeredVehicleReleaseReason(releasable,command,()=>false),null);
 const returned=await call(a,{...command,request:crypto.randomUUID()});
 assert.ok(!returned.me.caravan);assert.equal(returned.account.deposit,balance);
 assert.deepEqual((await mapScenario.call()).pose,arrived.pose);
 assert.equal(registeredVehicleReleaseReason(returned,command,()=>true),null);
});

test('ordinary return gate runs before the queue and the actual POST; external title loss cannot publish a walking or driving sample',()=>{
 const society=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 const sync=society.slice(society.indexOf('async function sync(command)'),society.indexOf('function open(c,k,index'));
 assert.ok(sync.indexOf('registeredVehicleReleaseReason(data,command,localReleaseBlocked)')<sync.indexOf('if(busy&&command'));
 assert.ok(sync.indexOf('registeredVehicleReleaseReason(data,command,localReleaseBlocked)')<sync.indexOf('await fetch(url'));
 assert.match(society,/next\.resolve\(sync\(next\.command\)\)/);
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(city,/function setCar[^\n]*\{\n if\(registeredExternalRelease\)return/);
 assert.match(city,/function reviewedVehiclePresenceAllowed\(\)\{\n if\(!rebuilt\)return true;\n if\(registeredExternalRelease\|\|registeredDriveGap&&registeredDriveGap\.stage!=='anchor'\)return false/);
 assert.match(city,/if\(reviewedRegisteredReleaseFrame\(t\)\)return/);
 assert.match(city,/\},localRegisteredReleaseBlocked\);/);
 assert.match(city,/registered-release-ground-v1'/);
});

test('reverse mixed cache fails closed at the existing reviewed loading screen before finance UI is connected',async()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const actual=city.slice(city.indexOf('async function loadRebuild(){'),city.indexOf('const rebuilt=rebuildBinding?'));
 const note={textContent:''};
 const load=new Function('societyModule','document','qa5StartupPhase',actual+';return loadRebuild')({}, {getElementById:()=>note},phase=>assert.equal(phase,'map-module-incompatible'));
 await assert.rejects(load(),/registered vehicle release gate not loaded/);
 assert.match(note.textContent,/请刷新页面/);
 assert.match(note.textContent,/原存档及车辆记录均保留/);
 assert.match(city,/import \* as societyModule from '\.\/city2d-society\.js\?[^']*registered-release-ground-v1'/);
});

test('native travel host holds an old session only when a distinct native exit actually needs an owner handoff',()=>{
 const src=readFileSync(new URL('../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 const exact=src.slice(src.indexOf('      if(away){'),src.indexOf('      if(!session.ready(...p))'));
 assert.ok(exact.includes("session.transition('handoff',{})"));
 const run=(guard,point,locked=false,halt=true)=>{
  const v={calls:[],halts:[],readout:{hidden:true,textContent:''}};
  const hold=src.includes('  function holdOwnerFrame(')?src.slice(src.indexOf('  function holdOwnerFrame('),src.indexOf('  function frame(options)')):'';
  const result=new Function('v','guard','point','locked','halt',`
   let away=true;const p=point,distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
   const session={nativeHandoffGuard:guard,street:()=>[1,1],locked:()=>locked,metro:()=>({pending:()=>false}),transition:(...a)=>v.calls.push(a)};
   const context=halt?{halt:s=>v.halts.push(s)}:{},readout=v.readout,set=(el,value)=>{el.textContent=value};
   ${hold}
   const handled=(()=>{${exact};return false})();return {away,handled};
  `)(v,guard,point,locked,halt);return {...v,...result}
 };
 const old=run(undefined,[2,1]);assert.equal(old.handled,true);assert.equal(old.away,true);assert.equal(old.halts.length,1);assert.deepEqual(old.calls,[]);
 const current=run(1,[2,1]);assert.equal(current.handled,true);assert.equal(current.away,false);assert.deepEqual(current.halts,[]);assert.deepEqual(current.calls,[['handoff',{}]]);
 const same=run(undefined,[1,1]);assert.equal(same.handled,false);assert.equal(same.away,false);assert.deepEqual(same.calls,[]);assert.deepEqual(same.halts,[]);
 const held=run(1,[2,1],true);assert.equal(held.handled,true);assert.equal(held.away,true);assert.deepEqual(held.calls,[]);
 const missing=run(undefined,[2,1],false,false);assert.equal(missing.handled,true);assert.equal(missing.away,true);assert.deepEqual(missing.calls,[]);assert.equal(missing.readout.hidden,false);assert.match(missing.readout.textContent,/刷新/);
 // The same fallback must cover a real owner fault, not merely the old
 // handoff capability warning. An old host missing halt must never throw.
 const faultFrame=src.slice(src.indexOf('    if(session.fault())'),src.indexOf('    sync();',src.indexOf('    if(session.fault())')));
 const helper=src.slice(src.indexOf('  function holdOwnerFrame('),src.indexOf('  function frame(options)'));
 const faultView=new Function(`const context={},session={fault:()=> '请重新连接'},readout={hidden:true,textContent:''},set=(el,m)=>el.textContent=m,population={suspend(){}},retailModels={clear(){}};${helper};const result=(()=>{${faultFrame}})();return {result,readout};`)();
 assert.equal(faultView.result,true);assert.equal(faultView.readout.hidden,false);assert.equal(faultView.readout.textContent,'请重新连接');
});

test('entry retries only the pinned map import and prepares the session once outside its deadline',()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const helper=city.slice(city.indexOf('async function loadMapModule('),city.indexOf('async function loadRebuild('));
 const boot=city.slice(city.indexOf('async function loadRebuild('),city.indexOf('const rebuilt=rebuildBinding?'));
 const urls=[...helper.matchAll(/import\('([^']+)'\)/g)].map(m=>m[1]);
 assert.equal(urls.length,2);
 assert.ok(urls[0].startsWith('./city2d-rebuild-game.js?v='));
 assert.equal(urls[1],urls[0]+'&retry=1');
 assert.match(helper,/expired\|\|!\(error instanceof TypeError\)/);
 assert.match(helper,/map-module-timeout/);
 assert.equal(helper.match(/await loadWithinLimit\(import\(/g)?.length,2);
 assert.match(helper,/await Promise\.race\(\[request,limit\]\);\s*checkDeadline\(\);\s*return module;/);
 const retry=helper.slice(helper.indexOf("delay=setTimeout(resolve,750)"),helper.indexOf(urls[1]));
 assert.match(retry,/checkDeadline\(\);\s*while\(navigator\.onLine===false\)/);
 assert.match(retry,/Promise\.race\(\[new Promise[\s\S]+window\.addEventListener\('online',onReconnect,\{once:true\}\);\s*\}\),limit\]\);\s*checkDeadline\(\);/);
 assert.match(helper,/finally\{\s*clearTimeout\(deadline\);\s*clearTimeout\(delay\);\s*if\(onReconnect\)window\.removeEventListener\('online',onReconnect\);/);
 assert.doesNotMatch(helper,/prepareRebuildGame|fetch\(|sessionStorage|localStorage/);
 assert.equal(boot.match(/await prepareRebuildGame\(binding\)/g)?.length,1);
 assert.ok(boot.indexOf('registeredVehicleReleaseReason')<boot.indexOf('await loadMapModule(note)'));
 assert.ok(boot.indexOf('await loadMapModule(note)')<boot.indexOf('await prepareRebuildGame(binding)'));
});
