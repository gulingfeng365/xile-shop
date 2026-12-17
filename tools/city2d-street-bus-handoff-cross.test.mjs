// Isolated compatibility test only. Do not run against an active checkout.
// From this test branch in a disposable checkout, apply the two product
// candidates without committing either of them to this branch:
//   git cherry-pick -n 9624ad7dd07d611d8721a9d43df12b0c73de6add 00d9e1d94ca8a23c740030e955d3843cded1cded
//   CITY_NATIONAL=1 node --test tools/city2d-street-bus-handoff-cross.test.mjs
// The route, stop, time and walking calculations below are production
// modules. VM fixtures only replace DOM hooks and the room/door action;
// this checks the product controllers, not browser/touch movement.
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
if(process.env.CITY_NATIONAL!=='1')throw Error('Run this game-geometry test with CITY_NATIONAL=1');
const city=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
for(const name of ['metro2StreetHandoff','offStreet:indoor','requestBusRemainderCancel','civicLanding']){
 if(!city.includes(name))throw Error('Missing layered R107 product candidates. See the git cherry-pick -n command at the top of this test.');
}
const imp=p=>import(new URL('../'+p,import.meta.url));
const {ownsBusRemainder,requestBusRemainderCancel,busSeatScope}=await imp('site/city2d-bus-continuation.js');
const {streetTripWalkStage}=await imp('site/city2d-journey-guide.js');
const {verifyBusContinuation,walkingConnectionDistance}=await imp('site/city2d-traffic-clock.js');
const {compileApricotBus,compilePhysicalBus,apricotBus}=await imp('site/city2d-physical-bus.js');
const {region,simulate}=await imp('site/city2d-region.js');const {expand}=await imp('site/city2d-roam.js');
const {streetStops,blocker}=await imp('site/city2d-geometry.js');
const {civicFeeder,civicFeederPhasePolicy}=await imp('site/city2d-apricot-civic-geometry.js');
const {clockedCivicFeeder,civicFeederAt,civicFeederArrival,civicFeederNextArrival}=await imp('site/city2d-apricot-civic-bus.js');
const assert=await import('node:assert/strict'),test=(await import('node:test')).default;
const slice=(a,b)=>city.slice(city.indexOf('function '+a+'('),city.indexOf(b));
const fn=slice('updateSilverBus','function matchingBusLine(')+slice('updateAutoTrip','const tripApproval=');
test('real Civic feeder original right-door landing alone controls whether indoor interruption can resume an outstanding walking stage',()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const long=compilePhysicalBus(world,civicFeeder),short=compileApricotBus(world),schedule=clockedCivicFeeder(short,long,civicFeederPhasePolicy),scope='f'.repeat(64);
 const walkable=(x,y)=>!blocker('street',x,y,world,true), walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
 for(const fromStation of long.stations)for(const requested of [false,true]){
  const started=civicFeederNextArrival(12000,schedule,fromStation.name)+100,bus=civicFeederAt(started,schedule),due=bus.arrivalPhase;
  const trip={scope,state:'ride',index:0,legs:[{from:bus.atStop,to:bus.nextStop}]};
  const ride={key:bus.route,to:bus.nextStop,from:bus.atStop,line:{label:civicFeeder.name},
   scope,autoTrip:trip,boardedPhase:started,civicGeometry:schedule,serviceRevision:bus.groundRevision,arrivalPhase:due};
  const land=civicFeederArrival(ride,schedule,due);assert.ok(land);
  trip.destination=[30,-30,60,-60].map(dx=>({name:'本街步行终点',x:land.x+dx,y:land.y})).find(q=>Number.isFinite(walk(land,q)));
  assert.ok(trip.destination);
  const empty={arrived:()=>null};
  const box={world,apricotBus,apricotLocal:{...empty,owns:()=>false},qingheBus:empty,regionalBus:empty,campusFederalValidation:empty,xuelinValidation:empty,
   civicFeeder,civicValidation:{arrived:(w,t,r)=>civicFeederArrival(r,schedule,t)},
   silverRightBus:{key:'other'},silverRide:ride,autoTrip:trip,busWait:null,document:{hidden:false},busHud:{},busBoard:{},busCancel:{},busLastWalk:{},busCaption:{},federalBoardPrompt:{},federalHere:()=>null,
   society:{visualReturnScope:()=>scope,sessionRejected:()=>false,roadClockPaused:()=>false},busSeatScope,ownsBusRemainder,silverTraffic:(k,p)=>civicFeederAt(p,schedule),
   world63OwnerPlay:true,walkable,transitPlatformPoint:()=>null,transportStops:new Map(),x:bus.x,y:bus.y,canvas:{dataset:{autoTrip:'ride'}},
   tell:()=>{},stop:()=>{},refresh:()=>{},destinations:()=>{},rememberStreetView:()=>{},indoor:()=>box.inRoom,walkingSheetOpen:()=>false,
   inRoom:false,canPlanAtFeet:()=>!box.inRoom,streetTripWalkStage,verifyBusContinuation,walkingStationDistance:walk,
   silverService:{serves:()=>false},campusFederalWalkLimit:()=>750,pathStarted:[],
   startAutoWalk:p=>{box.pathStarted.push({p,from:[box.x,box.y]});return true},journeyHud:{hidden:true},journeyStatus:{textContent:''},roadBodies:[],
   pedestrianVehicleBlocked:()=>false,cancelAutoTrip:()=>assert.fail('room digits cannot invalidate remaining route')};
  vm.runInNewContext(fn,box);
  if(requested)assert.equal(requestBusRemainderCancel(trip,ride,scope),true);
  box.updateSilverBus(due+100);assert.equal(box.silverRide,null);assert.deepEqual([box.x,box.y],[land.x,land.y]);
  box.inRoom=true;[box.x,box.y]=[420,490];box.updateAutoTrip();assert.equal(box.pathStarted.length,0);
  box.inRoom=false;[box.x,box.y]=[land.x,land.y];box.updateAutoTrip();
  if(requested){assert.equal(box.autoTrip,null);assert.equal(box.pathStarted.length,0)}
  else{assert.equal(box.autoTrip,trip);assert.equal(trip.state,'last');assert.equal(box.pathStarted.length,1);assert.deepEqual(box.pathStarted[0].from,[land.x,land.y])}
 }
});

