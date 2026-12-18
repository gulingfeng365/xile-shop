// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-handu-finder-lost-reply.mjs
// R136 source and genuine regional geometry. The role and service clock are test values only.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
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
import {handuLoopbackURL,makeHanduFinderLoopbackWorker,createHanduFinderLoopbackController} from '../development/society/world63-handu-finder-loopback.mjs';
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

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const old=map.match(/allowedModes\?\?new Set\(Array\.from\(document\.querySelectorAll\(('[^']+')\),p=>p\.value\)\)/);
assert.ok(old);
const actualModes=Function('document','return '+old[0].replace('allowedModes??',''));
const choices=[{value:'公交',checked:true,enabled:true},{value:'地铁',checked:false,enabled:true}];
const doc={querySelectorAll:s=>{
 assert.equal(s,'#publicModeFilters input[value]:checked:enabled');
 return choices.filter(c=>c.checked&&c.enabled)
}};
const readAllowedModes=()=>actualModes(doc);
const base=world.at(goal.x,goal.y),point=base.stops[handuDestination];
const a=map.indexOf('function tileDestinationEntries('),b=map.indexOf('function destinationEntries(',a);
assert(a>=0&&b>a&&point?.[2]);
const catalogue=Function('helpers',`
 const {column,row,nearestSeat,width,tile,cityNames}=helpers;
 const destinationTile=(i,j)=>tile;
 ${map.slice(a,b)}
 return tileDestinationEntries(tile);
`);
const entry=catalogue({column:()=>0,row:()=>0,nearestSeat:()=>36,width,tile:base,cityNames:{36:'寒渡市'}})
 .find(e=>e.key==='door:'+handuDestination);
assert.deepEqual(entry.point().slice(0,2),[goal.x,goal.y]);
const destination={x:entry.point()[0],y:entry.point()[1],name:entry.name};
const existingPlanner=currentTripPlanner(()=>[origin.x,origin.y],()=>({
 services:r.planningServices(world,opts),floorPoint:n=>r.platform(world,n),verifiedWalking:short,
 verifiedLongWalking:long(),verifiedLongAccess:true,maxBoardings:3
}));
const inspected=existingPlanner.sample(destination,readAllowedModes()).plan;
assert.equal(inspected.kind,'bus');assert.equal(inspected.line.route,key);

const reads=()=>JSON.stringify({
 control:db.prepare('SELECT body FROM current_a').all(),trips:db.prepare('SELECT * FROM trips ORDER BY s').all(),
 receipts:db.prepare('SELECT * FROM receipts ORDER BY id').all(),wallet:db.prepare('SELECT balance FROM unused_wallet').all()
});
const rendered=[],walks=[],wire=[];
let lose=null,clientId=0;
const worker=makeHanduFinderLoopbackWorker({enabled:true,engine:instance,resolveBoundSession:()=>given});
const send=async req=>{
 const input=req.method==='POST'? await req.clone().json():null;
 const res=await worker.fetch(req);const out=await res.clone().json();
 wire.push({method:req.method,operation:input?.action??null,reply:out.state});
 if(lose&&input?.action===lose){lose=null;throw Error('isolated response disappeared after commit')}
 return res
};
const control=createHanduFinderLoopbackController({enabled:true,send,readAllowedModes,
 startFootGuide:x=>{walks.push(x);return true},publish:x=>rendered.push(x),
 nextRequestId:()=> 'current-'+(++clientId)});
assert.equal((await worker.fetch(new Request(handuLoopbackURL,{method:'PUT'}))).status,405);
clock(waitClock);
assert.equal(await control.confirm(control.preview(entry,inspected),inspected),true);
clock(waitClock,{foot:{x:from.x,y:from.y}});
assert.equal(await control.onStreetProgress(),true);
clock(depart);
lose='board';
assert.equal(await control.onDoorFrame(),false);
assert.equal(control.state(),'waiting');
assert.equal(wire.at(-1).reply,'riding','real engine committed and returned before the response was lost');
assert.equal(get('current_a','id=1').locomotion,'bus-seat');
assert.equal(await control.onDoorFrame(),false,'cannot re-run board while missing the original reply');
assert.equal(wire.filter(x=>x.operation==='board').length,1);
clock(depart,{seatSessionBinding:anotherSession});
let before=reads();
assert.equal(await control.reconcile(),false);
assert.equal(wire.at(-1).reply,'no-current-trip');
assert.equal(control.state(),'waiting');
assert.equal(reads(),before,'other same-role session GET writes nothing');
clock(depart,{seatSessionBinding:session,actor:{...actor,cid:'different-role'}});
before=reads();
assert.equal(await control.reconcile(),false);assert.equal(wire.at(-1).reply,'no-current-trip');
assert.equal(reads(),before);
clock(depart,{seatSessionBinding:session,actor});
before=reads();
assert.equal(await control.reconcile(),true);
assert.equal(control.state(),'riding');
assert.deepEqual(rendered.at(-1),{state:'riding',recovered:true,readOnly:true});
assert.equal(reads(),before,'same exact ack GET writes nothing');
assert.equal(walks.length,1);
assert.equal(await control.reconcile(),false,'does not repeatedly apply recovered state');
assert.equal(wire.filter(x=>x.operation==='board').length,1);
assert.equal((await worker.fetch(new Request(handuLoopbackURL+'?oldReceipt=current-3'))).status,404);

clock(arrive);
lose='alight';
assert.equal(await control.onArrivingDoorFrame(),false);
assert.equal(wire.at(-1).reply,'alighted','same original vehicle arrived; private feet are committed');
assert.equal(control.state(),'riding');
assert.equal(get('current_a','id=1').locomotion,'street-foot');
// A legitimate alternate viewer of the same authenticated session moves
// the authoritative record forward; its successful action is not our ACK.
const advanced=await worker.fetch(new Request(handuLoopbackURL,{method:'POST',
 headers:{'content-type':'application/json'},body:JSON.stringify({action:'continue',requestId:'separate-actor-step'})}));
assert.equal((await advanced.json()).state,'continue-on-foot');
before=reads();
assert.equal(await control.reconcile(),false,'new current trip cannot be counted as lost alight success');
assert.equal(control.state(),'riding');
assert.equal(reads(),before);
assert.equal(walks.length,1,'GET must not move the character or start the final walking route');
const read=await worker.fetch(new Request(handuLoopbackURL));
assert.equal(read.headers.get('cache-control'),'no-store');
const ack=await read.json();
assert.deepEqual(Object.keys(ack).sort(),['ack','phase','route','state']);
assert.deepEqual(ack,{state:'current-trip',route:handuRoute,phase:'finished',ack:{action:'continue',requestId:'separate-actor-step'}});
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM receipts').get().n,5);
assert.equal(db.prepare('SELECT balance FROM unused_wallet').get().balance,91);
db.close();
console.log(JSON.stringify({sameRequestReadback:'riding',missedBoardPOSTs:wire.filter(q=>q.operation==='board').length,
 rejected:['other-session','other-CID','newer-authority-state'],writesFromGET:0,extraWalkingFromGET:0,website:false}));
