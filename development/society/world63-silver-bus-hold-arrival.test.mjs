// CITY_NATIONAL=1 node --test development/society/world63-silver-bus-signal-audit.mjs
// Record the published route mismatch; do not change service or boarding phase.
import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt,silverRightArrival} from '../../site/city2d-physical-bus.js';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compilePhysicalBus(world,silverRightBus);assert.ok(route);

// This fixture intentionally supplies a server-owned delay in memory only.
// It does not claim such a producer exists or implement real dispatch.
test('a bus-only hold lets the existing local ride stamp alight before the bus arrives',t=>{
 const start=1,boarding=silverRightRunAt(start,route);
 assert.ok(boarding.stopped);
 const ride={silverStop:true,silverGeometry:route,from:boarding.atStop,to:boarding.nextStop,
   boardedPhase:start,arrivalPhase:boarding.arrivalPhase,serviceRevision:boarding.groundRevision};
 const fixtureDelay=20000-17125; // red fixture to next green; not a committed bus delay
 const heldFrame=phase=>silverRightRunAt(phase-fixtureDelay,route);
 const nominalArrival=ride.arrivalPhase,physicalAtNominal=heldFrame(nominalArrival),
  physicalAtActual=heldFrame(nominalArrival+fixtureDelay+.001);
 assert.ok(silverRightArrival(ride,route,nominalArrival),'existing local nominal arrival releases rider');
 assert.equal(physicalAtNominal.route,boarding.route);
 assert.equal(physicalAtNominal.cycle,boarding.cycle);
 assert.equal(physicalAtNominal.atStop,null,'bus has not arrived');
 assert.equal(physicalAtNominal.doorX,undefined,'no valid door while moving');
 assert.equal(physicalAtActual.atStop,ride.to);
 const n=route.stations.find(s=>s.name===ride.to);
 assert.equal(physicalAtActual.doorX,n.doorX);
 assert.equal(physicalAtActual.doorY,n.doorY);
 t.diagnostic(JSON.stringify({nominalArrival,delay:fixtureDelay,sameBus:physicalAtNominal.route,cycle:physicalAtNominal.cycle,poseAtNominal:[physicalAtNominal.x,physicalAtNominal.y],realStop:[physicalAtActual.x,physicalAtActual.y],stop:physicalAtActual.atStop}));
});