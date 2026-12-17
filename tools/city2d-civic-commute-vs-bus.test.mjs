import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {identity,locate,roomTile,routineScene,day} from '../site/city2d-routine.js';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {compileApricotBus,compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder,civicFeederAt,civicFeederNextArrival} from '../site/city2d-apricot-civic-bus.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';

test('a real short commute stays on foot even when the certified community bus is operating',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops={...streetStops};
 expand(world,0,()=>{});
 const zero=day-8*3600000,person=identity('civic-5'),crew=view(create(zero),'guest').firms,arrival=30505;
 assert.equal(crew[person.firm].crew[person.slot].id,person.id);
 const read=t=>locate(world,person,zero+t*1000,crew);
 const home=read(arrival-60),office=read(arrival),first=Array.from({length:240},(_,k)=>arrival-60+k/4)
  .find(t=>read(t)?.room==='street');
 assert.equal(home.room,'road-966293242:1');
 assert.equal(first,30479.75);
 assert.equal(office.room,'district-0-1:1');
 let previous=null;
 for(let t=first;t<arrival;t+=.25){
  const p=read(t);assert.equal(p.room,'street');
  assert.equal(blocker('street',p.x,p.y,world,true),undefined);
  if(previous)assert.ok(Math.hypot(previous.x-p.x,previous.y-p.y)<=8.01);
  previous=p;
 }
 assert.ok(Math.hypot(previous.x-office.door[0],previous.y-office.door[1])<8.01);

 const long=compilePhysicalBus(world,civicFeeder),short=compileApricotBus(world);
 const transit=clockedCivicFeeder(short,long,civicFeederPhasePolicy);
 assert.ok(transit);
 // One explicit fixture anchor exposes a genuine wait/open/arrive sequence.
 // This is not a claim about the live server's current visual phase.
 const packet={protocol:'world63-dual-phase-v1',revision:1,paused:false,rate:1.5,
  worldMs:zero+first*1000,motionMs:0};
 const gameClock=createWorldSceneClock(),motion=createTrafficClock();
 assert.ok(gameClock.observe(packet,null,0));assert.ok(motion.observe(packet,0));
 const cityHall=long.stations[0],outskirts=long.stations[1];
 assert.equal(cityHall.name,'喜乐市政厅');assert.equal(outskirts.name,'杏花北苑');
 const gateOpens=civicFeederNextArrival(motion.phase(0),transit,cityHall.name);
 const stopped=civicFeederAt(gateOpens+.01,transit);
 assert.equal(civicFeederAt(gateOpens-.01,transit).atStop,null);
 assert.equal(stopped.atStop,cityHall.name);
 assert.equal(stopped.nextStop,outskirts.name);
 assert.equal(streetBusAccess(stopped).side,1);
 const nextStop=civicFeederAt(stopped.arrivalPhase+.01,transit);
 // R109 publishes a compiled route and cycle, not a passenger receipt.
 assert.equal(stopped.route,civicFeeder.key);
 assert.equal(nextStop.route,stopped.route);assert.equal(nextStop.cycle,stopped.cycle);
 assert.equal(nextStop.atStop,outskirts.name);
 assert.equal(streetBusAccess(nextStop).side,1);

 // Even at zero wait and zero connector cost, either real bus direction
 // takes longer than this person's whole proven walk. No ticket or claim.
 for(const l of long.legs)
  assert.ok((gameClock.worldMs(l.travel)-packet.worldMs)/1000>arrival-first);
 const tile=roomTile(world,office.room);
 for(const t of [arrival, (gameClock.worldMs(stopped.arrivalPhase)-zero)/1000,12*3600]){
  assert.equal(read(t).room,office.room);
  assert.equal(routineScene(world,[tile],office.room,crew,zero+t*1000).filter(p=>p.id===person.id).length,1);
  assert.ok(!routineScene(world,[tile],'street',crew,zero+t*1000).some(p=>p.id===person.id));
 }
});
