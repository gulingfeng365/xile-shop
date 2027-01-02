import assert from 'node:assert/strict';import test from 'node:test';
import {createOriginalCultureReader} from './culture-native-auditorium-candidate.mjs';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';import {measureFloor} from '../../../site/city2d-rebuild-area.js';import {floorClear} from '../../../site/city2d-rebuild-physics.js';
const mapRoot='./development/map-versioning/rebuild/rail-map',reader=createOriginalCultureReader(mapRoot),ctx=openVerifiedSchoolBoundaryContext(mapRoot);
export let verifiedCulture;
await test('all 1472 actual original culture venues, both unchanged original profiles and original design seats',()=>{
 const r=reader.national();verifiedCulture=r;assert.equal(r.districts,296);assert.equal(r.originalCodeMatches,1472);assert.equal(r.rows.length,1472);assert.equal(new Set(r.rows.map(x=>x.sourceId)).size,1472);assert.equal(new Set(r.rows.map(x=>x.district)).size,253);
 assert.equal(r.rows.reduce((n,x)=>n+x.originalLevels,0),2953);assert.equal(r.rows.reduce((n,x)=>n+x.originalDesignAudienceSeats,0),238464);assert.equal(r.rows.reduce((n,x)=>n+(x.originalDesignWorkstations??0),0),63);assert.equal(r.profiles.length,2);assert.deepEqual(r.profiles.map(p=>r.rows.filter(x=>x.profileKey===p.profileKey).length).sort((a,b)=>a-b),[9,1463]);
 for(const x of r.rows){const {view,adminDigest}=ctx.districtFor(x.district),lot=view.locate(x.sourceId),spec=lot.spec,profile=reader.profile(x.profileKey);
 assert.equal(x.state,'unplaced-original-culture-auditorium-concept');assert.equal(x.sourceEvidence.adminDigest,adminDigest);assert.deepEqual(x.originalFootprint,lot.rect);assert.deepEqual(x.originalStreetDoor,lot.point);assert.deepEqual(x.originalStreetThreshold,lot.threshold);assert.deepEqual(profile.spec,spec);assert.equal(x.originalAllLevelPlanDigest,profile.originalAllLevelPlanDigest);assert.equal(x.originalDesignAudienceSeats,162);assert.equal(x.actualNewAudienceSeats,0);assert.equal(x.actualCultureOpening,null);assert.equal(x.actualOperatingCapacity,null);assert.equal(x.actualLandRights,null);assert.equal(x.mayActivate,false);assert.equal(x.formalWriteAuthorized,false);}
 for(const {proof:x} of r.profiles){const spec=x.spec;assert.equal(x.originalTheatreRoomCount,3);assert.equal(x.proposedStageEnvelopes,3);assert.equal(x.proposedAudienceChairEnvelopes,162);assert.equal(x.allOtherOriginalLevelsAndWorkstationsUnchanged,true);
   for(const l of x.proposedLevels){const old=serviceFloor(spec,l.originalLevel),p=l.proposedPlan;assert.deepEqual(l.originalPlan,old);assert.deepEqual(p.rooms,old.rooms);assert.deepEqual(p.walls,old.walls);assert.deepEqual(p.entry,old.entry);assert.deepEqual(p.core,old.core);assert.deepEqual(p.corridor,old.corridor);
   const ids=new Set(old.rooms.filter(r=>r.kind==='theatre').map(r=>r.id)),retained=old.fixtures.filter(f=>!(f.kind==='seat'&&ids.has(f.room)));
   assert.deepEqual(l.retainedOriginalNonTheatreFixtures,retained);assert.deepEqual(p.fixtures.slice(0,retained.length),retained);assert.deepEqual(l.originalMetrics,measureFloor(spec,old));assert.deepEqual(l.proposedMetrics,measureFloor(spec,p));assert.equal(l.originalMetrics.grossM2,l.proposedMetrics.grossM2);assert.equal(l.originalMetrics.usableM2,l.proposedMetrics.usableM2);assert.ok(l.proposedMetrics.freeM2<l.originalMetrics.freeM2);
   for(const route of [...l.proposedSeatApproachRoutes.map(q=>q.points),...l.roomProofs.map(q=>q.stageApproach),...l.originalRoomRoutes]){for(let i=0;i<route.length;i++){const a=route[Math.max(0,i-1)],b=route[i];assert.ok(floorClear(spec,p,a,b)&&floorClear(spec,p,b,a));}}
   assert.ok(l.roomProofs.every(z=>z.originalDesignAudienceSeats===54&&z.originalSeatFixtureCount===54&&z.proposedChairCount===54));assert.equal(l.actualFixtureReplacement,null);assert.equal(l.actualStageStructure,null);
  }
 }
});
await test('unrecognized original identity cannot produce concept',()=>assert.equal(reader.read('YD-XL-XLC-YX','not-an-original-culture'),null));
