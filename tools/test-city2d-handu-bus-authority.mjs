// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-handu-regional-long-walk.mjs
// R136 source and genuine regional geometry. The role and service clock are test values only.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {regionalCityBuses,regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {federalAvenueBus as federal} from '../site/city2d-federal-bus.js';
import {regionalGapCityBusSpecs as gapSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {northeastCivicBusSpecs as northeast} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs as southwest} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs as south} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs as west} from '../site/city2d-city-bus-west.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {currentTripPlanner,walkingConnectionDistance,longWalkingConnection,verifyBusContinuation} from '../site/city2d-traffic-clock.js';
import {visibleStreetBusBoarding,streetBusStandingPoint} from '../site/city2d-traffic.js';
import {makeHanduBusFinderPilot,handuRoute,handuVehicle,handuFrom,handuTo,handuDestination} from '../development/society/world63-handu-bus-finder-pilot.mjs';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const scopes=regionalSeparatedRelease(regionalFirstRelease([federal,...northeast,...southwest,...south,...west,...gapSpecs])).primary;
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const px=(p)=>({x:p.i*width+420,y:originY(p.j)+360});
const short=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
const long=()=>{let baseline=260000,roadside=200000;return (a,b)=>longWalkingConnection(a,b,{width:world.w,walkable,roadway:(x,y)=>{
const type=pedestrianRoadPlace(world.at(x,y),x,y);return type==='road'?1:type==='zebra'?.18:0;
},spend:k=>k==='roadside'?roadside-->0:baseline-->0});};
const ds=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

const key=handuRoute;
const spec=scopes.find(s=>s.key===key);
assert.ok(spec,'primary separated regional release must actually include this circuit');

const origin={x:14722158,y:6550205},goal={x:14733763.5,y:6565307};
const r=regionalCityBuses({specs:scopes});
const opts={from:origin,to:goal,accessUnits:12000};r.planningServices(world,opts);
for(let n=0;n<1800&&r.planningPending(world);n++)r.pumpPlanning(world);
assert(r.planningServices(world,opts).some(s=>s.line.route===key&&s.from===handuFrom&&s.to===handuTo));
const from=r.platform(world,handuFrom,key),to=r.platform(world,handuTo,key);
r.state(world,from.x,from.y);
const waitClock=12000,depart=Math.ceil(r.nextArrival(world,waitClock,key,handuFrom))+1;
const pose=r.at(world,depart,key),arrive=Math.ceil(pose.arrivalPhase)+1;
assert.equal(pose.atStop,handuFrom);assert.equal(r.at(world,arrive,key)?.atStop,handuTo);
assert.equal(pose.vehicleId,handuVehicle);
const db=new DatabaseSync(':memory:');
db.exec(`
 CREATE TABLE current_a (id INTEGER PRIMARY KEY, body TEXT);
 CREATE TABLE trips(s TEXT PRIMARY KEY,body TEXT);
 CREATE TABLE receipts(s TEXT,id TEXT,body TEXT,PRIMARY KEY(s,id));
 CREATE TABLE unused_wallet(balance INTEGER NOT NULL);
 INSERT INTO unused_wallet VALUES(91);
`);
const get=(table,p,...v)=>JSON.parse(db.prepare('SELECT body FROM '+table+' WHERE '+p).get(...v)?.body??'null');
const saveA=a=>db.prepare('INSERT OR REPLACE INTO current_a VALUES(1,?)').run(JSON.stringify(a));
const cap=Object.freeze({}),given=Object.freeze({}),lost=Object.freeze({});
const actor={uid:'owned-isolated-account',cid:'isolated-CID',generation:2,worldEpoch:'trusted-fixture-epoch',
 topologyVersion:'handu-corridor-fixture',restricted:false};
