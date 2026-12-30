import {openRebuildSession} from '../site/city2d-rebuild-session.js';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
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
for(const expire of [false,true])test('actual formal parked-car permit '+(expire?'local timeout releases foot, rejects late original permit':'delayed ACK holds exact street CAS until legitimate mount'),async t=>{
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

 const source=readFileSync(process.env.XILE_PICKUP_CITY_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
 const part=source.slice(source.indexOf('async function prepareRegisteredPickup('),source.indexOf('function registeredDepartureAwaitingCurrent(){'));
 const mapRead=path=>readFileSync(new URL('../development/map-versioning/rebuild/rail-map/'+path,import.meta.url));
 const pin=mapScenario.pin,prefix='/world63-map/'+pin.revision+'/';
 const view=await openMapSnapshot({pin,read:mapRead,acceptCandidate:true});
 const original=nativeProjection(view).streets(world),district=await view.district(view.districtAt(door.x,door.y)),ground=streetGround(district,original);
 const out=[ [door.x+3,door.y],[door.x-3,door.y],[door.x,door.y+3],[door.x,door.y-3] ].find(pt=>ground.clear([door.x,door.y],pt,8));
 assert.ok(out,'actual signed ground adjacent to the registered door');
 let movePosts=0;
 t.mock.method(globalThis,'fetch',async(url,options={})=>{
  assert.ok(url.startsWith(prefix));const path=url.slice(prefix.length);
  if(path!=='scene/pose')return new Response(mapRead(path));
  const body=options.body?JSON.parse(options.body):null;
  if(body?.action==='move')movePosts++;
  const {status,...r}=await mapScenario.call(body);
  return Response.json(r,{status});
 });
 const session=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 assert.deepEqual(session.street(),[door.x,door.y]);const before=session.saved().seq;
 const key=JSON.stringify([car.city,car.model,car.purchased,car.plate,car.rentedUntil??null]);
 let snapshot=await call(a),carLocal=false,registeredPickupPending=false,registeredPickupPermit=null,registeredPickupFallback=false,registeredPickupAwaiting=null;
 let x=door.x,y=door.y,mount=null,ready,unblock,expireTimer;
 const postAccepted=new Promise(r=>ready=r),late=new Promise(r=>unblock=r),rebuilt={session},notices=[];
 const registeredTitle=()=>activeDepotTitle(snapshot,()=>true),reviewedMapIdentityReady=()=>snapshot.visualReturnScope===as,canPlanAtFeet=()=>!carLocal,document={hidden:false};
 const online={refresh:async()=>{await fresh(a,door,false);return true}};
 const society={visualReturnScope:()=>as,tradeSnapshot:()=>snapshot,canDrive:()=>true,sessionRejected:()=>false,
   compete:async command=>{assert.equal(command.op,'preparePickup');const got=await action(a,as,car,'preparePickup');ready(got);await late;return got},
   refreshResidents:async()=>{snapshot=await call(a);return snapshot}};
 // Original mounted coordinates are the actual registered owner car anchor.
 const setCar=()=>{mount={claim:registeredPickupPermit?.claim,seq:session.saved().seq,position:[p.x,p.y]};carLocal=true};
 const clearInput=()=>{},stop=()=>{},tell=v=>notices.push(v);
 // The extracted source names its local driver flag 'car'; keep the fixture
 // vehicle title outside the actual evaluated scope and bind its flag.
 const fn=new Function('v',
  'const {rebuilt,society,registeredTitle,reviewedMapIdentityReady,canPlanAtFeet,document,online,registeredDepartureClaim,setCar,clearInput,stop,tell,getPoint,setTimeout,clearTimeout}=v;'+
  'let car=false,x=getPoint()[0],y=getPoint()[1],registeredPickupPending=false,registeredPickupPermit=null,registeredPickupFallback=false,registeredPickupAwaiting=null;'+
  part+';return {run:(...a)=>prepareRegisteredPickup(...a),permit:()=>registeredPickupPermit,position:(p)=>{x=p[0];y=p[1]},pending:()=>registeredPickupPending};'
 )({rebuilt,society,registeredTitle,reviewedMapIdentityReady,canPlanAtFeet,document,online,registeredDepartureClaim,
  setCar:()=>{mount={claim:fn.permit()?.claim,seq:session.saved().seq,position:[p.x,p.y]};carLocal=true},
  clearInput,stop,tell,getPoint:()=>[door.x,door.y],setTimeout:fn=>{expireTimer=fn;return 1},clearTimeout:()=>{}});
 const task=fn.run({key,model},0,false,false);const actual=await postAccepted;
 assert.ok(actual.me.caravan.vehicleParking.pickup.id);
 if(expire){assert.equal(session.locked(),true);expireTimer();assert.equal(session.locked(),false)}
 // As the real owner has committed the original permit but before the
 // browser receives its result, attempt to walk away and return through
 // the same actual signed scene owner, changing CAS without changing coords.
 motion+=500;now+=750;session.mark(out);await session.flush();fn.position(out);
 motion+=500;now+=750;session.mark([door.x,door.y]);await session.flush();fn.position([door.x,door.y]);
 const during=session.saved().seq;
 if(session.locked())assert.equal(await session.transition('enter',{door:'not-a-real-door'}),false);
 unblock();await task;
 if(expire){assert.equal(session.locked(),false);assert.equal(mount,null);assert.ok(during>before);assert.equal(movePosts,2);return}
 assert.equal(during,before,'pending original permit must hold exact original ground, not just same coordinates: '+JSON.stringify({oldMount:!!mount,claimSeq:mount?.claim?.ground?.seq,mountedCurrentSeq:mount?.seq,movePosts}));
 assert.equal(movePosts,0);assert.equal(session.locked(),false);
 assert.ok(mount?.claim);assert.equal(mount.claim.ground.seq,before);assert.equal(mount.seq,before);assert.deepEqual(mount.claim.ground.point,[door.x,door.y]);
 assert.deepEqual(mount.position,[p.x,p.y]);
 await fresh(a,p);const departed=await action(a,as,car,'depart',200,{pickupId:actual.me.caravan.vehicleParking.pickup.id});assert.equal(departed.me.caravan.vehicleParking.status,'driving');
 const resumed=await call(a);assert.deepEqual(resumed.me.verifiedVehicleResume,p);
 assert.deepEqual((await mapScenario.call()).pose.point,[door.x,door.y]);assert.equal((await mapScenario.call()).pose.seq,before);
});