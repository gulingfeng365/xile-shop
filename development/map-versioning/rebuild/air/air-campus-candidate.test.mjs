import test from 'node:test';
import assert from 'node:assert/strict';
import {airports,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';
import {remoteAirportCampusCandidate} from '../../../../site/city2d-rebuild-air-campus-candidate.js';
import {measureFloor} from '../../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../../site/city2d-rebuild-physics.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
// Run static source assertions with CITY_NATIONAL=1; no game is launched.
test('every retained airport has unactivated physical candidate, old gate and route identity unchanged',()=>{
  assert.equal(airPin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
  assert.equal(airports.length,20);
  let services=0,seats=0,footprint=0,gross=0;
  for(const old of airports){
    const pre=JSON.stringify(old),c=remoteAirportCampusCandidate(old.id);
    assert.equal(c.airportId,old.id);
    assert.equal(c.fieldDistrict,old.fieldDistrict);
    assert.deepEqual(c.existing.cityEntry,old.point);
    assert.deepEqual(c.existing.fieldShaft,old.dock.point);
    assert.equal(c.existing.fieldShaftId,old.dock.id);
    assert.deepEqual(c.existing.deck,old.deck);
    assert.deepEqual(c.existing.originalServices,old.doors.map(d=>d.service));
    assert.equal(c.links.length,old.doors.length);
    for(const link of c.links){
      const door=old.doors.find(d=>d.service===link.service);
      assert.ok(door);assert.deepEqual(link.existingGate,door.gate);
      assert.equal(link.code,door.code);
      assert.equal(link.actualPath,null);assert.equal(link.entryAuthorized,false);
    }
    assert.equal(c.mayActivate,false);assert.equal(c.siteReview.mayActivate,false);
    assert.equal(c.siteReview.actualGroundClearance,null);assert.equal(c.siteReview.actualLandRights,null);
    assert.deepEqual(c.sourcePin,airPin);
    const conflicts={'metro-161210542':[2,1,2],'metro-355390876':[3,2,3]}[old.id];
    assert.equal(c.siteReview.state,conflicts?'blocked-known-measured-block-overlap':'candidate-pending-full-protected-source-screen');
    assert.deepEqual(c.siteReview.knownCoreBlockConflicts,conflicts??null);assert.equal(c.formalWriteAuthorized,false);
    for(const k of ['actualTitle','actualCapacity','actualPlacement','signedRevision','actualStructuralSupport'])assert.equal(c[k],null);
    assert.equal(c.landside.actualPublicEntry,null);
    assert.equal(c.landside.actualVerticalConnection,null);
    assert.equal(c.landside.existingRoadConnection,null);
    assert.equal(c.areaM2.actualAirportLand,null);
    assert.equal(c.futureSideReservations.actualParkingSpaces,null);
    assert.equal(c.futureSideReservations.actualTitle,null);
    assert.equal(c.terminal.operatingCapacity,null);
    assert.equal(c.terminal.floors.length,2);
    assert.deepEqual(c.terminal.floors[0].geometry.verticalLanding,c.terminal.floors[1].geometry.verticalLanding);
    for(const f of c.terminal.floors){
      const metrics=measureFloor(f.spec,f.geometry);
      for(const k of ['grossM2','freeM2','usableM2','walkableM2'])close(metrics[k],f.metrics[k]);
      assert.ok(floorClear(f.spec,f.geometry,f.geometry.verticalLanding));
      for(const room of f.geometry.rooms)assert.ok(floorClear(f.spec,f.geometry,room.door));
    }
    assert.equal(c.designWaitingSeats,old.doors.length*32);
    close(c.landside.localStreetSections.reduce((sum,row)=>sum+row.sizeM,0),14);
    assert.equal(c.landside.localStreetSections.filter(r=>r.localDirection!==null).length,2);
    assert.equal(JSON.stringify(airAirport(old.id)),pre);
    services+=c.links.length;seats+=c.designWaitingSeats;
    footprint+=c.areaM2.candidateTerminalFootprint;gross+=c.areaM2.candidateTerminalGross;
  }
  assert.equal(services,54);assert.equal(seats,1728);
  close(footprint,168216);close(gross,336432);
});
test('actual Ginkgo airport field has 19 retained slots, distinct from both city-lounge geometries',()=>{
  const c=remoteAirportCampusCandidate('metro-240781815');
  assert.deepEqual(c.terminal.sizeM,[654,64]);
  close(c.areaM2.existingDeck,84688);close(c.areaM2.candidateTerminalFootprint,41856);
  close(c.areaM2.candidateTerminalGross,83712);close(c.areaM2.candidatePublicPlaza,7848);
  close(c.areaM2.candidateLocalStreet,9156);close(c.areaM2.additiveGeometryArea,143548);
  close(c.areaM2.existingRunwayWithinDeck,24000);close(c.areaM2.proposedSideReserveArea,7904);
  close(c.areaM2.candidatePlanningEnvelope,181168);
  assert.equal(c.links.length,19);assert.equal(c.designWaitingSeats,608);
  assert.deepEqual(c.terminal.floors.map(f=>f.geometry.rooms.length),[4,19]);
  assert.equal(remoteAirportCampusCandidate('nonexistent'),null);
  assert.ok(Object.isFrozen(c)&&Object.isFrozen(c.terminal.floors[0].geometry.walls));
});