const session='a'.repeat(64),anotherSession='b'.repeat(64);
saveA({actor,seatSessionBinding:session,locomotion:'street-foot',room:'street',foot:origin});
let seq=10,fail=false;
function clock(motionMs,patch={}){
 const orig=get('current_a','id=1'),n=++seq,stage={...orig,
   source:'authoritative-world63-motion',controlRevision:n,frameRevision:n,blockerRevision:n,clockRevision:1,
   motionMs,worldMs:900000+Math.floor(motionMs*1.5),
   blockersKnown:true,bodies:[],...patch};
 stage.clock={protocol:'world63-dual-phase-v1',revision:1,motionMs,worldMs:stage.worldMs,rate:1.5,paused:false,...patch.clock};
 const vehicle=r.at(world,motionMs,key);
 stage.bus=vehicle?{...vehicle,frameRevision:n,blockerRevision:n,clockRevision:1,motionMs,...patch.bus}:null;
 saveA(stage);
}
const tx={
 getTrip:s=>get('trips','s=?',s),
 putTrip:(s,x)=>db.prepare('INSERT OR REPLACE INTO trips VALUES(?,?)').run(s,JSON.stringify(x)),
 getReplay:(s,id)=>get('receipts','s=? AND id=?',s,id),
 putReplay:(s,id,x)=>{
  if(fail)throw Error('isolated downstream failure');
  db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(s,id,JSON.stringify(x))
 },
 commitLocomotion:(s,patch)=>{
  const row=get('current_a','id=1');
  const role=row.actor;assert.equal(s,JSON.stringify([role.uid,role.cid,role.generation,role.worldEpoch,role.topologyVersion,row.seatSessionBinding]));
  const next={...row,...patch};
  if(patch.locomotion==='street-foot')delete next.seatId;
  else {delete next.foot;delete next.exitSeatId}
  saveA(next);
 }
};
const transact=act=>{db.exec('BEGIN IMMEDIATE');try{const v=act(tx);db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}};
const instance=makeHanduBusFinderPilot({enabled:true,owner:cap,transact,
 readCommittedFrame:(context,auth)=>context===tx&&auth===given?{...get('current_a','id=1'),owner:cap}:null,
 nativeWalkable:walkable,walkAccess:short,walkEgress:(a,b)=>long()(a,b)});
const ask=(action,requestId,option={})=>instance(given,{action,requestId,...option});
const begin={destinationId:handuDestination};
assert.deepEqual(makeHanduBusFinderPilot()(),{state:'disabled'});
clock(waitClock);
assert.equal(instance(lost,{action:'begin',requestId:'foreign',...begin}).state,'identity-unavailable');
assert.equal(ask('begin','bad',{...begin,x:from.x,y:from.y}).state,'invalid-request');
assert.equal(ask('begin','find',begin).state,'walk-to-approved-stop');
assert.equal(ask('wait','wait').state,'not-at-approved-stop');
clock(waitClock,{foot:{x:from.x,y:from.y}});
assert.equal(ask('wait','wait').state,'waiting');
assert.equal(ask('board','seat').state,'keep-waiting');
clock(depart,{source:'client-presence'});
assert.equal(ask('board','seat').state,'identity-unavailable');
clock(depart,{bus:{vehicleId:'different-regional-bus'}});
assert.equal(ask('board','seat').state,'keep-waiting');
clock(depart,{blockersKnown:false});
assert.equal(ask('board','seat').state,'wait-for-authority');
clock(depart);
assert.equal(ask('board','seat').state,'riding');
assert.equal(ask('board','seat').state,'already-applied');
assert.equal(ask('continue','foot').state,'no-committed-exit-foot');
clock(arrive-2);
assert.equal(ask('alight','arrival').state,'keep-riding');
clock(arrive,{clock:{rate:0,paused:true}});
assert.equal(ask('alight','arrival').state,'wait-for-authority');
clock(arrive,{seatSessionBinding:anotherSession});
assert.equal(ask('alight','arrival').state,'trip-unavailable','same role but different authenticated session cannot apply old seat');
assert.equal(get('current_a','id=1').locomotion,'bus-seat');
clock(arrive,{seatSessionBinding:session,bus:{cycle:pose.cycle+1}});
assert.equal(ask('alight','arrival').state,'keep-riding');
clock(arrive);
fail=true;assert.throws(()=>ask('alight','arrival'),/isolated downstream failure/);fail=false;
assert.equal(get('current_a','id=1').locomotion,'bus-seat','rollback retains original seat and no false landing');
const out=ask('alight','arrival');
assert.equal(out.state,'alighted');assert.deepEqual(out.landing,{x:to.x,y:to.y});
const again=ask('alight','arrival');assert.equal(again.state,'already-applied');assert.equal(again.landing,undefined);
const obsolete=ask('board','seat');assert.equal(obsolete.state,'already-applied');assert.equal(obsolete.current,'alighted');
assert.equal(get('current_a','id=1').locomotion,'street-foot');
const walking=ask('continue','foot');
assert.equal(walking.state,'continue-on-foot');assert.equal(walking.walkingPoints.length,367);
assert.deepEqual(walking.walkingPoints.at(-1),[goal.x,goal.y]);assert.ok(walking.metres>700&&walking.metres<2000);
assert.equal(ask('continue','foot').state,'already-applied');
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM receipts').get().n,5);
assert.equal(db.prepare('SELECT balance FROM unused_wallet').get().balance,91);
db.close();
console.log(JSON.stringify({loop:['approach','waiting','riding','alighted','continue-on-foot'],footMetres:walking.metres,
 original:handuVehicle,receipts:5,creditChanges:0,source:'actual route/geometry + trusted SQLite isolation',production:false}));
