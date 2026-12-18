import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {national} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {visibleStreetBusBoarding,streetBusStandingPoint} from '../site/city2d-traffic.js';
import {streetBusAccess} from '../site/city2d-vehicles.js';
import {compilePhysicalBus,compileApricotBus,compiledPhysicalBusAt} from '../site/city2d-physical-bus.js';
import {civicFeeder,civicFeederPhasePolicy} from '../site/city2d-apricot-civic-geometry.js';
import {clockedCivicFeeder,civicFeederAt,civicFeederNextArrival} from '../site/city2d-apricot-civic-bus.js';

let surveyFixture;
function survey(){
 if(surveyFixture)return surveyFixture;
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const physical=compilePhysicalBus(world,civicFeeder);
 const clock=clockedCivicFeeder(compileApricotBus(world),physical,civicFeederPhasePolicy);
 assert.ok(clock&&physical);
 return surveyFixture={world,physical,clock};
}

test('the real community feeder advertises no right door at its City Hall arrival',{skip:!national},()=>{
 const {clock,physical}=survey(),[city,apricot]=physical.stations;
 const boarding=civicFeederAt(civicFeederNextArrival(10000,clock,apricot.name)+5,clock);
 assert.equal(boarding.atStop,apricot.name);assert.ok(streetBusAccess(boarding));
 const arrival=civicFeederAt(boarding.arrivalPhase+5,clock);
 assert.equal(arrival.cycle,boarding.cycle+1);
 assert.equal(arrival.stopped,true);
 assert.equal(arrival.atStop,null);
 assert.equal(streetBusAccess(arrival),null);
 const known=scenarioDoor(physical,city.name);
 assert.deepEqual([arrival.x,arrival.y],[known.pose.x,known.pose.y]);
 assert.equal(visibleStreetBusBoarding(arrival,arrival,known.point.x,known.point.y,{walkable:()=>true}),false);
 assert.ok(civicFeederNextArrival(boarding.arrivalPhase+5,clock,city.name)>boarding.arrivalPhase+9000);
});
function scenarioDoor(physical,dest){
 const pose=compiledPhysicalBusAt(dest===physical.stations[0].name?0:9000+physical.legs[0].travel,physical);
 const door=streetBusAccess(pose);
 assert.ok(door&&door.side===1);
 return {pose,point:streetBusStandingPoint(pose,door)};
}

test('R116 alighting fallback accepts a later route cycle even while no door is open',{skip:!national},()=>{
 const {clock,physical}=survey(),[city,apricot]=physical.stations;
 const board=civicFeederAt(civicFeederNextArrival(10000,clock,apricot.name)+5,clock);
 const phase=board.arrivalPhase+clock.period+12000;
 const other=civicFeederAt(phase,clock);
 assert.ok(other.cycle>board.cycle+1);
 assert.equal(other.atStop,null);assert.equal(streetBusAccess(other),null);
 const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const code=map.match(/  const civicArrived=.*?\n  const reachesPhase=.*?\n  const alight=.*?;/s)?.[0];
 assert.ok(code);
 const oldDecision=new Function('bus','silverRide','civicFeeder','now','phase','proof',code+'\nreturn alight');
 const ride={key:civicFeeder.key,to:city.name,arrivalPhase:board.arrivalPhase};
 assert.equal(oldDecision(other,ride,civicFeeder,phase,phase,null),true);
 assert.equal(oldDecision(other,ride,civicFeeder,board.arrivalPhase-1,board.arrivalPhase-1,null),false);
});
