import assert from 'node:assert/strict';import test from 'node:test';
import {createOriginalPublicLibraryReader} from './public-library-native-reading-room-candidate.mjs';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';import {measureFloor} from '../../../site/city2d-rebuild-area.js';import {floorClear} from '../../../site/city2d-rebuild-physics.js';
const mapRoot='./development/map-versioning/rebuild/rail-map',reader=createOriginalPublicLibraryReader(mapRoot),ctx=openVerifiedSchoolBoundaryContext(mapRoot);
export let verifiedLibraries;
await test('all 15 actual original signed public libraries keep original building, source use and 1710 design reading seats',()=>{
 const r=reader.national();verifiedLibraries=r;assert.equal(r.districts,296);assert.equal(r.originalCodeMatches,15);assert.equal(r.rows.length,15);assert.equal(new Set(r.rows.map(x=>x.sourceId)).size,15);assert.ok(r.rows.every(x=>x.district==='YD-XL-XLC-YX'));
 assert.equal(r.rows.reduce((n,x)=>n+x.originalLevels,0),60);assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignReadingSeats,0),1710);assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignWorkstations,0),210);
 for(const x of r.rows){const {view,adminDigest}=ctx.districtFor(x.district),lot=view.locate(x.sourceId),spec=lot.spec;
  assert.equal(x.state,'unplaced-original-reading-room-table-chair-concept');assert.equal(x.sourceEvidence.adminDigest,adminDigest);assert.deepEqual(x.originalFootprint,lot.rect);assert.deepEqual(x.originalStreetDoor,lot.point);assert.deepEqual(x.originalStreetThreshold,lot.threshold);assert.equal(x.originalDesignReadingSeats,114);assert.equal(x.originalReadingRoomCount,3);assert.equal(x.proposedDeskEnvelopes,12);assert.equal(x.proposedReadingChairEnvelopes,114);assert.equal(x.originalReadingSeatFixturesInSourceRetained,114);
  for(const l of x.proposedLevels){const old=serviceFloor(spec,l.originalLevel),p=l.proposedPlan;assert.deepEqual(l.originalPlan,old);assert.deepEqual(p.rooms,old.rooms);assert.deepEqual(p.walls,old.walls);assert.deepEqual(p.entry,old.entry);assert.deepEqual(p.core,old.core);assert.deepEqual(p.corridor,old.corridor);
   const ids=new Set(old.rooms.filter(r=>r.kind==='reading').map(r=>r.id)),retained=old.fixtures.filter(f=>!(f.kind==='seat'&&ids.has(f.room)));
   assert.deepEqual(l.retainedOriginalNonReadingFixtures,retained);assert.deepEqual(p.fixtures.slice(0,retained.length),retained);assert.deepEqual(l.originalMetrics,measureFloor(spec,old));assert.deepEqual(l.proposedMetrics,measureFloor(spec,p));assert.equal(l.originalMetrics.grossM2,l.proposedMetrics.grossM2);assert.equal(l.originalMetrics.usableM2,l.proposedMetrics.usableM2);assert.ok(l.proposedMetrics.freeM2<l.originalMetrics.freeM2);
   for(const q of l.proposedSeatApproachRoutes){const route=q.points;for(let i=0;i<route.length;i++){const a=route[Math.max(0,i-1)],b=route[i];assert.ok(floorClear(spec,p,a,b)&&floorClear(spec,p,b,a));}}
   assert.ok(l.roomProofs.every(z=>z.originalDesignReadingSeats===38&&z.proposedChairCount===38&&z.proposedDeskCount===4));assert.equal(l.actualFixtureReplacement,null);
  }
  assert.equal(x.actualNewReadingSeats,0);assert.equal(x.actualLibraryOpening,null);assert.equal(x.actualReadingRegistration,null);assert.equal(x.actualReadingOperatingCapacity,null);assert.equal(x.actualLandRights,null);assert.equal(x.actualVerticalAccess,null);assert.equal(x.mayActivate,false);assert.equal(x.formalWriteAuthorized,false);assert.equal(x.originalUseRetained,true);assert.equal(x.originalActualFixturesUnchanged,true);assert.equal(x.allOtherOriginalLevelsAndWorkstationsUnchanged,true);
 }
});
await test('unrecognized source identity cannot produce a library concept',()=>assert.equal(reader.read('YD-XL-XLC-YX','not-an-original-library'),null));
