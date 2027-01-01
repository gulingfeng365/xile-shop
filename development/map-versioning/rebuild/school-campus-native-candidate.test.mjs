import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {inspectSchoolCampusGeometry} from './school-campus-site-review.mjs';
import {surface} from './land.mjs';

const raw=readFileSync(new URL('./rail-map/districts/YD-XL-XLC-YX.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7');
const shard=JSON.parse(raw),view=openDistrict(shard);
const district=JSON.parse(readFileSync(new URL('../../../design/world/administrative-boundaries.geojson',import.meta.url))).features.find(f=>f.id===shard.district);
const boundary=surface(district.geometry);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

for(const [id,type,grade,floors,mainGross,envelope,outdoor] of [
 ['plot-ginkgo-016','school',null,4,4137.333333333333,15268.5,2808],
 ['plot-ginkgo-124','primary-school',0,4,4137.333333333333,13955.5,2328],
 ['road-964043880','lower-secondary-school',1,4,4137.333333333333,17281.5,3568],
 ['road-965043528','upper-secondary-school',2,4,4137.333333333333,19264,4368],
 ['road-966459891','school',null,6,6206,15268.5,2808]
]){
 test(id+' preserved existing school, actual support geometry and explicit unplaced state',()=>{
  const lot=view.locate(id),c=schoolCampusCandidate(lot);
  assert.ok(c);
  assert.equal(c.source.type,type);assert.equal(c.source.schoolStage,grade);
  assert.equal(c.source.levels,floors);assert.equal(c.originalTeaching.levels.length,floors);
  assert.equal(c.existingAcademicSeats,850);assert.equal(c.additionalAcademicSeats,0);
  assert.deepEqual(c.source.point,lot.point);assert.deepEqual(c.source.threshold,lot.threshold);
  assert.deepEqual(c.campus.spaces.main.worldProposal,lot.rect);
  close(c.originalTeaching.metrics.grossM2,mainGross);
  for(const k of ['grossM2','usableM2','freeM2','walkableM2'])close(c.originalTeaching.metrics[k],lot.spec[k]);
  close(c.campus.mainFootprintM2,1034.3333333333333);close(c.campus.geometricEnvelopeM2,envelope);
  close(c.campus.proposedOutdoorM2,outdoor);close(c.support.metrics.grossM2,3286);
  assert.equal(c.support.designDiningSeats,284);
  assert.equal(c.support.levels[0].designDiningAisleReachCount,71);
  assert.equal(c.support.levels[0].plan.fixtures.filter(f=>f.kind==='dining-chair').length,284);
  for(const f of c.support.levels){
   const metrics=measureFloor(c.support.spec,f.plan);
   for(const k of ['grossM2','usableM2','freeM2','walkableM2'])close(metrics[k],f.metrics[k]);
   assert.ok(floorClear(c.support.spec,f.plan,f.plan.landing));
   assert.ok(f.plan.rooms.every(r=>floorClear(c.support.spec,f.plan,r.door)));
   assert.ok(f.referenceProofs.every(r=>r.measuredM2>=r.referenceMinimumM2));
  }
  assert.equal(c.sports.academicSeatsAdded,0);
  assert.equal(c.sports.designTrainingPlaces,40);assert.equal(c.sports.actualSportsAdmissions,null);
  assert.equal(c.sports.gyms.length,2);assert.ok(c.sports.gyms.every(r=>r.areaM2>=288));
  assert.equal(c.outdoor.field.surface.actualPublicAccess,null);
  assert.ok(c.outdoor.field.surface.playingSurface.areaM2>0);
  assert.ok(c.outdoor.field.surface.perimeterWalks.length===4);
  for(const k of ['actualLandRights','actualCampusAccess','actualAdmissionCapacity','actualPlacement','actualPublicRoadConnection','actualOperatingCapacity'])assert.equal(c[k],null);
  assert.equal(c.mayActivate,false);assert.equal(c.formalWriteAuthorized,false);
  assert.equal(c.campus.routes.length,4);
  assert.ok(c.campus.routes.every(r=>r.actualAccess===null));
  if(floors===4){
   const preflight=inspectSchoolCampusGeometry(view,c,boundary);
   assert.equal(preflight.state,'blocked-existing-signed-geometry-or-road');
   assert.ok(preflight.shapeChecks.every(q=>q.insideOriginalDistrict));
   assert.ok(preflight.shapeChecks.some(q=>q.positiveHits.existingBuildings>0));
   assert.ok(preflight.shapeChecks.some(q=>q.positiveHits.existingRoadStrips>0));
  }
 });
}
test('name-only and contradictory source grade cannot promote a generic school or another service',()=>{
 const old=view.locate('plot-ginkgo-016'),school=schoolCampusCandidate({...old,name:'高中'});
 assert.equal(school.source.type,'school');assert.equal(school.source.schoolStage,null);
 const actual=view.locate('road-964043880');
 assert.throws(()=>schoolCampusCandidate({...actual,source:{...actual.source,schoolStage:2}}));
 assert.equal(schoolCampusCandidate(view.locate('plot-ginkgo-008')),null);
});