const {metro2StreetHandoff,metro2Sample,installSilverMetro2Entrance,metro2Stops}=await imp('site/city2d-corridors.js');
const {verifyBusConnector}=await imp('site/city2d-traffic-clock.js');
const {width,originY}=await imp('site/city2d-region.js');
const {stops}=await imp('site/city2d-transit.js');
test('a manual Metro 2 A exit starts only the verified final walk, which an unrelated room must not cancel or duplicate',()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 assert.ok(installSilverMetro2Entrance(world,stops.get(metro2Stops[0]),walkable));
 const service=metro2Sample(25000),station=stops.get(service.to),tile=world.at(station.i*width,originY(station.j));
 const [x,y]=tile.stops['metro-'+tile.key],gate={x,y},scope='a'.repeat(64);
 const walk=(a,b)=>walkingConnectionDistance(a,b,{width:world.w,walkable});
 const destination=[30,-30,60,-60].map(d=>({name:'A 口街上终点',x:x+d,y})).find(d=>Number.isFinite(walk(gate,d)));
 assert.ok(destination);
 const triple={state:'metro-exit',metro:true,from:service.from,to:service.to,service:service.id,scope,destination};
 const control={
  document:{hidden:false},canvas:{dataset:{}},paused:()=>false,autoTrip:triple,room:'metro',x:420,y:495,
  path:[],walkingSheetOpen:()=>false,pocketModalOpen:()=>false,streetTripWalkStage,$:()=>null,
  inMetro:()=>control.room==='metro',metro:{name:service.to},
  near:()=>control.room==='metro'?'exit':null,canPlanAtFeet:()=>control.room==='street',indoor:()=>control.room!=='street',
  society:{visualReturnScope:()=>scope,tradeSnapshot:()=>({me:{metro2History:{id:service.id,to:service.to}}})},
  metro2StreetHandoff,metroStreetGate:()=>gate,verifyBusConnector,walkingStationDistance:walk,
  exits:0,starts:[],interact:()=>{control.room='street';[control.x,control.y]=[x,y];control.exits++},
  startAutoWalk:d=>{control.starts.push(d);return true},
  tell:()=>{},cancelAutoTrip:()=>assert.fail('a real A exit and unrelated room must preserve the confirmed street leg'),
  journeyHud:{hidden:false},journeyStatus:{textContent:'可接管继续步行'}
 };
 vm.runInNewContext(slice('updateAutomaticMetro','function sampleAutomaticTrip(')+slice('updateAutoTrip','const tripApproval='),control);
 control.interact();control.updateAutoTrip();
 assert.equal(triple.state,'last');assert.equal(control.exits,1);assert.equal(control.starts.length,1);
 assert.deepEqual([control.starts[0].x,control.starts[0].y],[destination.x,destination.y]);
 control.room='unrelated-store';[control.x,control.y]=[420,490];control.updateAutoTrip();
 assert.equal(control.autoTrip,triple);assert.equal(triple.state,'last');assert.equal(control.starts.length,1);
});
