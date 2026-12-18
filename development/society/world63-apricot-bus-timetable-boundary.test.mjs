import assert from 'node:assert/strict';
import test from 'node:test';
import {national} from '../../site/city2d-grid.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {apricotShortSpecs,apricotShortBus} from '../../site/city2d-apricot-short-bus.js';
import {sharedBusBeat,sharedBusTimetable} from '../../site/city2d-bus-shared-timetable.js';
import {compilePhysicalBus,compiledPhysicalBusAt} from '../../site/city2d-physical-bus.js';
import {bindCertifiedBusSchedule,scheduledBusAt} from '../../site/city2d-bus-schedule.js';
import {readSilverBusTimetable} from './world63-silver-bus-timetable.mjs';

test('Apricot 4 needs its certified schedule, not the Silver native dwell adapter',{skip:!national},()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const spec=apricotShortSpecs.find(s=>s.name==='杏花北苑 4 路');assert.ok(spec);
 const policy=sharedBusTimetable[spec.key],route=compilePhysicalBus(world,spec);
 const schedule=bindCertifiedBusSchedule(route);assert.ok(schedule);
 const registry=apricotShortBus({specs:[spec]});
 const boardedAt=sharedBusBeat*6+policy.offset+20;
 assert.equal(registry.at(world,boardedAt,spec.key),null,'registry is unavailable until reconstructed');
 for(let k=0;k<250&&registry.services(world).length<2;k++)registry.pump(world,{x:7898820,y:8364449,budgetMs:500,maxSteps:32});
 assert.equal(registry.services(world).length,2);
 const initial=registry.at(world,boardedAt,spec.key);assert.equal(initial.atStop,'杏花北苑');
 const arrives=Math.ceil(initial.arrivalPhase);
 const alight=registry.at(world,arrives+10,spec.key);
 assert.equal(alight.atStop,spec.stops[1].name);
 assert.equal(alight.alightOnly,true);
 const layoverAt=arrives+4000,held=registry.at(world,layoverAt,spec.key);
 assert.equal(held.layover,true);assert.equal(held.stopped,false);assert.equal(held.atStop,null);
 assert.deepEqual([held.cycle,held.atStop,held.alightOnly],[
  scheduledBusAt(layoverAt,schedule).cycle,scheduledBusAt(layoverAt,schedule).atStop,
  scheduledBusAt(layoverAt,schedule).alightOnly]);
 const naive=compiledPhysicalBusAt(layoverAt,route);
 assert.notDeepEqual([naive.cycle,naive.atStop],[held.cycle,held.atStop]);
 const next=registry.nextArrival(world,layoverAt,spec.key,spec.stops[1].name);
 const reverse=registry.at(world,next+10,spec.key);
 assert.equal(reverse.atStop,spec.stops[1].name);assert.equal(reverse.nextStop,spec.stops[0].name);
 assert.notEqual(reverse.alightOnly,true);
 assert.equal(readSilverBusTimetable({worldMs:layoverAt*50,paused:false,rate:50},route),null);
 const before=world.busGroundRevision();
 world.busGroundRevision=()=>before+1;
 assert.equal(registry.at(world,next+10,spec.key),null);
});
