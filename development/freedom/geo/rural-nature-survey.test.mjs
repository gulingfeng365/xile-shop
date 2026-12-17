import test from 'node:test';
import assert from 'node:assert/strict';
import * as space from '../../world/space.mjs';
import {surveyVillageNature} from './rural-nature-survey.mjs';
import {traceRuralRoadToCity} from './rural-road-to-city.mjs';
const c={eventId:'nature-review',clock:{worldMs:100000,revision:4,rate:0,paused:true}};
test('named lake anchor joins a real hamlet and the shared map frame, without fabricating a shoreline distance',()=>{
 const result=surveyVillageNature('YD-XL-03/hamlet/0001',c,{radiusKm:15});
 assert.equal(result.status,'candidate');
 assert.equal(result.productionApproved,false);
 assert.equal(result.eventId,c.eventId);
 assert.equal(result.worldMs,c.clock.worldMs);
 assert.equal(result.sourceRevision,space.metadata.sourceRevision);
 assert.deepEqual(result.sites,[{
  siteId:'hydrology/lake/1',name:'松泽湖',type:'堰塞湖',layer:'water',source:'hydrology.json',
  districtId:'YD-XL-03-D01',anchorEastSouthKm:[289.250755,319.278846],anchorMapUnits:[6942018,7662692],
  mapDistanceKm:13.348715,distanceMeaning:'straight-line-to-anchor-not-travel-or-shoreline',
  route:null,publicAccess:'unknown',protectionStatus:'unknown'
 }]);
 assert.equal(surveyVillageNature('YD-XL-03/hamlet/0001',c,{radiusKm:1}).reason,'no-verified-anchor-in-radius');
});
test('nearby forest and peninsula never imply access from a ferry-dependent village',()=>{
 const id='YD-YJ-05/village/0036',r=surveyVillageNature(id,c,{radiusKm:20});
 assert.deepEqual(r.sites.map(x=>[x.name,x.mapDistanceKm]),[['混交林生态廊道',5.52619],['半岛',16.21328]]);
 assert.equal(traceRuralRoadToCity(id,'YD-YJ-01',c).reason,'ferry-required');
 assert.ok(r.sites.every(x=>x.route===null&&x.publicAccess==='unknown'&&x.protectionStatus==='unknown'));
 assert.equal(surveyVillageNature(id,c,{radiusKm:20,limit:1}).sites.length,1);
});
test('invalid bounds or unavailable origin cannot generate nature recommendations',()=>{
 assert.throws(()=>surveyVillageNature('unknown',c,{radiusKm:99}),/50 km/);
 assert.throws(()=>surveyVillageNature('unknown',c,{limit:9}),/8 places/);
 assert.equal(surveyVillageNature('unknown',c).reason,'unresolved-rural-origin');
 assert.throws(()=>surveyVillageNature('YD-XL-03/hamlet/0001'),/eventId/);
});
